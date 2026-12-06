import { json } from '@sveltejs/kit';
import { outboxFor } from '@nolune/core';
import { requireProfile } from '$lib/server/access';
import type { RequestHandler } from './$types';

/**
 * The profile's outbox (core notifications.ts): what nobody has dealt with yet, ranked. `top` is the
 * one thing the avatar says; `rest` waits behind it. `/api/events` says `notifications` when it
 * changes.
 */
export const GET: RequestHandler = ({ params, locals }) => {
	const { profile, user } = requireProfile(locals, params.slug);
	return json(outboxFor(user.id, profile.id));
};
