import type { DisplayMedia, DisplayMessage } from '@nolune/core';

/**
 * The presence home says one thing at a time: a line the avatar speaks, with anything richer
 * (code, tables, math, pictures, more paragraphs) in a card under it, drawn by the chat's own
 * Markdown renderer.
 */

/** The longest line the avatar says before it cuts the rest to the card. */
export const MAX_LINE = 180;

export interface Reply {
	id: number;
	text: string;
	media: Record<string, DisplayMedia>;
	createdAt: number;
}

/** The last reply that has words in it: what nolune said most recently. */
export function lastReply(messages: DisplayMessage[]): Reply | null {
	for (let i = messages.length - 1; i >= 0; i--) {
		const msg = messages[i];
		if (msg.kind !== 'assistant') continue;
		const text = msg.blocks
			.flatMap((b) => (b.type === 'text' ? [b.text] : []))
			.join('\n\n')
			.trim();
		if (text) return { id: msg.id, text, media: msg.media, createdAt: msg.createdAt };
	}
	return null;
}

/** The last message someone in the profile sent, if any. */
export function lastHuman(messages: DisplayMessage[]): { id: number; createdAt: number } | null {
	for (let i = messages.length - 1; i >= 0; i--) {
		const msg = messages[i];
		if (msg.kind === 'human') return { id: msg.id, createdAt: msg.createdAt };
	}
	return null;
}

/** Markdown as words: pictures by their description, links by their label, no marks. */
export function plainText(markdown: string): string {
	return markdown
		.replace(/```[\s\S]*?(```|$)/g, ' ')
		.replace(/\$\$[\s\S]*?\$\$/g, ' ')
		.replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
		.replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+[.)])\s+/gm, '')
		.replace(/^\s*\|.*\|\s*$/gm, ' ')
		.replace(/(\*\*|__|\*|_|~~|`)/g, '')
		.replace(/\s+/g, ' ')
		.trim();
}

/**
 * The line the avatar says: the first sentence of the text, or of its first paragraph, cut at
 * `MAX_LINE` characters.
 */
export function headline(markdown: string): string {
	const firstParagraph =
		markdown
			.split(/\n\s*\n/)
			.map(plainText)
			.find(Boolean) ?? '';
	const sentence = firstParagraph.match(/^.+?[.!?…](?=\s|$)/)?.[0] ?? firstParagraph;
	if (sentence.length <= MAX_LINE) return sentence;
	const cut = sentence.slice(0, MAX_LINE);
	return `${cut.slice(0, Math.max(cut.lastIndexOf(' '), MAX_LINE / 2)).trimEnd()}…`;
}

/** Whether the text holds more than its line: the card shows it whole. */
export function hasMore(markdown: string): boolean {
	if (/```|\$\$|!\[|^\s*\|.*\|\s*$/m.test(markdown)) return true;
	return plainText(markdown).length > headline(markdown).replace(/…$/, '').length + 1;
}

/** "just now", "5 min ago", "2 h ago", or the day. */
export function ago(
	ms: number,
	m: {
		time: { justNow: string; minutesAgo: (n: number) => string; hoursAgo: (n: number) => string };
	},
	now = Date.now()
): string {
	const seconds = (now - ms) / 1000;
	if (seconds < 60) return m.time.justNow;
	if (seconds < 3600) return m.time.minutesAgo(Math.floor(seconds / 60));
	if (seconds < 86_400) return m.time.hoursAgo(Math.floor(seconds / 3600));
	return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}
