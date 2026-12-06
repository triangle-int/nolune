import { describe, expect, it } from 'vitest';
import { appendRow, createConversation } from './conversations.ts';
import { runSubagent, setSubagentStatus } from './subagents.ts';
import {
	FINISHED_TASKS_FOR_MS,
	getTask,
	listTasks,
	onTasksChanged,
	tasksChanged
} from './tasks.ts';
import { makeFamily, makePreset } from './test/fixtures.ts';

function chat(title = 'Trip planning', who = 'Anna') {
	const { user, profile } = makeFamily(who);
	const conv = createConversation({
		profile,
		presetId: makePreset(`Sonnet ${who}`).id,
		userId: user.id,
		title
	});
	return { conv, profile };
}

function step(conversationId: string, summary: string, text = '') {
	appendRow({
		conversationId,
		role: 'assistant',
		kind: 'assistant',
		blocks: [
			...(text ? [{ type: 'text' as const, text }] : []),
			{
				type: 'tool_call',
				id: `call-${summary}`,
				name: 'run_command',
				input: { summary, icon: 'globe', command: 'true' }
			}
		]
	});
}

function reply(conversationId: string, text: string) {
	appendRow({
		conversationId,
		role: 'assistant',
		kind: 'assistant',
		blocks: [{ type: 'text', text }]
	});
}

describe('tasks', () => {
	it('lists a profile’s subagents with their title, steps and parent chat', () => {
		const { conv, profile } = chat();
		const { subagent } = runSubagent({
			parentId: conv.id,
			prompt: 'Compare electricity plans\nUse the bills in Documents.'
		});
		step(subagent.conversationId, 'Finding the last three bills');
		step(subagent.conversationId, 'Checking supplier prices');

		const [task] = listTasks(profile.id);
		expect(task).toMatchObject({
			id: subagent.id,
			name: 'agent-1',
			title: 'Compare electricity plans',
			status: 'pending',
			active: true,
			parentId: conv.id,
			parentTitle: 'Trip planning',
			steps: ['Finding the last three bills', 'Checking supplier prices'],
			result: null
		});
	});

	it('gives a finished task its last message as the result, after the working ones', () => {
		const { conv, profile } = chat();
		const done = runSubagent({ parentId: conv.id, prompt: 'Sort the photos' }).subagent;
		const working = runSubagent({ parentId: conv.id, prompt: 'Plan the picnic' }).subagent;
		reply(done.conversationId, 'Moved 214 photos into Weekend plans.');
		setSubagentStatus(done.id, 'done');

		const tasks = listTasks(profile.id);
		expect(tasks.map((t) => t.id)).toEqual([working.id, done.id]);
		expect(tasks[1]).toMatchObject({
			active: false,
			status: 'done',
			result: 'Moved 214 photos into Weekend plans.'
		});
	});

	it('leaves out tasks that ended more than a day ago, and other profiles’ tasks', () => {
		const { conv, profile } = chat();
		const other = chat('Elsewhere', 'Mark');
		const old = runSubagent({ parentId: conv.id, prompt: 'Old job' }).subagent;
		setSubagentStatus(old.id, 'done');
		runSubagent({ parentId: other.conv.id, prompt: 'Not ours' });

		const later = new Date(Date.now() + FINISHED_TASKS_FOR_MS + 60_000);
		expect(listTasks(profile.id, later)).toEqual([]);
		expect(getTask(profile.id, old.id)).toBeDefined();
		expect(listTasks(profile.id).map((t) => t.title)).toEqual(['Old job']);
	});

	it('finds a task only in its own profile', () => {
		const { conv, profile } = chat();
		const other = chat('Elsewhere', 'Mark');
		const { subagent } = runSubagent({ parentId: conv.id, prompt: 'Find flights' });
		expect(getTask(profile.id, subagent.id)?.title).toBe('Find flights');
		expect(getTask(other.profile.id, subagent.id)).toBeUndefined();
	});

	it('tells listeners which profile changed', () => {
		const { conv, profile } = chat();
		const seen: string[] = [];
		const stop = onTasksChanged((id) => seen.push(id));
		tasksChanged(conv.id);
		stop();
		tasksChanged(conv.id);
		expect(seen).toEqual([profile.id]);
	});
});
