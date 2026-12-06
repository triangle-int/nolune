import { error, json } from '@sveltejs/kit';
import { SubagentError, getTask, steerTask } from '@nolune/core';
import { requireProfile } from '$lib/server/access';
import type { RequestHandler } from './$types';

/** `{text}`: tells one of the profile's working tasks something, from its sheet. */
export const POST: RequestHandler = async ({ params, locals, request }) => {
	const { user, profile } = requireProfile(locals, params.slug);
	const body = (await request.json().catch(() => null)) as { text?: unknown } | null;
	const text = typeof body?.text === 'string' ? body.text.trim() : '';
	if (!text) error(400, 'Send JSON with a text');
	const task = getTask(profile.id, params.id);
	if (!task) error(404, 'No such task');
	try {
		steerTask(task, user.name, text);
	} catch (err) {
		if (err instanceof SubagentError) error(409, err.message);
		throw err;
	}
	return json({ ok: true });
};
