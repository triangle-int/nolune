<script lang="ts">
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import MenuIcon from '@lucide/svelte/icons/menu';
	import type { Avatar } from '@nolune/core/avatars';
	import type { Task } from '@nolune/core';
	import AssistantAvatar, { type Mood } from '$lib/components/AssistantAvatar.svelte';
	import Notifications from '$lib/components/Notifications.svelte';
	import * as Sidebar from '$lib/components/ui/sidebar';
	import { getI18n } from '$lib/i18n';

	interface Props {
		name: string;
		avatar: Avatar;
		mood: Mood;
		/** The chat's menu (compact, reload tools). */
		menu: Snippet;
		tasks: Task[];
		onopen: (task: Task) => void;
	}

	let { name, avatar, mood, menu, tasks, onopen }: Props = $props();

	const { m } = getI18n();
	const sidebar = Sidebar.useSidebar();
	const notifications = $derived(page.data.notifications);

	/** Under the name: tasks waiting on someone's answer first, then the working ones. */
	const chips = $derived([
		...tasks.filter((t) => !t.active && t.question),
		...tasks.filter((t) => t.active)
	]);
	const CHIPS = 3;
</script>

<!--
	The profile's assistant, small, with its name, over the top of its one conversation: the
	messages scroll under it, blurred. Its working tasks sit under the name.
-->
<div class="relative pb-3">
	<div
		class="pointer-events-none absolute inset-0 bg-background/75 [mask-image:linear-gradient(to_bottom,black_60%,transparent)] backdrop-blur-xl"
	></div>

	<div class="relative grid grid-cols-[1fr_auto_1fr] items-start gap-2 px-2 pt-2 sm:px-3">
		<div class="flex">
			<button
				onclick={sidebar.toggle}
				class="flex size-10 shrink-0 items-center justify-center rounded-full border bg-background/80 shadow-xs backdrop-blur md:hidden"
				aria-label={m.header.openMenu}
			>
				<MenuIcon class="size-5" />
			</button>
		</div>

		<div class="flex min-w-0 flex-col items-center">
			<div style:view-transition-name="nolune-assistant">
				<AssistantAvatar {avatar} {mood} size={52} class="block" />
			</div>
			<h1
				class="-mt-1.5 max-w-48 truncate rounded-full border bg-background/85 px-3.5 py-1 text-[15px] font-semibold shadow-sm backdrop-blur"
			>
				{name}
			</h1>
		</div>

		<div class="flex items-center justify-end gap-1.5">
			{@render menu()}
			{#if notifications}
				<Notifications items={notifications.items} seenAt={notifications.seenAt} />
			{/if}
		</div>
	</div>

	{#if chips.length}
		<div class="relative mt-2 flex justify-center gap-1.5 px-4">
			{#each chips.slice(0, CHIPS) as task (task.id)}
				{@const waiting = !task.active}
				<button
					type="button"
					onclick={() => onopen(task)}
					class="flex max-w-44 min-w-0 items-center gap-1.5 rounded-full border py-1 pr-2.5 pl-1.5 text-xs shadow-xs backdrop-blur {waiting
						? 'border-amber-500/40 bg-amber-50/90 dark:bg-amber-950/90'
						: 'bg-background/85'}"
				>
					{#if waiting}
						<span
							class="grid size-3.5 shrink-0 place-items-center rounded-full bg-amber-500 text-[10px] leading-none font-bold text-white"
							aria-hidden="true">?</span
						>
						<span class="sr-only">{m.presence.task.waiting}:</span>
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
					onclick={() => onopen(chips[CHIPS])}
					class="shrink-0 rounded-full border bg-background/85 px-2.5 py-1 text-xs text-muted-foreground shadow-xs backdrop-blur"
				>
					{m.presence.moreTasks(chips.length - CHIPS)}
				</button>
			{/if}
		</div>
	{/if}
</div>
