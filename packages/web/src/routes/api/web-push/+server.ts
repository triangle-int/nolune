import { error, json } from '@sveltejs/kit';
import {
	forgetSessionWebPush,
	isWebPushSubscription,
	registerWebPush,
	sessionHasWebPush,
	webPushPublicKey
} from '@nolune/core';
import { requireUser } from '$lib/server/access';
import type { RequestHandler } from './$types';

/**
 * The bell's notifications in this browser, through Web Push (packages/core/src/web-push.ts).
 * `GET` gives nolune's public key to subscribe with and whether this session's browser is on;
 * `POST` takes the browser's subscription (`PushSubscription.toJSON()`); `DELETE` turns it off.
 * Signing out turns it off too.
 */
export const GET: RequestHandler = ({ locals }) => {
	requireUser(locals);
	return json({
		publicKey: webPushPublicKey(),
		on: locals.session ? sessionHasWebPush(locals.session.id) : false
	});
};

export const POST: RequestHandler = async ({ locals, request }) => {
	const user = requireUser(locals);
	const body = (await request.json().catch(() => null)) as unknown;
	if (!locals.session || !isWebPushSubscription(body)) error(400, 'Not a push subscription');
	registerWebPush({ subscription: body, userId: user.id, sessionId: locals.session.id });
	return new Response(null, { status: 204 });
};

export const DELETE: RequestHandler = ({ locals }) => {
	requireUser(locals);
	if (locals.session) forgetSessionWebPush(locals.session.id);
	return new Response(null, { status: 204 });
};
