import { randomUUID } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { and, desc, eq, isNull, lt } from 'drizzle-orm';
import type { Avatar } from './avatars.ts';
import { appendRow, createConversation, getConversation, setHidden } from './conversations.ts';
import { getDb } from './db/index.ts';
import {
	conversation,
	notification,
	notificationDismissal,
	notificationSeen,
	profile,
	profileMember
} from './db/schema.ts';
import { getDefaultPreset, getPreset } from './presets.ts';
import { pushNotification } from './push.ts';
import { formatLocalTime, getTrigger } from './triggers.ts';

export type Notification = typeof notification.$inferSelect;

export interface NotificationItem {
	id: string;
	title: string;
	body: string;
	level: Notification['level'];
	kind: Notification['kind'];
	/** The task it came from, if one did (see tasks.ts). */
	subagentId: string | null;
	createdAt: number;
	profile: { slug: string; name: string; avatar: Avatar };
	/** Set once someone continued it: the conversation to open. */
	conversationId: string | null;
}

const holder = globalThis as unknown as { __noluneNotifications?: EventEmitter };
const emitter = (holder.__noluneNotifications ??= new EventEmitter().setMaxListeners(0));

/** Called with the profile id whenever that profile's notifications change. */
export function onNotificationsChanged(listener: (profileId: string) => void): () => void {
	emitter.on('changed', listener);
	return () => emitter.off('changed', listener);
}

function changed(profileId: string): void {
	emitter.emit('changed', profileId);
}

export function createNotification(input: {
	profileId: string;
	title: string;
	body: string;
	level?: Notification['level'];
	kind?: Notification['kind'];
	triggerId?: string | null;
	conversationId?: string | null;
	subagentId?: string | null;
}): Notification {
	const row = getDb()
		.insert(notification)
		.values({
			id: randomUUID(),
			profileId: input.profileId,
			triggerId: input.triggerId ?? null,
			conversationId: input.conversationId ?? null,
			subagentId: input.subagentId ?? null,
			kind: input.kind ?? 'update',
			title: input.title,
			body: input.body,
			level: input.level ?? 'info',
			createdAt: new Date()
		})
		.returning()
		.get();
	changed(input.profileId);
	// And to the members' iPhones, while the gateway goes on.
	void pushNotification(row);
	return row;
}

function visibleTo(userId: string) {
	return getDb()
		.select({ notification, profile, hidden: conversation.hidden })
		.from(notification)
		.innerJoin(
			profileMember,
			and(eq(profileMember.profileId, notification.profileId), eq(profileMember.userId, userId))
		)
		.innerJoin(profile, eq(profile.id, notification.profileId))
		.leftJoin(conversation, eq(conversation.id, notification.conversationId))
		.leftJoin(
			notificationDismissal,
			and(
				eq(notificationDismissal.notificationId, notification.id),
				eq(notificationDismissal.userId, userId)
			)
		)
		.$dynamic();
}

type VisibleRow = {
	notification: Notification;
	profile: typeof profile.$inferSelect;
	hidden: boolean | null;
};

function toItem({ notification: n, profile: p, hidden }: VisibleRow): NotificationItem {
	return {
		id: n.id,
		title: n.title,
		body: n.body,
		level: n.level,
		kind: n.kind,
		subagentId: n.subagentId,
		createdAt: n.createdAt.getTime(),
		profile: { slug: p.slug, name: p.name, avatar: p.avatar },
		conversationId: hidden === false ? n.conversationId : null
	};
}

/** Newest first, from every profile the user is a member of, minus the ones they dismissed. */
export function listNotificationsForUser(
	userId: string,
	limit = 50
): { items: NotificationItem[]; seenAt: number } {
	const rows = visibleTo(userId)
		.where(isNull(notificationDismissal.notificationId))
		.orderBy(desc(notification.createdAt))
		.limit(limit)
		.all();
	const seen = getDb()
		.select()
		.from(notificationSeen)
		.where(eq(notificationSeen.userId, userId))
		.get();
	return {
		items: rows.map(toItem),
		seenAt: seen?.seenAt.getTime() ?? 0
	};
}

export function markNotificationsSeen(userId: string): void {
	const seenAt = new Date();
	getDb()
		.insert(notificationSeen)
		.values({ userId, seenAt })
		.onConflictDoUpdate({ target: notificationSeen.userId, set: { seenAt } })
		.run();
}

/** Hides the notification for this user only; the rest of the profile still sees it. */
export function dismissNotification(id: string, userId: string): boolean {
	const found = visibleTo(userId).where(eq(notification.id, id)).get();
	if (!found) return false;
	getDb()
		.insert(notificationDismissal)
		.values({ notificationId: id, userId })
		.onConflictDoNothing()
		.run();
	return true;
}

export function dismissAllNotifications(userId: string): void {
	const rows = visibleTo(userId).where(isNull(notificationDismissal.notificationId)).all();
	if (rows.length === 0) return;
	getDb()
		.insert(notificationDismissal)
		.values(rows.map((r) => ({ notificationId: r.notification.id, userId })))
		.onConflictDoNothing()
		.run();
}

/**
 * Turns the notification into a normal conversation: the background run it came from, or, when
 * there is none (script failures, or the run was deleted), a new one that starts with its text.
 * Null if the user can't see the notification.
 */
export function continueNotification(
	id: string,
	userId: string
): { slug: string; conversationId: string } | null {
	const found = visibleTo(userId).where(eq(notification.id, id)).get();
	if (!found) return null;
	const { notification: n, profile: p } = found;

	const existing = n.conversationId ? getConversation(n.conversationId) : undefined;
	if (existing) {
		if (existing.hidden) {
			setHidden(existing.id, false);
			changed(n.profileId);
		}
		return { slug: p.slug, conversationId: existing.id };
	}

	const t = n.triggerId ? getTrigger(n.triggerId) : undefined;
	const preset = (t?.presetId && getPreset(t.presetId)) || getDefaultPreset();
	if (!preset) throw new Error('No models are set up yet.');
	const conv = createConversation({
		profile: p,
		presetId: preset.id,
		userId,
		effort: t?.effort,
		title: n.title
	});
	appendRow({
		conversationId: conv.id,
		role: 'user',
		kind: 'trigger',
		senderName: n.title,
		text: 'Opened from a notification.',
		blocks: [
			{
				type: 'text',
				text: `[Notification "${n.title}" · ${formatLocalTime(n.createdAt)}]\n\nEarlier you sent the notification below to everyone in this profile. Someone opened it to continue from there.`
			}
		]
	});
	// nolune's own reply, in its format: any model reads it.
	appendRow({
		conversationId: conv.id,
		role: 'assistant',
		kind: 'assistant',
		blocks: [{ type: 'text', text: n.body }]
	});
	getDb()
		.update(notification)
		.set({ conversationId: conv.id })
		.where(eq(notification.id, n.id))
		.run();
	changed(n.profileId);
	return { slug: p.slug, conversationId: conv.id };
}

/** How the outbox ranks kinds: what waits on someone first, then what went wrong, then results. */
export const OUTBOX_RANK: Record<Notification['kind'], number> = {
	question: 0,
	failure: 1,
	result: 2,
	update: 3
};

/** At most this many items come back in an outbox; the rest wait their turn. */
export const OUTBOX_LIMIT = 20;

/**
 * The profile's outbox as this user sees it: notifications nobody has handled yet and they did not
 * dismiss, ranked by kind (`OUTBOX_RANK`), newest first within a kind. The avatar says `top`, one
 * thing at a time; `rest` waits behind it.
 */
export function outboxFor(
	userId: string,
	profileId: string
): { top: NotificationItem | null; rest: NotificationItem[] } {
	const rows = visibleTo(userId)
		.where(
			and(
				eq(notification.profileId, profileId),
				isNull(notificationDismissal.notificationId),
				isNull(notification.handledAt)
			)
		)
		.orderBy(desc(notification.createdAt))
		.all();
	const items = rows
		.map(toItem)
		// Array sort is stable, so newest first holds within a kind.
		.sort((a, b) => OUTBOX_RANK[a.kind] - OUTBOX_RANK[b.kind])
		.slice(0, OUTBOX_LIMIT);
	return { top: items[0] ?? null, rest: items.slice(1) };
}

/**
 * Takes the notification out of the profile's outbox for everyone: someone answered it, opened it
 * or set it aside. It stays in the bell. False if the user can't see it.
 */
export function handleNotification(id: string, userId: string, by: string): boolean {
	const found = visibleTo(userId).where(eq(notification.id, id)).get();
	if (!found) return false;
	if (found.notification.handledAt) return true;
	getDb()
		.update(notification)
		.set({ handledAt: new Date(), handledBy: by })
		.where(eq(notification.id, id))
		.run();
	changed(found.notification.profileId);
	return true;
}

/**
 * A task got more work: what it asked (`nolune agent ask`) is answered, so its questions leave the
 * outbox, for everyone.
 */
export function handleTaskQuestions(subagentId: string, by: string): void {
	const rows = getDb()
		.update(notification)
		.set({ handledAt: new Date(), handledBy: by })
		.where(
			and(
				eq(notification.subagentId, subagentId),
				eq(notification.kind, 'question'),
				isNull(notification.handledAt)
			)
		)
		.returning({ profileId: notification.profileId })
		.all();
	if (rows.length) changed(rows[0].profileId);
}

export function pruneNotifications(before: Date): void {
	getDb().delete(notification).where(lt(notification.createdAt, before)).run();
}
