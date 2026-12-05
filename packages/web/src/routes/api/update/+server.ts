import { json } from '@sveltejs/kit';
import { NOLUNE_VERSION, availableUpdate, checkForUpdate, updateChecksOn } from '@nolune/core';
import { requireAdmin } from '$lib/server/access';
import type { RequestHandler } from './$types';

/**
 * Check for updates, from the menu under an admin's name: asks GitHub now instead of waiting for
 * the day's check (packages/core/src/updates.ts). `result` is `newest`, `update` (the layout's
 * `update` has it once the page reloads `nolune:update`), `off` when update checks are turned
 * off, or `failed` when GitHub couldn't be asked, which leaves what was heard before.
 */
export const POST: RequestHandler = async ({ locals }) => {
	requireAdmin(locals);
	const current = NOLUNE_VERSION;
	if (!updateChecksOn()) return json({ result: 'off', current });
	try {
		await checkForUpdate();
	} catch (err) {
		console.error('[nolune] could not check for a new release:', err);
		return json({ result: 'failed', current });
	}
	return json({ result: availableUpdate() ? 'update' : 'newest', current });
};
