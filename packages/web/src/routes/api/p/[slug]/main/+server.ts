import { error, json } from '@sveltejs/kit';
import { mainConversation, runningConversationIds } from '@nolune/core';
import { requireProfile } from '$lib/server/access';
import { chatSummary } from '$lib/server/api';
import type { RequestHandler } from './$types';

/**
 * The profile's one conversation (core main-conversation.ts), made the first time it's asked for,
 * which turns the profile's chats so far into history. Read and write it as any chat, at
 * `/api/c/<id>`.
 */
export const GET: RequestHandler = ({ params, locals }) => {
	const { user, profile } = requireProfile(locals, params.slug);
	try {
		return json(chatSummary(mainConversation(profile, user.id), new Set(runningConversationIds())));
	} catch (err) {
		if (err instanceof Error && err.message === 'No models are set up yet.')
			error(409, err.message);
		throw err;
	}
};
