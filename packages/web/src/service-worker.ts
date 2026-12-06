/// <reference no-default-lib="true"/>
/// <reference lib="esnext" />
/// <reference lib="webworker" />
/// <reference types="@sveltejs/kit" />

/**
 * What lets nolune be installed as an app (static/manifest.webmanifest) and open without the
 * network. SvelteKit registers it on every page.
 *
 * Only the app's own code and static files are kept: they're the same for everyone, and the code's
 * names change with each build. The static files (icons, the offline page) are fetched on install;
 * the code is kept as pages load it, so installing doesn't download all of it (sounds and fonts
 * included). Pages and /api/ carry a person's chats and are never cached: a page always comes from
 * nolune, and when nolune can't be reached the app shows static/offline.html instead of the
 * browser's error.
 */
import { build, files, version } from '$service-worker';

const sw = self as unknown as ServiceWorkerGlobalScope;

const CACHE = `nolune-${version}`;
const OFFLINE = '/offline.html';
const STATIC = new Set(files);
const CODE = new Set(build);

sw.addEventListener('install', (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(files))
			.then(() => sw.skipWaiting())
	);
});

sw.addEventListener('activate', (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
			)
			.then(() => sw.clients.claim())
	);
});

sw.addEventListener('fetch', (event) => {
	const { request } = event;
	if (request.method !== 'GET') return;
	const url = new URL(request.url);
	if (url.origin !== sw.location.origin) return;

	// Sounds are played in ranges (Safari asks for them), which a whole cached file doesn't answer.
	if ((STATIC.has(url.pathname) || CODE.has(url.pathname)) && !request.headers.has('range')) {
		event.respondWith(cached(request));
		return;
	}

	if (request.mode === 'navigate') {
		event.respondWith(
			fetch(request).catch(async () => (await caches.match(OFFLINE)) ?? Response.error())
		);
	}
});

/** From the cache, else from nolune, keeping it for next time. */
async function cached(request: Request): Promise<Response> {
	const cache = await caches.open(CACHE);
	const hit = await cache.match(request);
	if (hit) return hit;
	const response = await fetch(request);
	if (response.status === 200) void cache.put(request, response.clone());
	return response;
}
