<script lang="ts">
	import { fade } from 'svelte/transition';
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import ArrowUpIcon from '@lucide/svelte/icons/arrow-up';
	import type { NotificationItem, Task } from '@nolune/core';
	import AssistantAvatar, { type Mood } from '$lib/components/AssistantAvatar.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Rich from '$lib/components/Rich.svelte';
	import Markdown from '$lib/components/chat/Markdown.svelte';
	import TaskSheet from '$lib/components/presence/TaskSheet.svelte';
	import { Button } from '$lib/components/ui/button';
	import { ChatState } from '$lib/chat.svelte';
	import { greeting } from '$lib/greeting';
	import { getI18n } from '$lib/i18n';
	import { hasMore, headline, lastHuman, lastReply } from '$lib/presence';

	let { data } = $props();

	const { m } = getI18n();
	const slug = $derived(data.profile.slug);

	/** The profile's one conversation, live: what nolune last said, and whether it's working. */
	const chat = new ChatState();
	$effect(() => {
		if (data.mainId) return chat.connect(data.mainId);
	});

	let text = $state('');
	let sending = $state(false);
	let sendError = $state<string | null>(null);
	let expanded = $state(false);
	/** The card's content height: past `CARD_MAX` it folds, with Show more. */
	let cardHeight = $state(0);
	const CARD_MAX = 288;
	const folds = $derived(cardHeight > CARD_MAX);
	let textarea = $state<HTMLTextAreaElement | null>(null);
	let openTaskId = $state<string | null>(null);

	const tasks = $derived(data.tasks as Task[]);
	const running = $derived(tasks.filter((t) => t.active));
	/** Around the avatar: tasks waiting on someone's answer first, then the working ones. */
	const chips = $derived([...tasks.filter((t) => !t.active && t.question), ...running]);
	const openTask = $derived(tasks.find((t) => t.id === openTaskId) ?? null);
	/** Chips sit around the avatar; more than this many fold into "+N more". */
	const CHIPS = 3;

	const firstName = $derived(data.user?.name.split(/\s+/)[0] ?? '');
	const greetingText = $derived(
		greeting(m.newChat.greetings, firstName, new Date().getHours(), data.greetingSeed)
	);

	/** Replies older than this give way to the greeting when the outbox is empty. */
	const FRESH_MS = 12 * 60 * 60 * 1000;

	/**
	 * The one thing nolune says now: that it's thinking, while a message waits for its answer; the
	 * outbox's top item when it waits on someone or is newer than the last reply; else the last
	 * reply, while it's fresh; else a greeting.
	 */
	const said = $derived.by(() => {
		const reply = lastReply(chat.messages);
		const human = lastHuman(chat.messages);
		const top = data.outbox.top as NotificationItem | null;
		const waiting =
			sending ||
			chat.running ||
			chat.queued.length > 0 ||
			(!!human && (!reply || human.createdAt > reply.createdAt));
		if (waiting && !chat.error) return { type: 'thinking' as const };
		if (
			top &&
			(top.kind === 'question' ||
				top.kind === 'failure' ||
				!reply ||
				top.createdAt > reply.createdAt)
		) {
			return { type: 'outbox' as const, item: top };
		}
		if (reply && Date.now() - reply.createdAt < FRESH_MS) {
			return { type: 'reply' as const, reply };
		}
		return { type: 'greeting' as const };
	});

	/** The markdown behind what it says, for its line and its card. */
	const body = $derived(
		said.type === 'outbox'
			? said.item.body || said.item.title
			: said.type === 'reply'
				? said.reply.text
				: ''
	);
	const line = $derived(
		said.type === 'thinking'
			? m.presence.thinking
			: said.type === 'greeting'
				? greetingText
				: said.type === 'outbox' && said.item.kind !== 'update'
					? said.item.title
					: headline(body)
	);
	const card = $derived(
		said.type === 'outbox'
			? said.item.kind === 'update'
				? hasMore(body)
				: !!said.item.body
			: said.type === 'reply' && hasMore(body)
	);

	// Something new to say: its card starts folded.
	$effect(() => {
		void line;
		expanded = false;
	});

	const mood = $derived<Mood>(
		said.type === 'thinking'
			? 'thinking'
			: said.type === 'outbox' && said.item.kind === 'question'
				? 'waiting'
				: said.type === 'outbox' && said.item.kind === 'failure'
					? 'blocked'
					: running.length
						? 'working'
						: 'idle'
	);

	async function send(event?: SubmitEvent) {
		event?.preventDefault();
		const message = text.trim();
		if (!message || !data.mainId || sending) return;
		sending = true;
		sendError = null;
		const res = await fetch(`/api/c/${data.mainId}/messages`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ text: message, uploads: [] })
		}).catch(() => null);
		sending = false;
		if (res?.ok) text = '';
		else sendError = m.presence.sendFailed;
	}

	function onkeydown(event: KeyboardEvent) {
		if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
			event.preventDefault();
			void send();
		}
	}

	/** Someone dealt with the outbox item: the next one comes up, for everyone in the profile. */
	async function handled(item: NotificationItem) {
		await fetch(`/api/notifications/${item.id}/handled`, { method: 'POST' }).catch(() => null);
		await invalidate('nolune:notifications');
	}

	function reply(item: NotificationItem) {
		void handled(item);
		textarea?.focus();
	}

	// Grows the message box with what's typed, up to a few lines.
	$effect(() => {
		void text;
		if (!textarea) return;
		textarea.style.height = 'auto';
		textarea.style.height = `${Math.min(textarea.scrollHeight, 160)}px`;
	});

	/** Where each chip sits around the avatar, as the design lays them out. */
	const SPOTS = ['top-1 -right-10', 'bottom-8 -left-16', 'bottom-2 -right-12'];
</script>

<PageHeader>
	<span class="truncate text-lg font-medium">{data.profile.name}</span>
	{#snippet actions()}
		{#if data.mainId}
			<a
				href={resolve('/p/[slug]/c/[id]', { slug, id: data.mainId })}
				class="rounded-full px-3 py-1.5 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
				>{m.presence.conversation}</a
			>
		{/if}
	{/snippet}
</PageHeader>

{#if !data.mainId}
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
	<div
		class="flex min-h-0 flex-1 flex-col items-center overflow-y-auto px-4 pb-[max(1rem,env(safe-area-inset-bottom))]"
	>
		{#if running.length}
			<p class="pt-1 text-sm text-muted-foreground">
				{m.presence.tasksRunning(running.length)}
			</p>
		{/if}

		<div
			class="flex w-full max-w-2xl flex-1 flex-col items-center justify-center gap-7 py-10 text-center"
		>
			<div class="relative grid size-[200px] shrink-0 place-items-center sm:size-[220px]">
				<div
					class="absolute inset-0 rounded-full border border-primary/20 {running.length
						? 'border-dashed'
						: ''}"
				></div>
				<div class="absolute inset-7 rounded-full border border-primary/30"></div>
				<!-- Named, so it glides here from a new profile's welcome. -->
				<div style:view-transition-name="nolune-assistant">
					<AssistantAvatar avatar={data.profile.avatar} {mood} size={120} class="block" />
				</div>

				{#each chips.slice(0, CHIPS) as task, i (task.id)}
					{@const waiting = !task.active}
					<button
						type="button"
						onclick={() => (openTaskId = task.id)}
						in:fade={{ duration: 150 }}
						class="absolute {SPOTS[
							i
						]} flex max-w-52 items-center gap-1.5 rounded-full border py-1.5 pr-3 pl-2 text-[13px] shadow-sm {waiting
							? 'border-amber-500/40 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950 dark:hover:bg-amber-900'
							: 'bg-background hover:bg-muted'}"
					>
						{#if waiting}
							<span
								class="grid size-3.5 shrink-0 place-items-center rounded-full bg-amber-500 text-[10px] leading-none font-bold text-white"
								aria-hidden="true">?</span
							>
							<span class="sr-only">{m.presence.task.waiting}:</span>
						{:else}
							<span
								class="size-3.5 shrink-0 animate-spin rounded-full border-2 border-muted border-t-primary border-r-primary"
								aria-hidden="true"
							></span>
						{/if}
						<span class="truncate">{task.title}</span>
					</button>
				{/each}
				{#if chips.length > CHIPS}
					<button
						type="button"
						onclick={() => (openTaskId = chips[CHIPS].id)}
						class="absolute -top-2 -left-8 rounded-full border bg-background px-3 py-1.5 text-[13px] text-muted-foreground shadow-sm hover:bg-muted"
					>
						{m.presence.moreTasks(chips.length - CHIPS)}
					</button>
				{/if}
			</div>

			{#key line}
				<div in:fade={{ duration: 200 }} class="flex w-full flex-col items-center gap-4">
					{#if said.type === 'outbox'}
						<p class="text-sm text-muted-foreground">{m.presence.kinds[said.item.kind]}</p>
					{/if}
					<p
						class="text-[24px] leading-snug font-medium text-balance sm:text-[28px] {said.type ===
						'thinking'
							? 'animate-pulse text-muted-foreground'
							: ''}"
						aria-live="polite"
					>
						{line}
					</p>

					{#if card}
						<div
							class="relative w-full overflow-hidden rounded-3xl border bg-card text-left"
							style:max-height={folds && !expanded ? `${CARD_MAX}px` : undefined}
						>
							<div bind:clientHeight={cardHeight} class="px-5 py-4">
								<Markdown
									text={body}
									media={said.type === 'reply' && data.mainId
										? { conversationId: data.mainId, media: said.reply.media }
										: undefined}
									class="text-[15px]"
								/>
							</div>
							{#if folds && !expanded}
								<div
									class="pointer-events-none absolute inset-x-0 bottom-0 h-16 rounded-b-3xl bg-gradient-to-t from-card"
								></div>
							{/if}
						</div>
						{#if folds}
							<Button variant="ghost" size="sm" onclick={() => (expanded = !expanded)}>
								{expanded ? m.presence.showLess : m.presence.showMore}
							</Button>
						{/if}
					{/if}

					{#if said.type === 'outbox'}
						{@const item = said.item}
						<div class="flex flex-wrap justify-center gap-2">
							{#if item.kind === 'question'}
								<Button class="h-11 rounded-full px-5" onclick={() => reply(item)}
									>{m.presence.reply}</Button
								>
							{:else}
								<Button class="h-11 rounded-full px-5" onclick={() => handled(item)}
									>{m.presence.gotIt}</Button
								>
							{/if}
							{#if item.subagentId && tasks.some((t) => t.id === item.subagentId)}
								<Button
									variant="secondary"
									class="h-11 rounded-full px-5"
									onclick={() => (openTaskId = item.subagentId)}>{m.presence.open}</Button
								>
							{/if}
						</div>
					{/if}
				</div>
			{/key}
		</div>

		<form onsubmit={send} class="flex w-full max-w-2xl items-end gap-2">
			<label
				class="flex min-h-14 flex-1 items-center rounded-[28px] border bg-background px-5 py-3 shadow-sm focus-within:ring-2 focus-within:ring-ring"
			>
				<span class="sr-only">{m.presence.placeholder}</span>
				<textarea
					bind:this={textarea}
					bind:value={text}
					{onkeydown}
					rows="1"
					placeholder={chat.running ? m.presence.placeholderRunning : m.presence.placeholder}
					class="max-h-40 flex-1 resize-none bg-transparent text-base outline-none placeholder:text-muted-foreground"
				></textarea>
			</label>
			<Button
				type="submit"
				size="icon"
				class="size-14 shrink-0 rounded-full"
				disabled={!text.trim() || sending}
				aria-label={m.presence.send}
			>
				<ArrowUpIcon class="size-5" />
			</Button>
		</form>
		{#if sendError}
			<p class="mt-2 text-sm text-destructive" aria-live="polite">{sendError}</p>
		{/if}
	</div>

	<TaskSheet {slug} task={openTask} onclose={() => (openTaskId = null)} />
{/if}
