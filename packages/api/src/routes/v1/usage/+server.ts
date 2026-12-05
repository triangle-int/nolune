import { json } from '@sveltejs/kit';
import { readAccount } from '$lib/server/accounts';
import { hasPlan, usage } from '$lib/server/limits';
import { notSignedIn } from '$lib/server/proxy';
import { getService } from '$lib/server/service';
import type { RequestHandler } from './$types';

/**
 * How much of each limit a gateway's plan has used (`x-nolune-usage` carries the same), and
 * whether the plan's last payment didn't go through, which the account page says too.
 */
export const GET: RequestHandler = async ({ locals }) => {
	if (!locals.user) return notSignedIn();
	const { db, billing } = await getService();
	const account = await readAccount(db, locals.user.id);
	const now = Date.now();
	if (!hasPlan(account)) return json({ email: locals.user.email, usage: null });
	// Each paid period moves `renewsAt` on, so only a period that has ended with no new one paid
	// can be a failed payment: Stripe is asked then, and not on every ask.
	let paymentFailed = false;
	if (billing && account.renewsAt !== null && account.renewsAt <= now) {
		paymentFailed = await billing.billing.paymentFailed(locals.user.id).catch((err) => {
			console.error('[nolune api] Stripe:', err);
			return false;
		});
	}
	return json({ email: locals.user.email, usage: { ...usage(account, now), paymentFailed } });
};
