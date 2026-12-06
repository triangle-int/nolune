import { inIosApp } from './ios';

/*
 * Turning the bell's notifications on and off in this browser (packages/core/src/web-push.ts):
 * the service worker subscribes with the browser's push service using nolune's public key, and
 * nolune keeps the subscription for this session. nolune for iOS gets them its own way, and Safari
 * on an iPhone only once nolune is on the Home Screen.
 */

export type WebPushState =
	/** This browser can't: no service worker or Push API, or it's nolune for iOS. */
	| 'unsupported'
	/** Safari on an iPhone or iPad, outside the Home Screen app, where Web Push isn't offered. */
	| 'needs-install'
	/** Turned down in the browser's settings for this site. */
	| 'blocked'
	| 'off'
	| 'on';

function isIosBrowser(): boolean {
	const ua = navigator.userAgent;
	return /iPhone|iPad|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

function supported(): boolean {
	return 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
}

/** Where this browser is: on, off, or why it can't be turned on. */
export async function webPushState(): Promise<WebPushState> {
	if (typeof window === 'undefined' || inIosApp()) return 'unsupported';
	if (!supported()) {
		const standalone = window.matchMedia('(display-mode: standalone)').matches;
		return isIosBrowser() && !standalone && 'serviceWorker' in navigator
			? 'needs-install'
			: 'unsupported';
	}
	if (Notification.permission === 'denied') return 'blocked';
	const registration = await navigator.serviceWorker.getRegistration();
	const subscription = await registration?.pushManager.getSubscription();
	if (!subscription) return 'off';
	const res = await fetch('/api/web-push');
	if (!res.ok) return 'off';
	const { on } = (await res.json()) as { on: boolean };
	return on ? 'on' : 'off';
}

/** Asks the browser, subscribes and tells nolune. Must run from a tap: browsers ask only then. */
export async function turnOnWebPush(): Promise<WebPushState> {
	const permission = await Notification.requestPermission();
	if (permission === 'denied') return 'blocked';
	if (permission !== 'granted') return 'off';
	const res = await fetch('/api/web-push');
	if (!res.ok) throw new Error(`nolune answered ${res.status}`);
	const { publicKey } = (await res.json()) as { publicKey: string };
	const registration = await navigator.serviceWorker.ready;
	let subscription = await registration.pushManager.getSubscription();
	// One made with another key (nolune's was replaced) can't take nolune's messages.
	if (subscription && !sameKey(subscription, publicKey)) {
		await subscription.unsubscribe();
		subscription = null;
	}
	subscription ??= await registration.pushManager.subscribe({
		userVisibleOnly: true,
		applicationServerKey: fromBase64Url(publicKey)
	});
	const saved = await fetch('/api/web-push', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(subscription.toJSON())
	});
	if (!saved.ok) throw new Error(`nolune answered ${saved.status}`);
	return 'on';
}

/** Stops them in this browser, for this session and with the push service. */
export async function turnOffWebPush(): Promise<WebPushState> {
	await fetch('/api/web-push', { method: 'DELETE' });
	const registration = await navigator.serviceWorker.getRegistration();
	await (await registration?.pushManager.getSubscription())?.unsubscribe();
	return 'off';
}

function sameKey(subscription: PushSubscription, publicKey: string): boolean {
	const key = subscription.options.applicationServerKey;
	if (!key) return true;
	return toBase64Url(new Uint8Array(key)) === publicKey.replace(/=+$/, '');
}

function fromBase64Url(text: string): Uint8Array<ArrayBuffer> {
	const base64 = text.replace(/-/g, '+').replace(/_/g, '/');
	const binary = atob(base64 + '='.repeat((4 - (base64.length % 4)) % 4));
	return Uint8Array.from(binary, (c) => c.charCodeAt(0));
}

function toBase64Url(bytes: Uint8Array): string {
	return btoa(String.fromCharCode(...bytes))
		.replace(/\+/g, '-')
		.replace(/\//g, '_')
		.replace(/=+$/, '');
}
