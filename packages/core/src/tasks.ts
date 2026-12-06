import { EventEmitter } from 'node:events';
import { and, desc, eq, gte, inArray, or } from 'drizzle-orm';
import { committedRows, getConversation, rowCalls } from './conversations.ts';
import { getDb } from './db/index.ts';
import { conversation, subagent } from './db/schema.ts';
import { isActive, lastSubagentMessage, type Subagent } from './subagents.ts';

/*
 * Tasks: the profile's subagents as people see them, whichever chat started them. Each has a title
 * (its task's first line), the steps it took (its commands' summaries, in the words the agent gave
 * them) and, once it ends, its result. The web UI and the iOS app list them live, and people can
 * stop one. This is the read side; subagents.ts and subagent-host.ts run them.
 */

export type TaskStatus = Subagent['status'];

export interface Task {
	id: string;
	/** What the agent that started it calls it, like agent-1. */
	name: string;
	/** Its task's first line. */
	title: string;
	status: TaskStatus;
	/** Still working, or about to. */
	active: boolean;
	startedAt: number;
	updatedAt: number;
	/** Its own hidden chat. */
	conversationId: string;
	/** The chat whose agent started it, and that chat's title. */
	parentId: string;
	parentTitle: string;
	/** What it did so far, oldest first: the summaries of its commands and other tools' names. */
	steps: string[];
	/** Done: its last message. Failed or stopped: what its last message was, if it wrote one. */
	result: string | null;
	/** Failed: what went wrong. Stopped: who stopped it. */
	error: string | null;
	/** What it asked people (`nolune agent ask`) and waits to hear back on. */
	question: string | null;
}

/** Finished tasks stay in the list this long, so people see what came of them. */
export const FINISHED_TASKS_FOR_MS = 24 * 60 * 60 * 1000;

/** The most steps a task shows; older ones drop off the front. */
export const MAX_TASK_STEPS = 20;

const ACTIVE: TaskStatus[] = ['pending', 'running', 'stopping'];

const holder = globalThis as unknown as { __noluneTasks?: EventEmitter };
const emitter = (holder.__noluneTasks ??= new EventEmitter().setMaxListeners(0));

/** Called with the profile id whenever one of its tasks starts, takes a step or ends. */
export function onTasksChanged(listener: (profileId: string) => void): () => void {
	emitter.on('changed', listener);
	return () => emitter.off('changed', listener);
}

/** Tells listeners that a subagent of this conversation (its parent or its own) changed. */
export function tasksChanged(conversationId: string): void {
	const profileId = getConversation(conversationId)?.profileId;
	if (profileId) emitter.emit('changed', profileId);
}

/** A task's title, as the task list shows it. */
export function taskTitle(s: Subagent): string {
	return titleOf(s, getConversation(s.conversationId)?.title);
}

/** The words a task title gives: its conversation's title without the `agent-1: ` in front. */
function titleOf(s: Subagent, convTitle: string | undefined): string {
	const prefix = `${s.name}: `;
	if (!convTitle) return s.name;
	return convTitle.startsWith(prefix) ? convTitle.slice(prefix.length) : convTitle;
}

/** What it did, from its committed replies: each tool call's summary, or the tool's name. */
export function taskSteps(conversationId: string): string[] {
	const steps: string[] = [];
	for (const row of committedRows(conversationId)) {
		if (row.kind !== 'assistant') continue;
		for (const call of rowCalls(row)) {
			const input = call.input as { summary?: unknown } | null;
			const summary =
				input && typeof input.summary === 'string' && input.summary.trim()
					? input.summary.trim()
					: call.name;
			steps.push(summary);
		}
	}
	return steps.slice(-MAX_TASK_STEPS);
}

function toTask(s: Subagent): Task {
	const own = getConversation(s.conversationId);
	const parent = getConversation(s.parentId);
	const active = isActive(s);
	return {
		id: s.id,
		name: s.name,
		title: titleOf(s, own?.title),
		status: s.status,
		active,
		startedAt: s.createdAt.getTime(),
		updatedAt: s.updatedAt.getTime(),
		conversationId: s.conversationId,
		parentId: s.parentId,
		parentTitle: parent?.title ?? '',
		steps: taskSteps(s.conversationId),
		// Waiting for an answer: its last message is about the question, not a result.
		result: active || s.question ? null : lastSubagentMessage(s) || null,
		error: s.error,
		question: active ? null : s.question
	};
}

/**
 * The profile's tasks: the ones working, then the ones that ended within `FINISHED_TASKS_FOR_MS`,
 * each group newest first.
 */
export function listTasks(profileId: string, now: Date = new Date()): Task[] {
	const since = new Date(now.getTime() - FINISHED_TASKS_FOR_MS);
	const rows = getDb()
		.select({ subagent })
		.from(subagent)
		.innerJoin(conversation, eq(conversation.id, subagent.parentId))
		.where(
			and(
				eq(conversation.profileId, profileId),
				or(inArray(subagent.status, ACTIVE), gte(subagent.updatedAt, since))
			)
		)
		.orderBy(desc(subagent.createdAt))
		.all()
		.map((r) => r.subagent);
	const tasks = rows.map(toTask);
	return [...tasks.filter((t) => t.active), ...tasks.filter((t) => !t.active)];
}

/** One of the profile's tasks, or undefined when it has none with that id. */
export function getTask(profileId: string, id: string): Task | undefined {
	const row = getDb().select().from(subagent).where(eq(subagent.id, id)).get();
	if (!row || getConversation(row.parentId)?.profileId !== profileId) return undefined;
	return toTask(row);
}
