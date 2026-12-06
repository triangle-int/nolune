import { describe, expect, it } from 'vitest';
import { createConversation, getConversation, listConversations } from './conversations.ts';
import { ReadOnlyChatError, findMainConversation, mainConversation } from './main-conversation.ts';
import { sendMessage } from './runner.ts';
import { makeFamily, makePreset } from './test/fixtures.ts';

function family(who: string) {
	const { user, profile } = makeFamily(who);
	const preset = makePreset(`Sonnet ${who}`);
	return { user, profile, preset };
}

describe("a profile's one conversation", () => {
	it('is made once, the first time it is asked for', () => {
		const { user, profile } = family('Anna');
		expect(findMainConversation(profile.id)).toBeUndefined();
		const main = mainConversation(profile, user.id);
		expect(main).toMatchObject({ main: true, readOnly: false, hidden: false, createdBy: user.id });
		expect(mainConversation(profile, user.id).id).toBe(main.id);
		expect(findMainConversation(profile.id)?.id).toBe(main.id);
	});

	it('tells the agent to hand slow work to tasks, and only there', () => {
		const { user, profile, preset } = family('Eve');
		const main = mainConversation(profile, user.id);
		const other = createConversation({ profile, presetId: preset.id, userId: user.id });
		expect(getConversation(main.id)?.systemPrompt).toContain("# The profile's one conversation");
		expect(getConversation(main.id)?.systemPrompt).toContain('nolune agent run --report');
		expect(getConversation(other.id)?.systemPrompt).not.toContain(
			"# The profile's one conversation"
		);
	});

	it('turns the chats from before into history, but not background runs', () => {
		const { user, profile, preset } = family('Max');
		const trip = createConversation({ profile, presetId: preset.id, userId: user.id });
		const run = createConversation({ profile, presetId: preset.id, userId: null, hidden: true });

		const main = mainConversation(profile, user.id);

		expect(getConversation(trip.id)?.readOnly).toBe(true);
		expect(getConversation(run.id)?.readOnly).toBe(false);
		expect(
			listConversations(profile.id).map((c) => ({ id: c.id, main: c.main, readOnly: c.readOnly }))
		).toEqual(
			expect.arrayContaining([
				{ id: main.id, main: true, readOnly: false },
				{ id: trip.id, main: false, readOnly: true }
			])
		);
	});

	it('is one per profile', () => {
		const { user, profile, preset } = family('Leo');
		mainConversation(profile, user.id);
		expect(() =>
			createConversation({ profile, presetId: preset.id, userId: user.id, main: true })
		).toThrow();
	});

	it('keeps people from writing in history', async () => {
		const { user, profile, preset } = family('Eve');
		const trip = createConversation({ profile, presetId: preset.id, userId: user.id });
		mainConversation(profile, user.id);
		await expect(sendMessage(trip.id, user, 'Any news?')).rejects.toBeInstanceOf(ReadOnlyChatError);
	});

	it('needs a model to start', () => {
		const { user, profile } = makeFamily('Zoe');
		expect(() => mainConversation(profile, user.id)).toThrow('No models are set up yet.');
	});
});
