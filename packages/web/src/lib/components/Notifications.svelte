<script lang="ts">
	import { untrack } from 'svelte';
	import { goto, invalidate, replaceState } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import type { NotificationItem } from '@nolune/core';
	import { mediaAsText } from '@nolune/core/media-refs';
	import BellIcon from '@lucide/svelte/icons/bell';
	import XIcon from '@lucide/svelte/icons/x';
	import * as Popover from '$lib/components/ui/popover';
	import { getI18n } from '$lib/i18n';
	import AssistantAvatar from './AssistantAvatar.svelte';
	import { cn } from '$lib/utils';
	import { turnOffWebPush, turnOnWebPush, webPushState, type WebPushState } from '$lib/web-push';

	interface Props {
		items: NotificationItem[];
		/** When this user last opened the menu; newer items count as unread. */
		seenAt: number;
	}

	let { items, seenAt }: Props = $props();

	const { m, intl } = getI18n();

	let open = $state(false);
	/** `seenAt` as it was when the menu opened, so new items stay marked while it's open. */
	let newAfter = $state(0);
	let expanded = $state<string | null>(null);
	let busy = $state<string | null>(null);
	let actionError = $state<string | null>(null);

	/** The bell's notifications in this browser (lib/web-push.ts), looked up as the menu opens. */
	let push = $state<WebPushState>('unsupported');
	let pushBusy = $state(false);

	async function togglePush() {
		pushBusy = true;
		actionError = null;
		try {
			push = push === 'on' ? await turnOffWebPush() : await turnOnWebPush();
		} catch {
			actionError = m.notifications.pushFailed;
		}
		pushBusy = false;
	}

	const unseen = $derived(items.filter((n) => n.createdAt > seenAt).length);

	async function post(path: string): Promise<Response> {
		const res = await fetch(`/api/notifications/${path}`, { method: 'POST' });
		if (!res.ok) {
			const body = await res.json().catch(() => null);
			actionError = body?.message ?? m.errors.requestFailed(res.status);
		}
		return res;
	}

	async function markSeen() {
		if (unseen === 0) return;
		await post('seen');
		await invalidate('nolune:notifications');
	}

	function onOpenChange(value: boolean) {
		if (value) {
			newAfter = seenAt;
			expanded = null;
			actionError = null;
			webPushState()
				.then((state) => (push = state))
				.catch(() => (push = 'unsupported'));
		}
		markSeen();
	}

	/**
	 * `?notification=<id>`, where nolune for iOS goes when one is tapped on the lock screen: the
	 * menu opens with it in full, and the address loses the query, so reloading doesn't open it
	 * again.
	 */
	$effect(() => {
		const id = page.url.searchParams.get('notification');
		if (!id) return;
		untrack(() => {
			onOpenChange(true);
			open = true;
			expanded = items.some((item) => item.id === id) ? id : null;
		});
		const url = new URL(page.url);
		url.searchParams.delete('notification');
		// Once the router has started, which it hasn't while the page hydrates.
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- this page, less the query
		const timer = setTimeout(() => replaceState(url, page.state));
		return () => clearTimeout(timer);
	});

	async function dismiss(id: string) {
		busy = id;
		await post(`${id}/dismiss`);
		await invalidate('nolune:notifications');
		busy = null;
	}

	async function clearAll() {
		await post('clear');
		await invalidate('nolune:notifications');
	}

	async function continueInChat(item: NotificationItem) {
		busy = item.id;
		actionError = null;
		const res = await post(`${item.id}/continue`);
		if (res.ok) {
			const target = (await res.json()) as { slug: string; conversationId: string };
			open = false;
			await goto(resolve('/p/[slug]/c/[id]', { slug: target.slug, id: target.conversationId }));
			await Promise.all([invalidate('nolune:conversations'), invalidate('nolune:notifications')]);
		}
		busy = null;
	}

	function ago(ms: number): string {
		const seconds = (Date.now() - ms) / 1000;
		if (seconds < 60) return m.time.justNow;
		if (seconds < 3600) return m.time.minutesAgo(Math.floor(seconds / 60));
		if (seconds < 86_400) return m.time.hoursAgo(Math.floor(seconds / 3600));
		return new Date(ms).toLocaleDateString(intl, { day: 'numeric', month: 'short' });
	}
</script>

<Popover.Root bind:open {onOpenChange}>
	<Popover.Trigger
		class="relative flex size-10 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground aria-expanded:bg-muted aria-expanded:text-foreground"
		aria-label={unseen ? m.notifications.unseen(unseen) : m.notifications.title}
	>
		<BellIcon class="size-5" />
		{#if unseen}
			<span
				class="absolute top-1 right-1 min-w-4 rounded-full bg-red-600 px-1 text-center text-[10px] leading-4 font-semibold text-white"
			>
				{unseen > 9 ? '9+' : unseen}
			</span>
		{/if}
	</Popover.Trigger>
	<Popover.Content
		align="end"
		collisionPadding={8}
		class="flex max-h-[min(75vh,36rem)] w-[calc(100vw-1rem)] flex-col gap-0 overflow-hidden p-0 sm:w-96"
	>
		<div class="flex items-center justify-between px-4 pt-3 pb-2">
			<span class="font-semibold">{m.notifications.title}</span>
			{#if items.length}
				<button onclick={clearAll} class="text-sm text-muted-foreground hover:text-foreground">
					{m.notifications.clearAll}
				</button>
			{/if}
		</div>
		<ul class="min-h-0 flex-1 space-y-1 overflow-y-auto px-1.5 pb-1.5">
			{#each items as item (item.id)}
				{@const isNew = item.createdAt > newAfter}
				<li class={cn('rounded-2xl px-3 py-2.5 text-sm', isNew ? 'bg-muted' : 'hover:bg-muted/60')}>
					<div class="flex items-start gap-2">
						{#if isNew}
							<span
								class="mt-1.5 size-2 shrink-0 rounded-full bg-red-600"
								title={m.notifications.new}
							></span>
						{/if}
						<AssistantAvatar avatar={item.profile.avatar} size={20} class="mt-px" />
						<button
							class="min-w-0 flex-1 text-left"
							onclick={() => (expanded = expanded === item.id ? null : item.id)}
							title={expanded === item.id ? m.notifications.showLess : m.notifications.showAll}
						>
							<span class="flex items-baseline gap-2">
								<span
									class={cn('truncate font-medium', item.level === 'error' && 'text-destructive')}
									>{item.title}</span
								>
								<span class="ml-auto shrink-0 text-xs text-muted-foreground"
									>{ago(item.createdAt)}</span
								>
							</span>
							<span
								class={cn(
									'mt-0.5 block whitespace-pre-wrap text-muted-foreground',
									expanded !== item.id && 'line-clamp-3'
								)}>{mediaAsText(item.body)}</span
							>
						</button>
						<button
							onclick={() => dismiss(item.id)}
							disabled={busy === item.id}
							class="-mt-0.5 -mr-1 flex size-6 shrink-0 items-center justify-center rounded-full text-muted-foreground hover:bg-background hover:text-foreground"
							aria-label={m.notifications.dismiss}
							title={m.notifications.dismiss}
						>
							<XIcon class="size-3.5" />
						</button>
					</div>
					<div class="mt-2 flex items-center gap-3 text-xs">
						{#if item.conversationId}
							<a
								href={resolve('/p/[slug]/c/[id]', {
									slug: item.profile.slug,
									id: item.conversationId
								})}
								onclick={() => (open = false)}
								class="rounded-full border bg-background px-3 py-1 font-medium hover:bg-muted"
								>{m.notifications.openChat}</a
							>
						{:else}
							<button
								onclick={() => continueInChat(item)}
								disabled={busy === item.id}
								class="rounded-full border bg-background px-3 py-1 font-medium hover:bg-muted disabled:opacity-50"
								>{m.notifications.continueInChat}</button
							>
						{/if}
						<span class="truncate text-muted-foreground">{item.profile.name}</span>
					</div>
				</li>
			{:else}
				<li class="px-4 py-8 text-center text-sm text-muted-foreground">
					{m.notifications.empty}
				</li>
			{/each}
		</ul>
		{#if push === 'on' || push === 'off'}
			<div class="flex items-center justify-between gap-3 border-t px-4 py-2 text-sm">
				<span class="text-muted-foreground">{m.notifications.pushOn}</span>
				<button
					onclick={togglePush}
					disabled={pushBusy}
					class={cn(
						'shrink-0 rounded-full border px-3 py-1 text-xs font-medium disabled:opacity-50',
						push === 'on' ? 'bg-background hover:bg-muted' : 'bg-foreground text-background'
					)}
				>
					{push === 'on' ? m.notifications.pushTurnOff : m.notifications.pushTurnOn}
				</button>
			</div>
		{:else if push === 'blocked' || push === 'needs-install'}
			<p class="border-t px-4 py-2 text-xs text-muted-foreground">
				{push === 'blocked' ? m.notifications.pushBlocked : m.notifications.pushNeedsInstall}
			</p>
		{/if}
		{#if actionError}
			<p class="border-t px-4 py-2 text-sm text-destructive">{actionError}</p>
		{/if}
	</Popover.Content>
</Popover.Root>
