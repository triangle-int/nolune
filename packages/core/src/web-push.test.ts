import {
	createDecipheriv,
	createECDH,
	createPublicKey,
	hkdfSync,
	randomBytes,
	randomUUID,
	verify
} from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { initConfig, readConfig, updateConfig } from './config.ts';
import { getDb } from './db/index.ts';
import { session } from './db/schema.ts';
import { createNotification } from './notifications.ts';
import { addMember, createProfile } from './profiles.ts';
import { makeFamily, makeUser } from './test/fixtures.ts';
import {
	encryptPayload,
	forgetSessionWebPush,
	generateVapidKeys,
	isWebPushSubscription,
	pushHeaders,
	registerWebPush,
	sendWebPush,
	sessionHasWebPush,
	vapidSubject,
	webPushPublicKey,
	webPushSubscriptionsForProfile
} from './web-push.ts';

afterEach(() => {
	vi.unstubAllGlobals();
	vi.restoreAllMocks();
});

function signIn(userId: string): string {
	const id = randomUUID();
	getDb()
		.insert(session)
		.values({
			id,
			userId,
			token: randomUUID(),
			expiresAt: new Date(Date.now() + 7 * 86_400_000),
			updatedAt: new Date()
		})
		.run();
	return id;
}

/** A browser: its key pair and secret, and the subscription it gives the page. */
function makeBrowser(endpoint = `https://fcm.googleapis.com/fcm/send/${randomUUID()}`) {
	const ecdh = createECDH('prime256v1');
	const publicKey = ecdh.generateKeys();
	const auth = randomBytes(16);
	return {
		ecdh,
		auth,
		subscription: {
			endpoint,
			keys: { p256dh: publicKey.toString('base64url'), auth: auth.toString('base64url') }
		}
	};
}

/** What the browser does with a message: RFC 8291, the other way. */
function decrypt(browser: ReturnType<typeof makeBrowser>, body: Buffer): string {
	const salt = body.subarray(0, 16);
	const recordSize = body.readUInt32BE(16);
	const keyLength = body.readUInt8(20);
	const serverKey = body.subarray(21, 21 + keyLength);
	const ciphertext = body.subarray(21 + keyLength);
	expect(recordSize).toBe(4096);
	const shared = browser.ecdh.computeSecret(serverKey);
	const keyInfo = Buffer.concat([
		Buffer.from('WebPush: info\0'),
		browser.ecdh.getPublicKey(),
		serverKey
	]);
	const ikm = Buffer.from(hkdfSync('sha256', shared, browser.auth, keyInfo, 32));
	const cek = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: aes128gcm\0', 16));
	const nonce = Buffer.from(hkdfSync('sha256', ikm, salt, 'Content-Encoding: nonce\0', 12));
	const decipher = createDecipheriv('aes-128-gcm', cek, nonce);
	decipher.setAuthTag(ciphertext.subarray(-16));
	const plain = Buffer.concat([decipher.update(ciphertext.subarray(0, -16)), decipher.final()]);
	expect(plain.at(-1)).toBe(2);
	return plain.subarray(0, -1).toString();
}

/** Stands in for the push services, answering `answer`, and keeps what they were sent. */
function fakePushServices(
	answer: (url: string) => Response = () => new Response(null, { status: 201 })
) {
	const requests: { url: string; headers: Headers; body: Buffer }[] = [];
	vi.stubGlobal(
		'fetch',
		vi.fn(async (url: string, init: RequestInit) => {
			requests.push({
				url: String(url),
				headers: new Headers(init.headers),
				body: Buffer.from(init.body as Uint8Array)
			});
			return answer(String(url));
		})
	);
	return requests;
}

describe('the encryption', () => {
	it('is what a browser decrypts', () => {
		const browser = makeBrowser();
		const message = JSON.stringify({ title: 'Umbrellas', body: 'Rain at 3pm ☔' });
		const body = encryptPayload(Buffer.from(message), browser.subscription.keys);
		expect(decrypt(browser, body)).toBe(message);
	});

	it("matches RFC 8291's example", () => {
		const b = (text: string) => Buffer.from(text, 'base64url');
		const body = encryptPayload(
			Buffer.from('When I grow up, I want to be a watermelon'),
			{
				p256dh:
					'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4',
				auth: 'BTBZMqHH6r4Tts7J_aSIgg'
			},
			b('DGv6ra1nlYgDCS1FRnbzlw'),
			b('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw')
		);
		expect(body.toString('base64url')).toBe(
			'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN'
		);
	});

	it('turns down a message too long for one record', () => {
		const browser = makeBrowser();
		expect(() => encryptPayload(Buffer.alloc(5000), browser.subscription.keys)).toThrow();
	});
});

describe('the VAPID header', () => {
	it("is a token for the push service's origin, signed with nolune's key", () => {
		const keys = generateVapidKeys();
		const now = Date.UTC(2026, 11, 6);
		const { authorization } = pushHeaders(
			'https://web.push.apple.com/QGuQyavXutnMH',
			{ ...keys, subject: 'https://smiths.nolune.dev' },
			now
		);
		const match = /^vapid t=([^.]+)\.([^.]+)\.([^,]+), k=(.+)$/.exec(authorization);
		expect(match).not.toBeNull();
		const [, header, claims, signature, k] = match!;
		expect(k).toBe(keys.publicKey);
		expect(JSON.parse(Buffer.from(header, 'base64url').toString())).toEqual({
			typ: 'JWT',
			alg: 'ES256'
		});
		expect(JSON.parse(Buffer.from(claims, 'base64url').toString())).toEqual({
			aud: 'https://web.push.apple.com',
			exp: now / 1000 + 12 * 3600,
			sub: 'https://smiths.nolune.dev'
		});
		const point = Buffer.from(keys.publicKey, 'base64url');
		const publicKey = createPublicKey({
			format: 'jwk',
			key: {
				kty: 'EC',
				crv: 'P-256',
				x: point.subarray(1, 33).toString('base64url'),
				y: point.subarray(33).toString('base64url')
			}
		});
		const signed = verify(
			'sha256',
			Buffer.from(`${header}.${claims}`),
			{ key: publicKey, dsaEncoding: 'ieee-p1363' },
			Buffer.from(signature, 'base64url')
		);
		expect(signed).toBe(true);
	});

	it("names nolune's public address, or its site", () => {
		expect(vapidSubject('https://smiths.nolune.dev')).toBe('https://smiths.nolune.dev');
		expect(vapidSubject('http://localhost:5780')).toBe('https://nolune.dev');
		expect(vapidSubject('https://localhost')).toBe('https://nolune.dev');
	});
});

describe('subscriptions', () => {
	it('takes only subscriptions to the push services browsers use', () => {
		const { subscription } = makeBrowser();
		expect(isWebPushSubscription(subscription)).toBe(true);
		for (const endpoint of [
			'https://web.push.apple.com/abc',
			'https://updates.push.services.mozilla.com/wpush/v2/abc',
			'https://wns2-par02p.notify.windows.com/w/?token=abc'
		])
			expect(isWebPushSubscription({ ...subscription, endpoint })).toBe(true);
		for (const endpoint of [
			'http://fcm.googleapis.com/fcm/send/abc',
			'https://fcm.googleapis.com:8443/fcm/send/abc',
			'https://example.com/push',
			'https://192.168.1.2/push',
			'https://fcm.googleapis.com.example.com/x',
			'not a url'
		])
			expect(isWebPushSubscription({ ...subscription, endpoint })).toBe(false);
		expect(isWebPushSubscription({ ...subscription, keys: { p256dh: 'abc', auth: 'def' } })).toBe(
			false
		);
		expect(isWebPushSubscription(null)).toBe(false);
	});

	it('keeps one for each session, and moves it to whoever signs in there', () => {
		const { user: anna, profile } = makeFamily('Anna');
		const max = makeUser('Max');
		addMember(profile.id, 'Max');
		const annas = signIn(anna.id);
		const first = makeBrowser().subscription;
		registerWebPush({ subscription: first, userId: anna.id, sessionId: annas });
		expect(sessionHasWebPush(annas)).toBe(true);

		// The browser made a new subscription.
		const second = makeBrowser().subscription;
		registerWebPush({ subscription: second, userId: anna.id, sessionId: annas });
		expect(webPushSubscriptionsForProfile(profile.id).map((s) => s.endpoint)).toEqual([
			second.endpoint
		]);

		// Anna signed out there, and Max in.
		const maxs = signIn(max.id);
		registerWebPush({ subscription: second, userId: max.id, sessionId: maxs });
		expect(sessionHasWebPush(annas)).toBe(false);
		expect(sessionHasWebPush(maxs)).toBe(true);
	});

	it('forgets it when turned off, or when the session signs out', () => {
		const { user, profile } = makeFamily();
		const one = signIn(user.id);
		const two = signIn(user.id);
		registerWebPush({ subscription: makeBrowser().subscription, userId: user.id, sessionId: one });
		registerWebPush({ subscription: makeBrowser().subscription, userId: user.id, sessionId: two });
		forgetSessionWebPush(one);
		expect(webPushSubscriptionsForProfile(profile.id)).toHaveLength(1);
		getDb().delete(session).where(eq(session.id, two)).run();
		expect(webPushSubscriptionsForProfile(profile.id)).toHaveLength(0);
	});

	it('makes the key pair once', () => {
		initConfig();
		const key = webPushPublicKey();
		expect(Buffer.from(key, 'base64url')).toHaveLength(65);
		expect(webPushPublicKey()).toBe(key);
		expect(readConfig().webPush?.publicKey).toBe(key);
	});
});

describe("a notification in members' browsers", () => {
	it('goes, encrypted, to the browsers of the profile, with the bell to open', async () => {
		initConfig();
		webPushPublicKey();
		const requests = fakePushServices();
		const { user: anna, profile } = makeFamily('Anna');
		const max = makeUser('Max');
		const leo = makeUser('Leo');
		addMember(profile.id, 'Max');
		createProfile('Work', leo.id);
		const annas = makeBrowser();
		const maxs = makeBrowser('https://web.push.apple.com/max');
		registerWebPush({
			subscription: annas.subscription,
			userId: anna.id,
			sessionId: signIn(anna.id)
		});
		registerWebPush({ subscription: maxs.subscription, userId: max.id, sessionId: signIn(max.id) });
		registerWebPush({
			subscription: makeBrowser().subscription,
			userId: leo.id,
			sessionId: signIn(leo.id)
		});

		const n = createNotification({
			profileId: profile.id,
			title: 'Umbrellas',
			body: '**Rain** at 3pm.',
			kind: 'question'
		});
		await vi.waitFor(() => expect(requests).toHaveLength(2));

		const toMax = requests.find((r) => r.url === maxs.subscription.endpoint)!;
		expect(toMax.headers.get('content-encoding')).toBe('aes128gcm');
		expect(toMax.headers.get('ttl')).toBe('86400');
		expect(toMax.headers.get('authorization')).toMatch(/^vapid t=.+, k=.+$/);
		expect(JSON.parse(decrypt(maxs, toMax.body))).toEqual({
			title: 'Umbrellas',
			body: 'Rain at 3pm.',
			tag: n.id,
			path: `/p/family?notification=${n.id}`
		});
		const toAnna = requests.find((r) => r.url === annas.subscription.endpoint)!;
		expect(JSON.parse(decrypt(annas, toAnna.body)).title).toBe('Umbrellas');
	});

	it('forgets the browsers their push service says are gone', async () => {
		initConfig();
		webPushPublicKey();
		const gone = makeBrowser('https://fcm.googleapis.com/fcm/send/gone');
		fakePushServices(
			(url) => new Response(null, { status: url === gone.subscription.endpoint ? 410 : 201 })
		);
		const { user, profile } = makeFamily();
		const kept = makeBrowser();
		registerWebPush({
			subscription: kept.subscription,
			userId: user.id,
			sessionId: signIn(user.id)
		});
		registerWebPush({
			subscription: gone.subscription,
			userId: user.id,
			sessionId: signIn(user.id)
		});
		await sendWebPush(profile.id, { title: 'Hi', body: '', tag: 'x', path: '/' });
		expect(webPushSubscriptionsForProfile(profile.id).map((s) => s.endpoint)).toEqual([
			kept.subscription.endpoint
		]);
	});

	it("sends nothing before nolune has a key, and doesn't throw when a service is down", async () => {
		initConfig();
		const requests = fakePushServices();
		const { user, profile } = makeFamily();
		registerWebPush({
			subscription: makeBrowser().subscription,
			userId: user.id,
			sessionId: signIn(user.id)
		});
		await sendWebPush(profile.id, { title: 'Hi', body: '', tag: 'x', path: '/' });
		expect(requests).toHaveLength(0);

		updateConfig((c) => (c.webPush = generateVapidKeys()));
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => Promise.reject(new Error('offline')))
		);
		vi.spyOn(console, 'error').mockImplementation(() => {});
		await expect(
			sendWebPush(profile.id, { title: 'Hi', body: '', tag: 'x', path: '/' })
		).resolves.toBeUndefined();
	});
});
