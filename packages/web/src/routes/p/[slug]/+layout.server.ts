import {
	findMainConversation,
	listConversations,
	listFolders,
	listMembers,
	listProfilesForUser
} from '@nolune/core';
import { translations } from '$lib/i18n';
import { pictureUrl } from '$lib/pictures';
import { requireProfile } from '$lib/server/access';
import { LAST_PROFILE_COOKIE } from '$lib/server/last-profile';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = ({ locals, params, depends, cookies }) => {
	depends('nolune:conversations');
	// Pushed when someone renames the profile or changes its avatar, or a member their picture.
	depends('nolune:profiles');
	const { user, profile } = requireProfile(locals, params.slug);
	const { m } = translations(locals.locale);
	// Opening the app later lands here again.
	cookies.set(LAST_PROFILE_COOKIE, profile.slug, {
		path: '/',
		maxAge: 60 * 60 * 24 * 365,
		httpOnly: true,
		sameSite: 'lax'
	});
	return {
		profile: { slug: profile.slug, name: profile.name, avatar: profile.avatar },
		profiles: listProfilesForUser(user.id).map((p) => ({
			slug: p.slug,
			name: p.name,
			avatar: p.avatar
		})),
		/** Members' profile pictures by user id, for those who have one. */
		pictures: Object.fromEntries(
			listMembers(profile.id).flatMap((member) =>
				member.picture ? [[member.id, pictureUrl(member.picture)!]] : []
			)
		) as Record<string, string>,
		folders: listFolders(profile.id).map((f) => ({ id: f.id, name: f.name })),
		/** The profile talks in one conversation: the sidebar lists the chats from before as history. */
		hasMain: !!findMainConversation(profile.id),
		// The one conversation is the home, not a row of its own.
		conversations: listConversations(profile.id)
			.filter((c) => !c.main)
			.map((c) => ({
				id: c.id,
				title: c.title || m.common.newChat,
				presetName: c.presetName,
				folderId: c.folderId,
				updatedAt: c.updatedAt.getTime()
			})),
		sidebarOpen: cookies.get('sidebar_state') !== 'false'
	};
};
