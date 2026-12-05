import { describe, expect, it } from 'vitest';
import { accountProblem } from './claude-plan.ts';

describe('which Claude Code sign-ins count as a Claude plan', () => {
	it.each(['Claude Pro', 'Claude Max', 'Claude Team', 'Claude Enterprise'])('%s', (plan) => {
		expect(accountProblem({ email: 'anna@example.com', subscriptionType: plan })).toBeNull();
	});

	// Claude Code names the plan as claude.ai shows it, when the account says.
	it.each(['Claude Max 20x', 'Claude Max 5x', 'Claude Team Premium'])('%s', (plan) => {
		expect(accountProblem({ email: 'anna@example.com', subscriptionType: plan })).toBeNull();
	});

	it('a token from `claude setup-token`', () => {
		expect(accountProblem({ tokenSource: 'CLAUDE_CODE_OAUTH_TOKEN' })).toBeNull();
	});

	it('not the Claude API, nor no sign-in at all', () => {
		expect(accountProblem({ subscriptionType: 'Claude API' })).toMatch(
			/isn't signed in to a Claude plan/
		);
		expect(accountProblem({})).toMatch(/isn't signed in to a Claude plan/);
	});

	it('not an API key, nor another provider', () => {
		expect(
			accountProblem({ subscriptionType: 'Claude Max', apiKeySource: 'ANTHROPIC_API_KEY' })
		).toMatch(/API key/);
		expect(accountProblem({ apiProvider: 'bedrock' })).toMatch(/bedrock/);
	});
});
