import { and, eq } from 'drizzle-orm';
import { createConversation, getConversation, type Conversation } from './conversations.ts';
import { getDb } from './db/index.ts';
import { conversation } from './db/schema.ts';
import type { Profile } from './profiles.ts';
import { getDefaultPreset } from './presets.ts';

/**
 * A profile has one conversation where people talk to nolune; topics live as tasks (tasks.ts), not
 * as chats of their own. The chats from before become history: people read them but don't write in
 * them (`readOnly`). Background runs and subagents still get hidden conversations of their own.
 */

/** Writing in a chat that is history now. */
export class ReadOnlyChatError extends Error {
	constructor() {
		super('This chat is history now. Write in the profile’s conversation instead.');
	}
}

/** The write lock first, so two people opening the profile at once don't both make one. */
const LOCKED = { behavior: 'immediate' } as const;

/** The profile's one conversation, if it has one yet. */
export function findMainConversation(profileId: string): Conversation | undefined {
	return getDb()
		.select()
		.from(conversation)
		.where(and(eq(conversation.profileId, profileId), eq(conversation.main, true)))
		.get();
}

/**
 * The profile's one conversation. The first time, it is made with the default model, and the
 * profile's chats so far become history.
 */
export function mainConversation(profile: Profile, userId: string | null): Conversation {
	const found = findMainConversation(profile.id);
	if (found) return found;
	return getDb().transaction(() => {
		const raced = findMainConversation(profile.id);
		if (raced) return raced;
		const preset = getDefaultPreset();
		if (!preset) throw new Error('No models are set up yet.');
		getDb()
			.update(conversation)
			.set({ readOnly: true })
			.where(and(eq(conversation.profileId, profile.id), eq(conversation.hidden, false)))
			.run();
		return createConversation({ profile, presetId: preset.id, userId, main: true });
	}, LOCKED);
}

/** Whether people can write in the conversation: not when it is history. */
export function isReadOnly(conversationId: string): boolean {
	return getConversation(conversationId)?.readOnly ?? false;
}
