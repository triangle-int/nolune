import { browser } from '$app/environment';
import type { DisplayMedia } from '@nolune/core';
import { isMediaHref } from '@nolune/core/media-refs';
import DOMPurify from 'dompurify';
import { Copy, Download, File, FileX, Image, ImageOff, type IconNode } from 'lucide';
import { Marked, type Token } from 'marked';
import { copyText } from './clipboard';
import { formatBytes } from './format';
import type { I18n, Messages } from './i18n';
import { mathExtension, typeset } from './math';

/** A Lucide icon as markup, for the buttons and cards inside rendered HTML. */
function iconSvg(node: IconNode, size: number, className?: string): string {
	return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"${className ? ` class="${className}"` : ''}>${node
		.map(
			([tag, attrs]) =>
				`<${tag} ${Object.entries(attrs)
					.map(([name, value]) => `${name}="${value}"`)
					.join(' ')}/>`
		)
		.join('')}</svg>`;
}

const COPY_ICON = iconSvg(Copy, 14);
const FILE_ICON = iconSvg(File, 20, 'shrink-0 text-muted-foreground');
const DOWNLOAD_ICON = iconSvg(Download, 16, 'shrink-0 text-muted-foreground');
const IMAGE_ICON = iconSvg(Image, 20, 'shrink-0');
const IMAGE_OFF_ICON = iconSvg(ImageOff, 16, 'shrink-0 text-muted-foreground');
const FILE_X_ICON = iconSvg(FileX, 16, 'shrink-0 text-muted-foreground');

function escapeHtml(text: string): string {
	return text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');
}

/** Where a reply's pictures and files come from. */
export interface MediaContext {
	conversationId: string;
	/** The copies made when the reply was saved, keyed by link target. */
	media?: Record<string, DisplayMedia>;
	/** The reply is still being written, so nothing has been copied yet. */
	pending?: boolean;
}

type CopiedMedia = Extract<DisplayMedia, { status: 'ok' }>;

/** Set only while renderMarkdown parses, which is synchronous. */
let context: MediaContext | undefined;
let language: Pick<I18n, 'intl' | 'm'> | undefined;

/** Pictures are at most this tall in the chat; the viewer shows them full size. */
const MAX_PICTURE_HEIGHT = 448;

function mediaUrl(id: string, download = false): string {
	const conversation = encodeURIComponent(context?.conversationId ?? '');
	return `/api/c/${conversation}/media/${encodeURIComponent(id)}${download ? '?download' : ''}`;
}

function picture(media: CopiedMedia, alt: string, m: Messages): string {
	// The size holds the picture's space before it loads, so the chat doesn't jump.
	let size = '';
	if (media.width && media.height) {
		const scale = Math.min(1, MAX_PICTURE_HEIGHT / media.height);
		size = ` width="${Math.round(media.width * scale)}" height="${Math.round(media.height * scale)}"`;
	}
	return `<button type="button" data-media-view data-name="${escapeHtml(media.name)}" data-download="${mediaUrl(media.id, true)}" aria-label="${escapeHtml(m.attachments.open(alt || media.name))}" class="my-1 mr-1.5 inline-block max-w-full cursor-zoom-in overflow-hidden rounded-xl align-top"><img src="${mediaUrl(media.id)}" alt="${escapeHtml(alt)}"${size} loading="lazy" decoding="async" class="block h-auto max-h-[28rem] max-w-full bg-muted"></button>`;
}

/**
 * File cards go on a line of their own, under the text that introduces them ("It's here:"),
 * rather than in the middle of the sentence. Pictures stay inline so they can sit side by side.
 */
const OWN_LINE = 'my-2 flex w-fit';
const INLINE = 'my-1 mr-1.5 inline-flex align-middle';

/** `label` is HTML. */
function fileCard(media: CopiedMedia, label: string, lang: Pick<I18n, 'intl' | 'm'>): string {
	const name = escapeHtml(media.name);
	const size = formatBytes(media.bytes, lang);
	const details = label === name ? size : `${name} · ${size}`;
	return `<a href="${mediaUrl(media.id, true)}" download="${name}" data-media-file class="${OWN_LINE} max-w-full items-center gap-3 rounded-xl border px-3 py-2 leading-snug hover:bg-muted">${FILE_ICON}<span class="min-w-0"><span class="block truncate font-medium">${label}</span><span class="block truncate text-xs text-muted-foreground">${details}</span></span>${DOWNLOAD_ICON}</a>`;
}

/** Something the reply links to that couldn't be copied. `label` is HTML. */
function problem(icon: string, label: string, reason: string, layout: string): string {
	return `<span data-media-problem class="${layout} max-w-full items-center gap-2 rounded-xl border border-dashed px-3 py-2 text-sm leading-snug">${icon}<span class="min-w-0"><span class="font-medium">${label}</span> <span class="text-muted-foreground">· ${escapeHtml(reason)}</span></span></span>`;
}

function pendingPicture(alt: string): string {
	return `<span data-media-pending class="my-1 mr-1.5 inline-flex h-40 w-60 max-w-full animate-pulse flex-col items-center justify-center gap-2 rounded-xl bg-muted p-3 text-center align-top text-sm text-muted-foreground">${IMAGE_ICON}<span class="line-clamp-2">${escapeHtml(alt)}</span></span>`;
}

function pendingFile(label: string): string {
	return `<span data-media-pending class="${OWN_LINE} max-w-full animate-pulse items-center gap-3 rounded-xl border px-3 py-2 leading-snug">${FILE_ICON}<span class="min-w-0 truncate font-medium">${label}</span></span>`;
}

/** A file the sentence names, as a plain download link in the text. `label` is HTML. */
function fileLink(media: CopiedMedia, label: string): string {
	return `<a href="${mediaUrl(media.id, true)}" download="${escapeHtml(media.name)}">${label}</a>`;
}

/**
 * The cards for the files a sentence names, while the sentence's text renders; see withFileCards.
 * Unset, each file renders as its card right where it is.
 */
let cards: string[] | undefined;

/** A file's card, or with `cards` collecting, its place in the sentence. Both are HTML. */
function place(card: string, inSentence: string): string {
	if (!cards) return card;
	cards.push(card);
	return inSentence;
}

/** Whether this inline token renders as a file card (see link and image below). */
function isFileToken(token: Token): boolean {
	if (!context) return false;
	if (token.type === 'link') {
		// Without a copy, and with none coming, the link is just its words.
		return isMediaHref(token.href, 'link') && (!!context.media?.[token.href] || !!context.pending);
	}
	if (token.type === 'image') {
		const media = context.media?.[token.href];
		return media?.status === 'ok' && !media.viewable;
	}
	return false;
}

/** The text of `tokens` other than the files they link to. */
function textBesideFiles(tokens: Token[]): string {
	return tokens
		.map((token) => {
			if (isFileToken(token)) return '';
			if ('tokens' in token && token.tokens) return textBesideFiles(token.tokens);
			return token.raw;
		})
		.join('');
}

/** The files among `tokens`, wherever they sit (in emphasis, say). */
function fileTokens(tokens: Token[]): Token[] {
	return tokens.flatMap((token) => {
		if (isFileToken(token)) return [token];
		return 'tokens' in token && token.tokens ? fileTokens(token.tokens) : [];
	});
}

/**
 * A paragraph that links to files. Cards in the middle of a sentence cut it into pieces ("Here
 * are both: [card] , and [card] ."), so the sentence stays whole with the files as links in it
 * and their cards go under it, by the files' names. Files with nothing but punctuation around
 * them are just their cards. HTML, or undefined for text without files.
 */
function withFileCards(
	tokens: Token[],
	render: (tokens: Token[]) => string,
	paragraph: boolean
): string | undefined {
	if (cards) return undefined;
	const files = fileTokens(tokens);
	if (!files.length) return undefined;
	if (!/[\p{L}\p{N}]/u.test(textBesideFiles(tokens))) return render(files);
	const collected: string[] = (cards = []);
	try {
		const text = render(tokens);
		return `${paragraph ? `<p>${text}</p>\n` : text}${collected.join('')}`;
	} finally {
		cards = undefined;
	}
}

/** The interface's language, while renderMarkdown parses. */
function words(): Pick<I18n, 'intl' | 'm'> {
	if (!language) throw new Error('renderMarkdown sets the language before parsing');
	return language;
}

/**
 * Typeset formulas, set only while renderMarkdown parses. KaTeX lays formulas out with inline
 * styles, which SANITIZE forbids, so the parse leaves an empty placeholder for each formula and
 * the KaTeX HTML goes in after sanitizing. Its styles are KaTeX's own sizes and checked colors,
 * never text from the reply (see typeset).
 */
let formulas: string[] | undefined;

const marked = new Marked(
	mathExtension((tex, display) => {
		if (!formulas) throw new Error('renderMarkdown collects formulas while parsing');
		formulas.push(typeset(tex, display));
		// A span even for display math, which can sit in a paragraph: KaTeX's display is a block.
		return `<span data-math="${formulas.length - 1}"></span>`;
	})
);
marked.use({
	gfm: true,
	renderer: {
		paragraph({ tokens }) {
			return withFileCards(tokens, (inline) => this.parser.parseInline(inline), true) ?? false;
		},
		// The text of a list item that isn't a paragraph of its own.
		text(token) {
			if (!('tokens' in token) || !token.tokens) return false;
			const inline = (tokens: Token[]) => this.parser.parseInline(tokens);
			return withFileCards(token.tokens, inline, false) ?? false;
		},
		// Code blocks get a header with the language and a copy button, like ChatGPT.
		code({ text, lang }) {
			const { m } = words();
			const code = escapeHtml((lang ?? '').split(/\s/)[0]);
			return `<div data-code-block class="my-3 overflow-hidden rounded-2xl border bg-muted/50">
<div class="flex h-9 items-center justify-between pr-2 pl-4 text-xs text-muted-foreground"><span>${code || m.markdown.text}</span><button type="button" data-copy class="flex items-center gap-1.5 rounded-lg px-2 py-1 hover:bg-accent hover:text-foreground">${COPY_ICON}<span>${escapeHtml(m.common.copy)}</span></button></div>
<pre class="overflow-x-auto px-4 pb-4"><code>${escapeHtml(text)}</code></pre></div>`;
		},
		// Pictures show nolune's copy of the file (see @nolune/core media.ts), never the link itself.
		image({ href, text, tokens }) {
			const alt = tokens ? this.parser.parseInline(tokens, this.parser.textRenderer) : text;
			const lang = words();
			const media = context?.media?.[href];
			if (media?.status === 'ok') {
				if (media.viewable) return picture(media, alt, lang.m);
				return place(
					fileCard(media, escapeHtml(cards ? media.name : alt || media.name), lang),
					fileLink(media, escapeHtml(alt || media.name))
				);
			}
			if (media) {
				return problem(IMAGE_OFF_ICON, escapeHtml(alt || media.name), media.error, INLINE);
			}
			if (context?.pending && isMediaHref(href, 'image')) return pendingPicture(alt);
			const { markdown } = lang.m;
			return problem(
				IMAGE_OFF_ICON,
				escapeHtml(alt || markdown.picture),
				markdown.notAvailable,
				INLINE
			);
		},
		// Links to files on the computer become downloads of the copy; web links stay links.
		link(token) {
			if (!context || !isMediaHref(token.href, 'link')) return false;
			const label = this.parser.parseInline(token.tokens);
			const media = context.media?.[token.href];
			// In a sentence, the card goes by the file's name: the sentence already says what it is.
			if (media?.status === 'ok') {
				const name = escapeHtml(media.name);
				return place(fileCard(media, cards ? name : label, words()), fileLink(media, label));
			}
			if (media) return place(problem(FILE_X_ICON, label, media.error, OWN_LINE), label);
			// Written before files were copied: the path means nothing to the browser.
			return context.pending ? place(pendingFile(label), label) : label;
		}
	}
});

const MATH_PLACEHOLDER = /<span data-math="(\d+)"><\/span>/g;

const SANITIZE = {
	ADD_ATTR: ['target'],
	// Nothing in a reply may load from another site without a click, since the URL could carry
	// what the reply knows (prompt injection): no stylesheets or inline styles, which can load
	// url(), no audio or video, no alternative image sources, no SVG images.
	FORBID_TAGS: ['style', 'video', 'audio', 'source', 'track', 'picture', 'image', 'feImage'],
	FORBID_ATTR: ['style', 'srcset', 'poster', 'background']
};

let hooked = false;

/**
 * Markdown to sanitized HTML. Only used in the browser; the server never renders messages.
 * With `media`, pictures and file links show the copies made for the reply. `lang` is the
 * interface's, for the copy buttons and file cards around the text; the text stays as it is.
 */
export function renderMarkdown(
	text: string,
	lang: Pick<I18n, 'intl' | 'm'>,
	media?: MediaContext
): string {
	if (!browser) return `<p>${escapeHtml(text)}</p>`;
	if (!hooked) {
		DOMPurify.addHook('afterSanitizeAttributes', (node) => {
			if (node.tagName === 'A' && node.getAttribute('href') && !node.hasAttribute('download')) {
				node.setAttribute('target', '_blank');
				node.setAttribute('rel', 'noopener noreferrer');
			}
			// Pictures only ever come from nolune's own copies (see SANITIZE).
			if (node.tagName === 'IMG' && !node.getAttribute('src')?.startsWith('/api/c/')) {
				node.removeAttribute('src');
			}
		});
		hooked = true;
	}
	context = media;
	language = lang;
	const rendered: string[] = (formulas = []);
	try {
		const html = DOMPurify.sanitize(marked.parse(text, { async: false }), SANITIZE);
		// A placeholder written into the reply as HTML can only repeat one of its own formulas.
		return html.replace(MATH_PLACEHOLDER, (placeholder, index) => rendered[index] ?? placeholder);
	} finally {
		context = undefined;
		language = undefined;
		formulas = undefined;
	}
}

/** Handles the copy buttons inside rendered code blocks. */
export function codeCopyButtons(m: Messages) {
	return (node: HTMLElement) => {
		const onClick = async (event: MouseEvent) => {
			const button = (event.target as Element).closest<HTMLButtonElement>('[data-copy]');
			if (!button) return;
			const code = button.closest('[data-code-block]')?.querySelector('code')?.textContent ?? '';
			await copyText(code);
			const label = button.querySelector('span');
			if (!label) return;
			label.textContent = m.common.copied;
			setTimeout(() => (label.textContent = m.common.copy), 2000);
		};
		node.addEventListener('click', onClick);
		return () => node.removeEventListener('click', onClick);
	};
}
