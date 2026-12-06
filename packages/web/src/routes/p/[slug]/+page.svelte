<script lang="ts">
	import { invalidate } from '$app/navigation';
	import type { NotificationItem, Task } from '@nolune/core';
	import type { Mood } from '$lib/components/AssistantAvatar.svelte';
	import Chat from '$lib/components/Chat.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Rich from '$lib/components/Rich.svelte';
	import HomeHeader from '$lib/components/presence/HomeHeader.svelte';
	import OutboxCard from '$lib/components/presence/OutboxCard.svelte';
	import TaskSheet from '$lib/components/presence/TaskSheet.svelte';
	import { getI18n } from '$lib/i18n';

	let { data } = $props();

	const { m } = getI18n();
	const slug = $derived(data.profile.slug);
	const tasks = $derived(data.tasks as Task[]);
	const top = $derived(data.outbox.top as NotificationItem | null);
	let openTaskId = $state<string | null>(null);
	const openTask = $derived(tasks.find((t) => t.id === openTaskId) ?? null);

	function mood(replying: boolean): Mood {
		if (replying) return 'thinking';
		if (top?.kind === 'question') return 'waiting';
		if (top?.kind === 'failure') return 'blocked';
		return tasks.some((t) => t.active) ? 'working' : 'idle';
	}

	/** Someone dealt with the outbox item: the next one comes up, for everyone in the profile. */
	async function handled(item: NotificationItem) {
		await fetch(`/api/notifications/${item.id}/handled`, { method: 'POST' }).catch(() => null);
		await invalidate('nolune:notifications');
	}
</script>

{#if !data.main}
	<PageHeader>
		<span class="truncate text-lg font-medium">{data.profile.name}</span>
	</PageHeader>
	<div class="flex flex-1 items-center justify-center p-6">
		<p class="max-w-md text-center text-muted-foreground">
			<Rich text={m.newChat.noModels}>
				{#snippet command()}<code class="rounded bg-muted px-1"
						>nolune preset add &lt;model&gt;</code
					>{/snippet}
			</Rich>
		</p>
	</div>
{:else}
	{#key data.main.conversation.id}
		<Chat
			conversation={data.main.conversation}
			efforts={data.main.efforts}
			presets={data.main.presets}
			defaultPresetId={data.main.defaultPresetId}
			me={data.user?.id ?? ''}
			pictures={data.pictures}
			folders={data.folders}
			folderId={null}
			avatar={data.profile.avatar}
		>
			{#snippet header(menu, replying)}
				<HomeHeader
					name={data.profile.name}
					avatar={data.profile.avatar}
					mood={mood(replying)}
					{menu}
					{tasks}
					onopen={(task) => (openTaskId = task.id)}
				/>
			{/snippet}
			{#snippet dock(focus)}
				{#if top}
					<OutboxCard
						item={top}
						canOpen={!!top.subagentId && tasks.some((t) => t.id === top.subagentId)}
						onhandled={() => handled(top)}
						onreply={() => {
							void handled(top);
							focus();
						}}
						onopen={() => (openTaskId = top.subagentId)}
					/>
				{/if}
			{/snippet}
		</Chat>
	{/key}

	<TaskSheet {slug} task={openTask} onclose={() => (openTaskId = null)} />
{/if}
