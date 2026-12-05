import type { DisplayMedia } from '@nolune/core';
import { describe, expect, it, vi } from 'vitest';
import { translations } from './i18n';
import { renderMarkdown } from './markdown';

// The rendering runs in the browser only; here the tests read its HTML before sanitizing.
vi.mock('$app/environment', () => ({ browser: true }));
vi.mock('dompurify', () => ({ default: { addHook: () => {}, sanitize: (html: string) => html } }));

const en = translations('en');

function file(id: string, name: string): DisplayMedia {
	const mime = 'application/octet-stream';
	return {
		status: 'ok',
		id,
		name,
		mime,
		bytes: 46 * 1024,
		width: null,
		height: null,
		viewable: false
	};
}

const media = {
	conversationId: 'c1',
	media: {
		'/work/Quiet-Water-Wind.bbmodel': file('m1', 'Quiet-Water-Wind.bbmodel'),
		'/work/Ferryman-Hat-Low.bbmodel': file('m2', 'Ferryman-Hat-Low.bbmodel')
	}
};

/** The text a reader sees, without the markup. */
function text(html: string): string {
	return html
		.replace(/<\/?(a|p)\b[^>]*>/g, '')
		.replace(/<[^>]+>/g, ' ')
		.replace(/\s+/g, ' ')
		.trim();
}

describe('file cards', () => {
	it('keep a sentence whole and go under it', () => {
		const html = renderMarkdown(
			'Found both: [the quiet water](/work/Quiet-Water-Wind.bbmodel), and [the hat](/work/Ferryman-Hat-Low.bbmodel).',
			en,
			media
		);
		const [sentence, cards] = html.split('</p>');
		expect(text(sentence)).toBe('Found both: the quiet water, and the hat.');
		expect(sentence).toContain('href="/api/c/c1/media/m1?download"');
		expect(sentence).not.toContain('data-media-file');
		expect(cards.match(/data-media-file/g)).toHaveLength(2);
		expect(text(cards)).toBe('Quiet-Water-Wind.bbmodel 46 KB Ferryman-Hat-Low.bbmodel 46 KB');
	});

	it('stand alone when nothing but punctuation is around them', () => {
		const html = renderMarkdown(
			'[The quiet water](/work/Quiet-Water-Wind.bbmodel), [the hat](/work/Ferryman-Hat-Low.bbmodel).',
			en,
			media
		);
		expect(html).not.toContain('<p>');
		expect(html.match(/data-media-file/g)).toHaveLength(2);
		expect(text(html)).toBe(
			'The quiet water Quiet-Water-Wind.bbmodel · 46 KB the hat Ferryman-Hat-Low.bbmodel · 46 KB'
		);
	});

	it('keep a list item sentence whole too', () => {
		const html = renderMarkdown(
			'- The hat is [here](/work/Ferryman-Hat-Low.bbmodel) now',
			en,
			media
		);
		expect(text(html.split('<a href="/api/c/c1/media/m2?download" download')[0])).toBe(
			'The hat is'
		);
		expect(html).toMatch(/now<a [^>]*data-media-file/);
	});

	it('leave paragraphs without files alone', () => {
		expect(renderMarkdown('Just [a link](https://example.com).', en, media)).toBe(
			'<p>Just <a href="https://example.com">a link</a>.</p>\n'
		);
	});
});
