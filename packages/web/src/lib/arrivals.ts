import type { Attachment } from 'svelte/attachments';

/** Where something arrives from: people's messages from the composer, the rest on the left. */
export type ArrivalSide = 'sent' | 'received';

/** The typing bubble's own size (TypingBubble.svelte), that a reply's bubble grows from. */
const TYPING_BUBBLE = { width: 64, height: 44 };

/** A small overshoot, like Messages' send. */
const SPRING = 'cubic-bezier(0.34, 1.45, 0.64, 1)';

/**
 * How a chat moves, as Messages does: a message someone sends rises into place from the composer
 * and springs a little, nolune's reply and the cards slide up on the left. Only what arrives while
 * the chat is open moves; what was there when it loaded just shows. With reduced motion, things
 * fade in instead. The iOS app moves the same (ChatMotion.swift): keep the two alike.
 */
export class Arrivals {
	#known = new Set<string>();
	/** When each recent arrival started, so one that moves (waiting in line, then sent) carries on. */
	#started = new Map<string, number>();
	#seeded = false;

	/** What the chat held when it loaded: it's already there, so it doesn't arrive. */
	seed(keys: Iterable<string>) {
		if (this.#seeded) return;
		this.#seeded = true;
		for (const key of keys) this.#known.add(key);
	}

	/** True the first time a key is seen after the chat loaded. */
	isNew(key: string): boolean {
		return this.#seeded && !this.#known.has(key);
	}

	/** Moves the element in the first time its key shows after the chat loaded. */
	arrive(key: string, side: ArrivalSide): Attachment<HTMLElement> {
		return (node) => {
			const fresh = this.isNew(key);
			this.#known.add(key);
			if (typeof node.animate !== 'function') return;
			const now = performance.now();
			if (fresh) this.#started.set(key, now);
			const started = this.#started.get(key);
			if (started === undefined) return;
			const elapsed = now - started;
			if (elapsed >= 450) {
				this.#started.delete(key);
				return;
			}
			const animation = this.#animate(node, side);
			animation.currentTime = elapsed;
		};
	}

	/**
	 * The typing bubble becoming the reply's first words: the text's bubble opens out from the
	 * typing bubble's size, at the same corner, the first time its key shows after the chat loaded.
	 */
	grow(key: string): Attachment<HTMLElement> {
		return (node) => {
			const fresh = this.isNew(key);
			this.#known.add(key);
			if (!fresh || typeof node.animate !== 'function') return;
			if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
				node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
				return;
			}
			const { width, height } = node.getBoundingClientRect();
			const right = Math.max(0, width - TYPING_BUBBLE.width);
			const bottom = Math.max(0, height - TYPING_BUBBLE.height);
			node.animate(
				[
					{ clipPath: `inset(0 ${right}px ${bottom}px 0 round 22px)` },
					{ clipPath: 'inset(0 0 0 0 round 22px)' }
				],
				{ duration: 380, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
			);
			const text = node.firstElementChild;
			if (text instanceof HTMLElement) {
				text.animate([{ opacity: 0 }, { opacity: 1 }], {
					duration: 260,
					delay: 80,
					easing: 'ease-out',
					fill: 'backwards'
				});
			}
		};
	}

	#animate(node: HTMLElement, side: ArrivalSide): Animation {
		if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
			return node.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, easing: 'ease-out' });
		}
		if (side === 'sent') {
			const origin = 'bottom right';
			return node.animate(
				[
					{ opacity: 0, transform: 'translateY(32px) scale(0.6)', transformOrigin: origin },
					{ opacity: 1, transform: 'none', transformOrigin: origin }
				],
				{ duration: 450, easing: SPRING }
			);
		}
		const origin = 'top left';
		return node.animate(
			[
				{ opacity: 0, transform: 'translateY(10px) scale(0.97)', transformOrigin: origin },
				{ opacity: 1, transform: 'none', transformOrigin: origin }
			],
			{ duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
		);
	}
}

/** The key a message keeps from waiting in line to being in the transcript, as core keys it. */
export function messageKey(id: number): string {
	return `m${id}`;
}
