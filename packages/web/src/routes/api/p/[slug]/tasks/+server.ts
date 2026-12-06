import { json } from '@sveltejs/kit';
import { listTasks } from '@nolune/core';
import { requireProfile } from '$lib/server/access';
import type { RequestHandler } from './$types';

/**
 * The profile's tasks (core tasks.ts): the subagents working for it, whichever chat started them,
 * then the ones that ended in the last day. `/api/events` says `tasks` when they change.
 */
export const GET: RequestHandler = ({ params, locals }) => {
	const { profile } = requireProfile(locals, params.slug);
	return json({ tasks: listTasks(profile.id) });
};
