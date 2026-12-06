import { error, json } from '@sveltejs/kit';
import { handleNotification } from '@nolune/core';
import { requireUser } from '$lib/server/access';
import type { RequestHandler } from './$types';

/** Takes it out of the profile's outbox for everyone: someone dealt with it. It stays in the bell. */
export const POST: RequestHandler = ({ locals, params }) => {
	const user = requireUser(locals);
	if (!handleNotification(params.id, user.id, user.name)) error(404, 'Notification not found');
	return json({ ok: true });
};
