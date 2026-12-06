import { error, json } from '@sveltejs/kit';
import { ReadOnlyChatError, isReadOnly, isSubagentConversation, kick } from '@nolune/core';
import { translations } from '$lib/i18n';
import { requireConversation } from '$lib/server/access';
import type { RequestHandler } from './$types';

/** Retries after an error: runs the agent if the last message is still unanswered. */
export const POST: RequestHandler = ({ params, locals }) => {
	requireConversation(locals, params.id);
	// A subagent works for the agent that started it, which gives it more work if it should retry.
	if (isSubagentConversation(params.id)) {
		error(403, translations(locals.locale).m.chat.subagentRetry);
	}
	// History is for reading: the agent answers in the profile's conversation now.
	if (isReadOnly(params.id)) error(403, new ReadOnlyChatError().message);
	kick(params.id);
	return json({ ok: true });
};
