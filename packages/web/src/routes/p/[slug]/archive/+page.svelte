<script lang="ts">
	import { resolve } from '$app/paths';
	import FolderIcon from '@lucide/svelte/icons/folder';
	import MessageSquareIcon from '@lucide/svelte/icons/message-square';
	import PageHeader from '$lib/components/PageHeader.svelte';
	import TypedText from '$lib/components/TypedText.svelte';
	import { formatAgo } from '$lib/format';
	import { getI18n } from '$lib/i18n';

	let { data } = $props();

	const i18n = getI18n();
	const { m } = i18n;
	const slug = $derived(data.profile.slug);
	/** Chats outside folders: those in one are listed under it, on its page. */
	const loose = $derived(data.conversations.filter((c) => !c.folderId));
	const count = (folder: string) => data.conversations.filter((c) => c.folderId === folder).length;
</script>

<!--
	The profile's folders and its chats from before the one conversation, kept out of the sidebar:
	the home is where people talk now. Settings links here.
-->
<PageHeader>
	<h1 class="truncate text-lg font-medium">{m.archive.title}</h1>
</PageHeader>

<div class="min-h-0 flex-1 overflow-y-auto">
	<div class="mx-auto flex max-w-2xl flex-col gap-8 px-4 pt-2 pb-10 sm:px-6">
		<p class="text-muted-foreground">{m.archive.description}</p>

		{#if data.folders.length}
			<section class="flex flex-col gap-2">
				<h2 class="text-sm font-medium text-muted-foreground">{m.sidebar.folders}</h2>
				<ul class="divide-y rounded-2xl border">
					{#each data.folders as folder (folder.id)}
						<li>
							<a
								href={resolve('/p/[slug]/f/[folder]', { slug, folder: folder.id })}
								class="flex items-center gap-3 px-4 py-3 hover:bg-muted"
							>
								<FolderIcon class="size-4 shrink-0 text-muted-foreground" />
								<span class="min-w-0 flex-1 truncate">{folder.name}</span>
								<span class="shrink-0 text-sm text-muted-foreground"
									>{m.archive.chatCount(count(folder.id))}</span
								>
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}

		<section class="flex flex-col gap-2">
			<h2 class="text-sm font-medium text-muted-foreground">{m.archive.chats}</h2>
			{#if loose.length}
				<ul class="divide-y rounded-2xl border">
					{#each loose as chat (chat.id)}
						<li>
							<a
								href={resolve('/p/[slug]/c/[id]', { slug, id: chat.id })}
								class="flex items-center gap-3 px-4 py-3 hover:bg-muted"
							>
								<MessageSquareIcon class="size-4 shrink-0 text-muted-foreground" />
								<span class="min-w-0 flex-1 truncate"
									><TypedText text={chat.title || m.common.newChat} /></span
								>
								<span class="shrink-0 text-sm text-muted-foreground"
									>{formatAgo(chat.updatedAt, i18n)}</span
								>
							</a>
						</li>
					{/each}
				</ul>
			{:else}
				<p class="text-sm text-muted-foreground">{m.archive.empty}</p>
			{/if}
		</section>
	</div>
</div>
