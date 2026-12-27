<script lang="ts">
	import { fade } from 'svelte/transition';
	import AssistantAvatar from '$lib/components/AssistantAvatar.svelte';
	import LucideIcon from '$lib/components/LucideIcon.svelte';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import Rich from '$lib/components/Rich.svelte';
	import TaskChips from '$lib/components/tasks/TaskChips.svelte';
	import NewChatForm from '$lib/components/chat/NewChatForm.svelte';
	import { greeting } from '$lib/greeting';
	import { getI18n } from '$lib/i18n';

	let { data } = $props();

	const { m } = getI18n();
	/** The profile's saved chips, until new ones made from its memory arrive. */
	let suggestions = $derived(data.suggestions);
	const slug = $derived(data.profile.slug);
	const stale = $derived(data.suggestionsStale);

	$effect(() => {
		if (!stale) return;
		const controller = new AbortController();
		fetch(`/api/p/${slug}/suggestions`, { signal: controller.signal })
			.then((res) => (res.ok ? (res.json() as Promise<typeof data.suggestions>) : null))
			.then((fresh) => {
				if (fresh?.length) suggestions = fresh;
			})
			.catch(() => {
				// Left the page, or offline: the saved ones stay.
			});
		return () => controller.abort();
	});

	const firstName = $derived(data.user?.name.split(/\s+/)[0] ?? '');
	// By the browser's clock: the server's renders the page, and hydrating fixes the text if the
	// two are in different time zones.
	const greetingText = $derived(
		greeting(m.newChat.greetings, firstName, new Date().getHours(), data.greetingSeed)
	);
</script>

<PageHeader>
	<span class="truncate text-lg font-medium">{data.profile.name}</span>
</PageHeader>

{#if data.presets.length === 0}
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
	<NewChatForm
		slug={data.profile.slug}
		presets={data.presets}
		defaultPresetId={data.defaultPresetId}
		efforts={data.efforts}
		folders={data.folders}
		folderId={data.folderId}
		avatar={data.profile.avatar}
		commandFallback={data.commandMode}
		autofocus
		class="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-4"
	>
		{#snippet header()}
			<!-- Phones: greeting in the middle, composer at the bottom. Desktop: both centered. -->
			<div class="flex-1"></div>
			<!-- Named, so it glides here from a new profile's welcome. -->
			<div class="mx-auto mb-5" style:view-transition-name="nolune-assistant">
				<AssistantAvatar avatar={data.profile.avatar} mood="idle" size={64} class="block" />
			</div>
			<h1 class="text-center text-[28px] leading-tight font-normal tracking-tight">
				{greetingText}
			</h1>
			<div class="mt-4 mb-4"><TaskChips slug={data.profile.slug} tasks={data.tasks} /></div>
			<div class="flex-1 sm:hidden"></div>
		{/snippet}

		{#snippet above(suggest)}
			<div class="-mx-3 mb-3 no-scrollbar flex gap-2 overflow-x-auto px-3 sm:hidden">
				{#each suggestions as s (s.label)}
					<button
						type="button"
						onclick={() => suggest(s.text)}
						in:fade={{ duration: 150 }}
						class="flex shrink-0 items-center gap-2 rounded-full border px-3.5 py-2 text-sm hover:bg-muted"
					>
						<LucideIcon node={s.icon} class="size-4 text-muted-foreground" />
						{s.label}
					</button>
				{/each}
			</div>
		{/snippet}

		{#snippet below(suggest)}
			<div class="mt-4 hidden flex-wrap justify-center gap-2 sm:flex">
				{#each suggestions as s (s.label)}
					<button
						type="button"
						onclick={() => suggest(s.text)}
						in:fade={{ duration: 150 }}
						class="flex items-center gap-2 rounded-full border px-3.5 py-2 text-sm text-muted-foreground hover:bg-muted hover:text-foreground"
					>
						<LucideIcon node={s.icon} class="size-4" />
						{s.label}
					</button>
				{/each}
			</div>
		{/snippet}

		{#snippet footer()}
			<div class="hidden flex-[1.3] sm:block"></div>
		{/snippet}
	</NewChatForm>
{/if}
