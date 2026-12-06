import { error, json } from '@sveltejs/kit';
import { getTask, stopConversation } from '@nolune/core';
import { requireProfile } from '$lib/server/access';
import type { RequestHandler } from './$types';

/** Stops one of the profile's tasks, as Stop in its own chat does. */
export const POST: RequestHandler = ({ params, locals }) => {
	const { user, profile } = requireProfile(locals, params.slug);
	const task = getTask(profile.id, params.id);
	if (!task) error(404, 'No such task');
	if (task.active) stopConversation(task.conversationId, user.name);
	return json({ ok: true });
};
