import { describe, expect, it } from 'vitest';
import type { DisplayMessage } from '@nolune/core';
import { MAX_LINE, hasMore, headline, lastHuman, lastReply, plainText } from './presence';

const reply = (id: number, text: string): DisplayMessage => ({
	id,
	kind: 'assistant',
	blocks: [
		{ type: 'thinking', text: 'Hmm' },
		{ type: 'text', text }
	],
	media: {},
	stopReason: 'end_turn',
	usage: null,
	provider: null,
	model: null,
	createdAt: id
});

describe('the presence home', () => {
	it('says the first sentence of a reply', () => {
		expect(headline('Rain from two, so take umbrellas. Kate asked about the party.')).toBe(
			'Rain from two, so take umbrellas.'
		);
		expect(headline('## Plans\n\n**Octopus** is cheapest, at [£84](https://x.y) a month')).toBe(
			'Plans'
		);
		expect(headline('```js\nlet a\n```\n\nHere is the code.')).toBe('Here is the code.');
	});

	it('cuts a long line at a word', () => {
		const line = headline('word '.repeat(80));
		expect(line.length).toBeLessThanOrEqual(MAX_LINE + 1);
		expect(line.endsWith('word…')).toBe(true);
	});

	it('puts code, tables, math, pictures and more sentences in the card', () => {
		expect(hasMore('Done.')).toBe(false);
		expect(hasMore('Done. And another thing.')).toBe(true);
		expect(hasMore('Here:\n\n```py\nprint(1)\n```')).toBe(true);
		expect(hasMore('Here:\n\n| a | b |\n|---|---|\n| 1 | 2 |')).toBe(true);
		expect(hasMore('Euler: $$e^{i\\pi}+1=0$$')).toBe(true);
		expect(hasMore('![a chart](chart.png)')).toBe(true);
	});

	it('reads markdown as words', () => {
		expect(plainText('- **Bold** and `code` with ![a cat](c.png)')).toBe(
			'Bold and code with a cat'
		);
	});

	it('finds the last reply with words, and the last message someone sent', () => {
		const messages: DisplayMessage[] = [
			reply(1, 'First.'),
			{
				id: 2,
				kind: 'human',
				senderId: 'u',
				senderName: 'Anna',
				text: 'Hi',
				attachments: [],
				queued: false,
				createdAt: 2
			},
			reply(3, '  ')
		];
		expect(lastReply(messages)?.text).toBe('First.');
		expect(lastHuman(messages)?.id).toBe(2);
		expect(lastReply([])).toBeNull();
	});
});
