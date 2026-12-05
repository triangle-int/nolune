import { Marked } from 'marked';
import { describe, expect, it } from 'vitest';
import { mathExtension, typeset } from './math';

const marked = new Marked(
	mathExtension((tex, display) => `<m${display ? ' display' : ''}>${tex}</m>`)
);
const render = (text: string) => marked.parse(text, { async: false }).trim();

describe('math in replies', () => {
	it('reads all four delimiters', () => {
		expect(render('a $x^2$ b')).toBe('<p>a <m>x^2</m> b</p>');
		expect(render('a \\(x_1 + x_2\\) b')).toBe('<p>a <m>x_1 + x_2</m> b</p>');
		expect(render('$$\\frac{a}{b}$$')).toBe('<m display>\\frac{a}{b}</m>');
		expect(render('\\[\n\\sum_{i=1}^n i\n\\]')).toBe('<m display>\\sum_{i=1}^n i</m>');
	});

	it('keeps underscores and stars inside a formula out of emphasis', () => {
		expect(render('$a_1 * b_2 * c$')).toBe('<p><m>a_1 * b_2 * c</m></p>');
	});

	it('keeps lines of display math from becoming a list or a heading', () => {
		expect(render('$$\n- a\n# b\n$$')).toBe('<m display>- a\n# b</m>');
	});

	it('takes display math in the middle of a paragraph', () => {
		expect(render('so \\[x = 1\\] holds')).toBe('<p>so <m display>x = 1</m> holds</p>');
	});

	it('leaves prices alone', () => {
		expect(render('It costs $5 and $10.')).toBe('<p>It costs $5 and $10.</p>');
		expect(render('$5-$10')).toBe('<p>$5-$10</p>');
	});

	it('leaves escaped dollars and code alone', () => {
		expect(render('\\$x\\$')).toBe('<p>$x$</p>');
		expect(render('`$x$`')).toBe('<p><code>$x$</code></p>');
	});

	it('leaves an unfinished formula as text while it streams', () => {
		expect(render('$$\\frac{a')).toBe('<p>$$\\frac{a</p>');
	});
});

describe('typeset', () => {
	it('renders KaTeX with MathML for screen readers', () => {
		const html = typeset('x^2', false);
		expect(html).toContain('class="katex"');
		expect(html).toContain('<math');
	});

	it('shows bad LaTeX instead of throwing', () => {
		expect(typeset('\\frac{', false)).toContain('katex-error');
	});

	it('keeps out commands that link or load', () => {
		expect(typeset('\\href{https://example.com}{x}', false)).not.toContain('href="https');
		expect(typeset('\\includegraphics{https://example.com/a.png}', false)).not.toContain('<img');
	});
});
