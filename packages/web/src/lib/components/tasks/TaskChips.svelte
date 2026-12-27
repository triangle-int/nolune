<script lang="ts">
	import type { Task } from '@nolune/core';
	import { getI18n } from '$lib/i18n';
	import TaskSheet from './TaskSheet.svelte';

	interface Props {
		slug: string;
		tasks: Task[];
	}

	let { slug, tasks }: Props = $props();

	const { m } = getI18n();
	let openId = $state<string | null>(null);
	const openTask = $derived(tasks.find((t) => t.id === openId) ?? null);

	/** Tasks waiting on someone's answer first, then the working ones. */
	const chips = $derived([
		...tasks.filter((t) => !t.active && t.question),
		...tasks.filter((t) => t.active)
	]);
	const CHIPS = 3;
</script>

<!-- What nolune works on in the profile, in any chat. A chip opens the task's sheet. -->
{#if chips.length}
	<div class="flex flex-wrap justify-center gap-1.5">
		{#each chips.slice(0, CHIPS) as task (task.id)}
			{@const waiting = !task.active}
			<button
				type="button"
				onclick={() => (openId = task.id)}
				class="flex max-w-56 min-w-0 items-center gap-1.5 rounded-full border py-1 pr-2.5 pl-1.5 text-xs hover:bg-muted {waiting
					? 'border-amber-500/40 bg-amber-50 dark:bg-amber-950'
					: ''}"
			>
				{#if waiting}
					<span
						class="grid size-3.5 shrink-0 place-items-center rounded-full bg-amber-500 text-[10px] leading-none font-bold text-white"
						aria-hidden="true">?</span
					>
					<span class="sr-only">{m.tasks.waiting}:</span>
				{:else}
					<span
						class="size-3 shrink-0 animate-spin rounded-full border-2 border-muted border-t-primary border-r-primary"
						aria-hidden="true"
					></span>
				{/if}
				<span class="truncate">{task.title}</span>
			</button>
		{/each}
		{#if chips.length > CHIPS}
			<button
				type="button"
				onclick={() => (openId = chips[CHIPS].id)}
				class="shrink-0 rounded-full border px-2.5 py-1 text-xs text-muted-foreground hover:bg-muted"
			>
				{m.tasks.more(chips.length - CHIPS)}
			</button>
		{/if}
	</div>
{/if}

<TaskSheet {slug} task={openTask} onclose={() => (openId = null)} />
