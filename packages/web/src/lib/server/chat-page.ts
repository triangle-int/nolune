import {
	EFFORTS,
	commandMode,
	getConversation,
	getDefaultPreset,
	heldFileProviders,
	listPresets,
	subagentByConversation,
	type Conversation
} from '@nolune/core';
import type { Messages } from '$lib/i18n';

/** What a chat's page needs to show one conversation: its own page's, and the home's for the main one. */
export function chatPageData(conversation: Conversation, m: Messages) {
	const subagent = subagentByConversation(conversation.id);
	return {
		conversation: {
			id: conversation.id,
			title: conversation.title,
			presetId: conversation.presetId,
			presetName: conversation.presetName,
			provider: conversation.provider,
			effort: conversation.effort,
			contextWindow: conversation.contextWindow,
			/** Providers holding pictures and PDFs of this chat that another can't open. */
			heldBy: heldFileProviders(conversation.id),
			hidden: conversation.hidden,
			/** History from before the profile's one conversation: for reading only. */
			readOnly: conversation.readOnly,
			cacheTtl: conversation.cacheTtl,
			/** How its commands run: its own choice, and what Models & keys says. */
			commands: { mode: conversation.commandMode, fallback: commandMode() },
			/** A subagent's own chat: who started it, where. */
			subagent: subagent
				? {
						name: subagent.name,
						parentId: subagent.parentId,
						parentTitle: getConversation(subagent.parentId)?.title || m.chat.aChat
					}
				: null
		},
		efforts: [...EFFORTS],
		/** The models it can switch to. */
		presets: listPresets().map((p) => ({ id: p.id, name: p.name, provider: p.provider })),
		defaultPresetId: getDefaultPreset()?.id ?? ''
	};
}
