import { redirect } from '@sveltejs/kit';
import {
	findMainConversation,
	getDefaultPreset,
	listTasks,
	mainConversation,
	outboxFor,
	sendMessage
} from '@nolune/core';
import { requireProfile } from '$lib/server/access';
import type { Actions, PageServerLoad } from './$types';

/**
 * The profile's home: its assistant, present, saying one thing at a time (the outbox's top item,
 * or its last reply), its tasks around it, and a box to talk to it in its one conversation. Opening
 * it the first time makes that conversation, and the chats from before become history.
 */
export const load: PageServerLoad = ({ locals, params, depends }) => {
	// Pushed by /api/events as the outbox and the tasks change.
	depends('nolune:notifications', 'nolune:tasks');
	const { user, profile } = requireProfile(locals, params.slug);
	const main = getDefaultPreset() ? mainConversation(profile, user.id) : undefined;
	return {
		mainId: main?.id ?? null,
		outbox: outboxFor(user.id, profile.id),
		tasks: listTasks(profile.id),
		// Picks the greeting, so the page the server renders and the browser's show the same one.
		greetingSeed: Math.random()
	};
};

export const actions: Actions = {
	/**
	 * A folder's page still posts its new chat here: the message goes to the profile's one
	 * conversation, and the home shows the reply.
	 */
	default: async ({ locals, params, request }) => {
		const { user, profile } = requireProfile(locals, params.slug);
		const form = await request.formData();
		const text = form.get('text')?.toString().trim() ?? '';
		const uploads = form.getAll('upload').map(String);
		const main = findMainConversation(profile.id) ?? mainConversation(profile, user.id);
		if (text || uploads.length) {
			await sendMessage(main.id, { id: user.id, name: user.name }, text, uploads);
		}
		redirect(303, `/p/${profile.slug}`);
	}
};
