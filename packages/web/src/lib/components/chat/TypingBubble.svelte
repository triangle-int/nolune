<script lang="ts">
	import { cn } from '$lib/utils';

	interface Props {
		/** Whose: nolune's on the left, people's on the right. */
		side?: 'start' | 'end';
		class?: string;
	}

	let { side = 'start', class: className }: Props = $props();
</script>

<!--
	The tail hangs out past the edge, so the bubble lines up with the messages' and replies' bubbles.
	Messages' typing bubble: three dots that rise and brighten in turn, in a bubble with a tail of
	two small circles, popping in from its corner. The iOS app draws the same (ChatMotion.swift).
-->
<div
	class={cn(
		'bubble relative w-fit pb-1.5',
		side === 'end' ? 'end -mr-1.5 pr-1.5' : '-ml-1.5 pl-1.5',
		className
	)}
	aria-hidden="true"
>
	<span
		class={cn(
			'absolute bottom-0 size-[7px] rounded-full bg-bubble',
			side === 'end' ? 'right-0' : 'left-0'
		)}
	></span>
	<span
		class={cn(
			'absolute bottom-[5px] size-[13px] rounded-full bg-bubble',
			side === 'end' ? 'right-[5px]' : 'left-[5px]'
		)}
	></span>
	<div class="relative flex h-11 items-center gap-1 rounded-[22px] bg-bubble px-4">
		{#each [0, 1, 2] as i (i)}
			<span class="dot size-2 rounded-full bg-muted-foreground" style:animation-delay="{i * 0.15}s"
			></span>
		{/each}
	</div>
</div>

<style>
	.bubble {
		transform-origin: bottom left;
		animation: pop 0.35s cubic-bezier(0.34, 1.56, 0.64, 1) both;
	}

	.bubble.end {
		transform-origin: bottom right;
	}

	.dot {
		animation: bounce 1.2s ease-in-out infinite;
	}

	@keyframes pop {
		from {
			opacity: 0;
			transform: scale(0.4);
		}
		to {
			opacity: 1;
			transform: none;
		}
	}

	@keyframes bounce {
		0%,
		60%,
		100% {
			transform: translateY(0);
			opacity: 0.45;
		}
		30% {
			transform: translateY(-4px);
			opacity: 1;
		}
	}

	@keyframes glow {
		0%,
		60%,
		100% {
			opacity: 0.45;
		}
		30% {
			opacity: 1;
		}
	}

	@keyframes fade {
		from {
			opacity: 0;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.bubble {
			animation: fade 0.2s ease-out both;
		}

		.dot {
			animation-name: glow;
		}
	}
</style>
