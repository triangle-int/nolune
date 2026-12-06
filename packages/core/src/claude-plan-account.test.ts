import { describe, expect, it } from 'vitest';
import { accountProblem, describeAccount } from './claude-plan.ts';

describe('which Claude Code sign-ins count as a Claude plan', () => {
	it.each(['Claude Pro', 'Claude Max', 'Claude Team', 'Claude Enterprise'])('%s', (plan) => {
		expect(accountProblem({ email: 'anna@example.com', subscriptionType: plan })).toBeNull();
	});

	// Claude Code names the plan as claude.ai shows it, when the account says.
	it.each(['Claude Max 20x', 'Claude Max 5x', 'Claude Ultra', 'Claude Team Premium'])(
		'%s',
		(plan) => {
			expect(accountProblem({ email: 'anna@example.com', subscriptionType: plan })).toBeNull();
		}
	);

	// What Claude Code says for a claude.ai plan it doesn't know by name, like Ultra on a
	// version from before Ultra. It's still signed in to the plan.
	it('a claude.ai plan Claude Code has no name for', () => {
		const account = { email: 'anna@example.com', subscriptionType: 'Claude API' };
		expect(accountProblem(account)).toBeNull();
		expect(describeAccount(account)).toBe('signed in as anna@example.com');
	});

	it('a token from `claude setup-token`', () => {
		expect(accountProblem({ tokenSource: 'CLAUDE_CODE_OAUTH_TOKEN' })).toBeNull();
	});

	it('not no sign-in at all', () => {
		expect(accountProblem({})).toMatch(/isn't signed in to a Claude plan/);
	});

	it('not an API key, nor another provider', () => {
		expect(
			accountProblem({ subscriptionType: 'Claude Max', apiKeySource: 'ANTHROPIC_API_KEY' })
		).toMatch(/API key/);
		expect(accountProblem({ apiProvider: 'bedrock' })).toMatch(/bedrock/);
	});
});
