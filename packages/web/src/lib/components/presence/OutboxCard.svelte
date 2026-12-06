<script lang="ts">
	import XIcon from '@lucide/svelte/icons/x';
	import type { NotificationItem } from '@nolune/core';
	import Markdown from '$lib/components/chat/Markdown.svelte';
	import { Button } from '$lib/components/ui/button';
	import { getI18n } from '$lib/i18n';

	interface Props {
		item: NotificationItem;
		/** The task it came from, while it's in the list: Open shows its sheet. */
		canOpen: boolean;
		onhandled: () => void;
		onreply: () => void;
		onopen: () => void;
	}

	let { item, canOpen, onhandled, onreply, onopen }: Props = $props();

	const { m } = getI18n();
	let expanded = $state(false);
	$effect(() => {
		void item.id;
		expanded = false;
	});

	const dot = $derived(
		item.kind === 'question'
			? 'bg-amber-500'
			: item.kind === 'failure'
				? 'bg-destructive'
				: item.kind === 'result'
					? 'bg-emerald-500'
					: 'bg-primary'
	);
</script>

<!-- The outbox's top item, over the composer, until someone deals with it. -->
<div class="mb-2 rounded-2xl border bg-background/95 px-4 py-3 shadow-sm backdrop-blur">
	<div class="flex items-start gap-3">
		<span class="mt-1.5 size-2 shrink-0 rounded-full {dot}" aria-hidden="true"></span>
		<div class="min-w-0 flex-1">
			<p class="text-xs text-muted-foreground">{m.presence.kinds[item.kind]}</p>
			<p class="leading-snug font-medium break-words">{item.title}</p>
			{#if item.body}
				{#if expanded}
					<div class="mt-2 max-h-60 overflow-y-auto">
						<Markdown text={item.body} class="text-[15px]" />
					</div>
				{/if}
				<button
					type="button"
					class="mt-1 text-sm text-muted-foreground underline-offset-2 hover:underline"
					onclick={() => (expanded = !expanded)}
					>{expanded ? m.presence.showLess : m.presence.showMore}</button
				>
			{/if}
		</div>
		<button
			type="button"
			onclick={onhandled}
			class="-mt-1 -mr-2 flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
			aria-label={m.presence.gotIt}
		>
			<XIcon class="size-4" />
		</button>
	</div>
	{#if item.kind === 'question' || canOpen}
		<div class="mt-2 flex justify-end gap-2">
			{#if canOpen}
				<Button variant="secondary" size="sm" class="rounded-full" onclick={onopen}
					>{m.presence.open}</Button
				>
			{/if}
			{#if item.kind === 'question'}
				<Button size="sm" class="rounded-full" onclick={onreply}>{m.presence.reply}</Button>
			{/if}
		</div>
	{/if}
</div>
