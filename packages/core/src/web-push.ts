import {
	createECDH,
	createPrivateKey,
	createCipheriv,
	generateKeyPairSync,
	hkdfSync,
	randomBytes,
	sign
} from 'node:crypto';
import { and, eq, inArray, ne } from 'drizzle-orm';
import { configExists, publicOrigin, readConfig, updateConfig } from './config.ts';
import { getDb } from './db/index.ts';
import { profileMember, webPushSubscription } from './db/schema.ts';

/*
 * The bell's notifications in browsers, through Web Push (RFC 8030): the web app, installed on a
 * phone or open on a computer, subscribes with the browser's push service (`POST /api/web-push`),
 * and each new notification goes to the browsers of its profile's members, encrypted for each one
 * (RFC 8291) and signed with nolune's own key (VAPID, RFC 8292). Unlike iPhones (push.ts), no relay
 * is needed: nolune posts to the push services itself. The service worker shows it
 * (packages/web/src/service-worker.ts).
 */

/** What the service worker gets: what to show, and where to go when it's tapped. */
export interface WebPushMessage {
	title: string;
	body: string;
	/** A notification with the same tag replaces the one before. */
	tag: string;
	path: string;
}

export interface WebPushSubscriptionInput {
	endpoint: string;
	keys: { p256dh: string; auth: string };
}

/**
 * The push services of the browsers people use: Chrome, Edge, Firefox and Safari (macOS and iOS),
 * and the browsers built on them. nolune posts only to these, so a subscription can't make it
 * post somewhere else.
 */
const PUSH_SERVICES = [
	/^fcm\.googleapis\.com$/,
	/^android\.googleapis\.com$/,
	/^updates\.push\.services\.mozilla\.com$/,
	/^(?:[a-z0-9-]+\.)*push\.apple\.com$/,
	/^(?:[a-z0-9-]+\.)*notify\.windows\.com$/
];

const BASE64URL = /^[A-Za-z0-9_-]+={0,2}$/;

/** A browser's subscription, as `PushSubscription.toJSON()` gives it, to a push service we know. */
export function isWebPushSubscription(value: unknown): value is WebPushSubscriptionInput {
	if (!value || typeof value !== 'object') return false;
	const { endpoint, keys } = value as { endpoint?: unknown; keys?: unknown };
	if (typeof endpoint !== 'string' || endpoint.length > 2000) return false;
	let url: URL;
	try {
		url = new URL(endpoint);
	} catch {
		return false;
	}
	if (url.protocol !== 'https:' || url.port !== '' || url.username || url.password) return false;
	if (!PUSH_SERVICES.some((host) => host.test(url.hostname))) return false;
	if (!keys || typeof keys !== 'object') return false;
	const { p256dh, auth } = keys as { p256dh?: unknown; auth?: unknown };
	if (typeof p256dh !== 'string' || typeof auth !== 'string') return false;
	if (!BASE64URL.test(p256dh) || !BASE64URL.test(auth)) return false;
	return (
		Buffer.from(p256dh, 'base64url').length === 65 && Buffer.from(auth, 'base64url').length === 16
	);
}

/** nolune's public key, for browsers to subscribe with; made the first time it's asked for. */
export function webPushPublicKey(): string {
	const existing = readConfig().webPush;
	if (existing) return existing.publicKey;
	let made = '';
	updateConfig((config) => {
		config.webPush ??= generateVapidKeys();
		made = config.webPush.publicKey;
	});
	return made;
}

/** A P-256 key pair: the public key as an uncompressed point and the private one, in base64url. */
export function generateVapidKeys(): { publicKey: string; privateKey: string } {
	const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
	const jwk = privateKey.export({ format: 'jwk' });
	const point = Buffer.concat([
		Buffer.from([4]),
		Buffer.from(jwk.x!, 'base64url'),
		Buffer.from(jwk.y!, 'base64url')
	]);
	return { publicKey: point.toString('base64url'), privateKey: jwk.d! };
}

/**
 * Turns notifications on in the browser a session is signed in on. A session has one browser, so
 * a new subscription replaces the one it had (the browser made a new one); one another session had
 * (someone else signed in in that browser) moves to this one.
 */
export function registerWebPush(input: {
	subscription: WebPushSubscriptionInput;
	userId: string;
	sessionId: string;
}): void {
	const { endpoint, keys } = input.subscription;
	getDb().transaction((tx) => {
		tx.delete(webPushSubscription)
			.where(
				and(
					eq(webPushSubscription.sessionId, input.sessionId),
					ne(webPushSubscription.endpoint, endpoint)
				)
			)
			.run();
		tx.insert(webPushSubscription)
			.values({
				endpoint,
				p256dh: keys.p256dh,
				auth: keys.auth,
				userId: input.userId,
				sessionId: input.sessionId
			})
			.onConflictDoUpdate({
				target: webPushSubscription.endpoint,
				set: {
					p256dh: keys.p256dh,
					auth: keys.auth,
					userId: input.userId,
					sessionId: input.sessionId
				}
			})
			.run();
	});
}

/** Turns them off in the browser a session is signed in on. */
export function forgetSessionWebPush(sessionId: string): void {
	getDb().delete(webPushSubscription).where(eq(webPushSubscription.sessionId, sessionId)).run();
}

/** Whether the browser a session is signed in on gets notifications. */
export function sessionHasWebPush(sessionId: string): boolean {
	return !!getDb()
		.select({ endpoint: webPushSubscription.endpoint })
		.from(webPushSubscription)
		.where(eq(webPushSubscription.sessionId, sessionId))
		.get();
}

/** The browsers of a profile's members. */
export function webPushSubscriptionsForProfile(
	profileId: string
): { endpoint: string; p256dh: string; auth: string }[] {
	return getDb()
		.select({
			endpoint: webPushSubscription.endpoint,
			p256dh: webPushSubscription.p256dh,
			auth: webPushSubscription.auth
		})
		.from(webPushSubscription)
		.innerJoin(
			profileMember,
			and(
				eq(profileMember.userId, webPushSubscription.userId),
				eq(profileMember.profileId, profileId)
			)
		)
		.all();
}

/**
 * Sends a message to the browsers of a profile's members. Never throws; a problem is logged, and
 * a browser its push service says is gone (unsubscribed, or the site's data cleared) is forgotten.
 */
export async function sendWebPush(profileId: string, message: WebPushMessage): Promise<void> {
	const subscriptions = webPushSubscriptionsForProfile(profileId);
	if (subscriptions.length === 0 || !configExists()) return;
	const config = readConfig();
	if (!config.webPush) return;
	const vapid = { ...config.webPush, subject: vapidSubject(publicOrigin(config)) };
	const payload = Buffer.from(JSON.stringify(message));
	const gone: string[] = [];
	await Promise.all(
		subscriptions.map(async (subscription) => {
			try {
				const res = await fetch(subscription.endpoint, {
					method: 'POST',
					headers: {
						...pushHeaders(subscription.endpoint, vapid),
						'content-type': 'application/octet-stream',
						'content-encoding': 'aes128gcm',
						// Kept a day for a browser that's offline; one that waits on someone goes first.
						ttl: String(24 * 60 * 60),
						urgency: 'high'
					},
					body: new Uint8Array(encryptPayload(payload, subscription)),
					signal: AbortSignal.timeout(30_000)
				});
				if (res.status === 404 || res.status === 410) gone.push(subscription.endpoint);
				else if (!res.ok) {
					const detail = (await res.text().catch(() => '')).slice(0, 200);
					console.error(
						`[nolune] a browser's push service didn't take a notification: ${res.status} ${detail}`
					);
				}
			} catch (err) {
				console.error(
					'[nolune] could not send a notification to a browser:',
					(err as Error).message
				);
			}
		})
	);
	if (gone.length > 0) {
		getDb().delete(webPushSubscription).where(inArray(webPushSubscription.endpoint, gone)).run();
	}
}

/**
 * Who sends the messages, for push services to reach (Apple's turn down a message without it):
 * nolune's address when it's public, else nolune's site.
 */
export function vapidSubject(origin: string): string {
	try {
		const url = new URL(origin);
		if (url.protocol === 'https:' && url.hostname !== 'localhost') return url.origin;
	} catch {
		// Not an address; the site's below.
	}
	return 'https://nolune.dev';
}

/** The `authorization` header for a push service: a VAPID token for its origin, for 12 hours. */
export function pushHeaders(
	endpoint: string,
	vapid: { publicKey: string; privateKey: string; subject: string },
	now = Date.now()
): { authorization: string } {
	const header = encode({ typ: 'JWT', alg: 'ES256' });
	const claims = encode({
		aud: new URL(endpoint).origin,
		exp: Math.floor(now / 1000) + 12 * 60 * 60,
		sub: vapid.subject
	});
	const point = Buffer.from(vapid.publicKey, 'base64url');
	const key = createPrivateKey({
		format: 'jwk',
		key: {
			kty: 'EC',
			crv: 'P-256',
			d: vapid.privateKey,
			x: point.subarray(1, 33).toString('base64url'),
			y: point.subarray(33, 65).toString('base64url')
		}
	});
	const signature = sign('sha256', Buffer.from(`${header}.${claims}`), {
		key,
		dsaEncoding: 'ieee-p1363'
	});
	return {
		authorization: `vapid t=${header}.${claims}.${signature.toString('base64url')}, k=${vapid.publicKey}`
	};
}

function encode(value: object): string {
	return Buffer.from(JSON.stringify(value)).toString('base64url');
}

/** The largest record: nolune sends one, so a message is at most this, less the overhead. */
const RECORD_SIZE = 4096;

/**
 * A message encrypted for one browser, as RFC 8291 says: a key agreed between a fresh key pair
 * and the browser's, mixed with its secret, then AES-128-GCM in one `aes128gcm` record.
 */
export function encryptPayload(
	payload: Buffer,
	subscription: { p256dh: string; auth: string },
	salt: Buffer = randomBytes(16),
	/** A fresh key pair for each message; set only to check the result against RFC 8291's example. */
	ownPrivateKey?: Buffer
): Buffer {
	const browserKey = Buffer.from(subscription.p256dh, 'base64url');
	const secret = Buffer.from(subscription.auth, 'base64url');
	const ecdh = createECDH('prime256v1');
	if (ownPrivateKey) ecdh.setPrivateKey(ownPrivateKey);
	else ecdh.generateKeys();
	const ownKey = ecdh.getPublicKey();
	const shared = ecdh.computeSecret(browserKey);

	const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), browserKey, ownKey]);
	const ikm = Buffer.from(hkdfSync('sha256', shared, secret, keyInfo, 32));
	const cek = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16));
	const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));

	// The last (and only) record ends with 2, and has no padding.
	const plain = Buffer.concat([payload, Buffer.from([2])]);
	if (plain.length + 16 > RECORD_SIZE) throw new Error('The message is too long for Web Push.');
	const cipher = createCipheriv('aes-128-gcm', cek, nonce);
	const body = Buffer.concat([cipher.update(plain), cipher.final(), cipher.getAuthTag()]);

	const header = Buffer.alloc(21);
	salt.copy(header, 0);
	header.writeUInt32BE(RECORD_SIZE, 16);
	header.writeUInt8(ownKey.length, 20);
	return Buffer.concat([header, ownKey, body]);
}
