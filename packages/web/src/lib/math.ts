import katex from 'katex';
import type { MarkedExtension, Tokens } from 'marked';

/**
 * LaTeX in replies, in the four ways models write it: `$$…$$` and `\[…\]` for display math,
 * `$…$` and `\(…\)` inline. Without this, marked reads `\(` and `\[` as escaped brackets and
 * `_` and `*` inside a formula as emphasis, so formulas came out as mangled text.
 */

/** Display math on lines of its own, so lines inside it can't start a list, a heading or a quote. */
const BLOCK = [
	/^ {0,3}\$\$([\s\S]+?)\$\$[ \t]*(?:\n+|$)/,
	/^ {0,3}\\\[([\s\S]+?)\\\][ \t]*(?:\n+|$)/
];
const BLOCK_START = /^ {0,3}(?:\$\$|\\\[)/m;

const INLINE: { pattern: RegExp; display: boolean }[] = [
	{ pattern: /^\$\$([\s\S]+?)\$\$/, display: true },
	{ pattern: /^\\\[([\s\S]+?)\\\]/, display: true },
	{ pattern: /^\\\(([\s\S]+?)\\\)/, display: false },
	// Pandoc's rule, so prices aren't read as math ("$5 and $10"): no space just inside the
	// dollars, and no digit right after the closing one.
	{ pattern: /^\$(?![\s$])((?:\\.|[^\\$\n])+?)(?<![\s\\])\$(?!\d)/, display: false }
];
const INLINE_START = /\$|\\[([]/;

interface MathToken extends Tokens.Generic {
	type: 'math';
	tex: string;
	display: boolean;
}

/** `render` gets the formula's source and whether it is display math, and returns HTML. */
export function mathExtension(render: (tex: string, display: boolean) => string): MarkedExtension {
	return {
		extensions: [
			{
				name: 'blockMath',
				level: 'block',
				start: (src) => src.match(BLOCK_START)?.index,
				tokenizer(src): MathToken | undefined {
					for (const pattern of BLOCK) {
						const match = pattern.exec(src);
						if (match && match[1].trim()) {
							return { type: 'math', raw: match[0], tex: match[1].trim(), display: true };
						}
					}
				}
			},
			{
				name: 'inlineMath',
				level: 'inline',
				start: (src) => src.match(INLINE_START)?.index,
				tokenizer(src): MathToken | undefined {
					for (const { pattern, display } of INLINE) {
						const match = pattern.exec(src);
						if (match && match[1].trim()) {
							return { type: 'math', raw: match[0], tex: match[1].trim(), display };
						}
					}
				}
			},
			{
				name: 'math',
				renderer: (token) => render(token.tex, token.display)
			}
		]
	};
}

/**
 * A formula as KaTeX HTML. Bad LaTeX shows its source in the error color rather than throwing,
 * which also covers a formula that is still being streamed. `trust: false` keeps out the commands
 * that load or link anything (\href, \url, \includegraphics, \htmlStyle and the like).
 */
export function typeset(tex: string, display: boolean): string {
	return katex.renderToString(tex, {
		displayMode: display,
		throwOnError: false,
		output: 'htmlAndMathml',
		strict: 'ignore',
		trust: false
	});
}
