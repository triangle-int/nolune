<script lang="ts" module>
	/**
	 * What `/api/update` answered, or `checking` while it's asked. `current` is the version running,
	 * unknown when the gateway didn't answer.
	 */
	export interface UpdateCheck {
		result: 'checking' | 'newest' | 'off' | 'failed';
		current?: string;
	}
</script>

<script lang="ts">
	import LoaderCircleIcon from '@lucide/svelte/icons/loader-circle';
	import CopyField from '$lib/components/admin/CopyField.svelte';
	import * as Dialog from '$lib/components/ui/dialog';
	import { getI18n } from '$lib/i18n';

	interface Props {
		open: boolean;
		check: UpdateCheck;
	}

	let { open = $bindable(), check }: Props = $props();

	const { m } = getI18n();
</script>

<Dialog.Root bind:open>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title>{m.update.check}</Dialog.Title>
			{#if check.current && check.result !== 'newest'}
				<Dialog.Description>{m.update.running(check.current)}</Dialog.Description>
			{/if}
		</Dialog.Header>

		<div class="space-y-3 text-sm" aria-live="polite">
			{#if check.result === 'checking'}
				<p class="flex items-center gap-2 text-muted-foreground">
					<LoaderCircleIcon class="size-4 animate-spin" />
					{m.update.checking}
				</p>
			{:else if check.result === 'newest'}
				<p>{m.update.newest(check.current ?? '')}</p>
			{:else if check.result === 'failed'}
				<p>{m.update.failed}</p>
			{:else}
				<p>{m.update.off}</p>
				<CopyField text="nolune config set update-check on" label={m.update.copy} />
			{/if}
		</div>
	</Dialog.Content>
</Dialog.Root>
