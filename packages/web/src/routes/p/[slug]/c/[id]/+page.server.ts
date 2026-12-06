import { error, fail, redirect } from '@sveltejs/kit';
import { TitleError, renameConversation } from '@nolune/core';
import { translations } from '$lib/i18n';
import { requireConversation } from '$lib/server/access';
import { chatPageData } from '$lib/server/chat-page';
import { removeChat } from '$lib/server/chats';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals, params }) => {
	const { conversation, profile } = requireConversation(locals, params.id);
	const { m } = translations(locals.locale);
	if (profile.slug !== params.slug) error(404, m.errors.conversationNotFound);
	return chatPageData(conversation, m);
};

export const actions: Actions = {
	rename: async ({ locals, params, request }) => {
		requireConversation(locals, params.id);
		const form = await request.formData();
		try {
			renameConversation(params.id, form.get('title')?.toString() ?? '');
		} catch (err) {
			if (err instanceof TitleError) return fail(400, { message: err.message });
			throw err;
		}
	},

	delete: async ({ locals, params }) => {
		const { profile, user } = requireConversation(locals, params.id);
		removeChat(params.id, user.name);
		redirect(303, `/p/${profile.slug}`);
	}
};
