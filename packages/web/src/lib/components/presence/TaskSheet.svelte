<script lang="ts">
	import { invalidate } from '$app/navigation';
	import { resolve } from '$app/paths';
	import CheckIcon from '@lucide/svelte/icons/check';
	import CircleDotIcon from '@lucide/svelte/icons/circle-dot';
	import type { Task } from '@nolune/core';
	import { Button } from '$lib/components/ui/button';
	import * as Sheet from '$lib/components/ui/sheet';
	import Markdown from '$lib/components/chat/Markdown.svelte';
	import { getI18n } from '$lib/i18n';
	import { ago } from '$lib/presence';

	interface Props {
		slug: string;
		/** The task to show; null closes the sheet. */
		task: Task | null;
		onclose: () => void;
	}

	let { slug, task, onclose }: Props = $props();

	const { m } = getI18n();
	let steer = $state('');
	let sending = $state(false);
	let note = $state<string | null>(null);
	let stopping = $state(false);
	/** It asked people something and waits for the answer, which the box below sends it. */
	const waiting = $derived(!!task && !task.active && !!task.question);

	// Another task opened: start its sheet clean.
	$effect(() => {
		void task?.id;
		steer = '';
		note = null;
	});

	async function sendSteer(event: SubmitEvent) {
		event.preventDefault();
		if (!task || !steer.trim() || sending) return;
		sending = true;
		note = null;
		const res = await fetch(`/api/p/${slug}/tasks/${task.id}/steer`, {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify({ text: steer })
		}).catch(() => null);
		sending = false;
		if (res?.ok) {
			steer = '';
			note = waiting ? m.presence.task.answered : m.presence.task.steered;
			await invalidate('nolune:tasks');
		} else {
			note = res ? await res.text() : m.presence.sendFailed;
		}
	}

	async function stop() {
		if (!task) return;
		stopping = true;
		await fetch(`/api/p/${slug}/tasks/${task.id}/stop`, { method: 'POST' }).catch(() => null);
		stopping = false;
		await invalidate('nolune:tasks');
	}
</script>

<Sheet.Root
	open={!!task}
	onOpenChange={(open) => {
		if (!open) onclose();
	}}
>
	<Sheet.Content side="right" class="w-full gap-0 sm:max-w-md">
		{#if task}
			<Sheet.Header class="gap-1 border-b p-5">
				<Sheet.Description class="text-xs">
					{waiting ? m.presence.task.waiting : m.presence.task.statuses[task.status]} · {m.presence.task.started(
						ago(task.startedAt, m)
					)}{task.parentTitle ? ` · ${m.presence.task.from(task.parentTitle)}` : ''}
				</Sheet.Description>
				<Sheet.Title class="text-xl leading-snug">{task.title}</Sheet.Title>
			</Sheet.Header>

			<div class="flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto p-5">
				{#if waiting && task.question}
					<section class="flex flex-col gap-2">
						<h3 class="text-xs font-medium text-amber-700 uppercase dark:text-amber-400">
							{m.presence.task.asks}
						</h3>
						<div class="rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3">
							<Markdown
								text={task.question}
								media={{ conversationId: task.conversationId }}
								class="text-[15px]"
							/>
						</div>
					</section>
				{/if}

				{#if task.steps.length}
					<ol class="flex flex-col gap-3 text-[15px] leading-snug">
						{#each task.steps as step, i (i)}
							{@const current = task.active && i === task.steps.length - 1}
							<li class="flex gap-2.5">
								{#if current}
									<CircleDotIcon class="mt-0.5 size-4 shrink-0 animate-pulse text-primary" />
								{:else}
									<CheckIcon
										class="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400"
									/>
								{/if}
								<span class={current ? '' : 'text-muted-foreground'}>{step}</span>
							</li>
						{/each}
					</ol>
				{:else}
					<p class="text-muted-foreground">{m.presence.task.noSteps}</p>
				{/if}

				{#if task.status === 'failed' && task.error}
					<p
						class="rounded-xl border border-destructive/30 bg-destructive/5 px-3 py-2 text-destructive"
					>
						{task.error}
					</p>
				{/if}

				{#if task.result}
					<section class="flex flex-col gap-2">
						<h3 class="text-xs font-medium text-muted-foreground uppercase">
							{m.presence.task.result}
						</h3>
						<div class="rounded-2xl bg-muted/60 px-4 py-3">
							<Markdown
								text={task.result}
								media={{ conversationId: task.conversationId }}
								class="text-[15px]"
							/>
						</div>
					</section>
				{/if}
			</div>

			<div class="flex flex-col gap-3 border-t p-5">
				{#if task.active || waiting}
					<form onsubmit={sendSteer} class="flex flex-col gap-1.5">
						<label for="task-steer" class="sr-only">{m.presence.task.steer}</label>
						<input
							id="task-steer"
							bind:value={steer}
							placeholder={waiting
								? m.presence.task.answerPlaceholder
								: m.presence.task.steerPlaceholder}
							disabled={sending}
							class="h-11 rounded-full border bg-background px-4 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring"
						/>
						{#if note}
							<p class="px-2 text-xs text-muted-foreground" aria-live="polite">{note}</p>
						{/if}
					</form>
				{/if}
				<div class="flex gap-2">
					<Button
						variant="secondary"
						class="h-11 flex-1 rounded-full"
						href={resolve('/p/[slug]/c/[id]', { slug, id: task.conversationId })}
						>{m.presence.task.details}</Button
					>
					{#if task.active}
						<Button
							variant="destructive"
							class="h-11 flex-1 rounded-full"
							disabled={stopping || task.status === 'stopping'}
							onclick={stop}>{m.presence.task.stop}</Button
						>
					{/if}
				</div>
			</div>
		{/if}
	</Sheet.Content>
</Sheet.Root>
