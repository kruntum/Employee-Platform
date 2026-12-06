import type { NotificationListData } from "@employee-platform/shared";
import type { BroadcastNotificationInput } from "@employee-platform/validation";
import { and, count, desc, eq } from "drizzle-orm";
import * as schema from "../../../../../drizzle/schema";
import { db } from "../../lib/db";
import type { RequestMeta } from "../../shared/request-meta";

/**
 * Reusable notification emitter for current and future modules
 * (Evaluations, Incident Records, Attendance, HR events).
 */
export async function createNotification(params: {
  recipientUserId: string;
  type: string;
  title: string;
  body: string;
  link?: string | null;
  metadata?: Record<string, unknown>;
}) {
  const [inserted] = await db
    .insert(schema.notifications)
    .values({
      recipientUserId: params.recipientUserId,
      type: params.type,
      title: params.title,
      body: params.body,
      link: params.link ?? null,
      metadata: params.metadata ?? null,
    })
    .returning();
  return inserted;
}

export async function listUserNotifications(
  userId: string,
  limit = 20
): Promise<NotificationListData> {
  const safeLimit = Math.min(Math.max(1, limit), 100);

  const [unreadRow] = await db
    .select({ cnt: count() })
    .from(schema.notifications)
    .where(
      and(
        eq(schema.notifications.recipientUserId, userId),
        eq(schema.notifications.isRead, false)
      )
    );

  const rows = await db
    .select()
    .from(schema.notifications)
    .where(eq(schema.notifications.recipientUserId, userId))
    .orderBy(desc(schema.notifications.createdAt))
    .limit(safeLimit);

  return {
    unreadCount: Number(unreadRow?.cnt ?? 0),
    items: rows.map((n) => ({
      id: n.id,
      type: n.type,
      title: n.title,
      body: n.body,
      link: n.link,
      isRead: n.isRead,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      metadata: n.metadata ?? null,
      createdAt: n.createdAt.toISOString(),
    })),
  };
}

export async function markNotificationRead(
  userId: string,
  notificationId: string
): Promise<boolean> {
  const updated = await db
    .update(schema.notifications)
    .set({ isRead: true, readAt: new Date() })
    .where(
      and(
        eq(schema.notifications.id, notificationId),
        eq(schema.notifications.recipientUserId, userId)
      )
    )
    .returning({ id: schema.notifications.id });

  return updated.length > 0;
}

export async function markAllNotificationsRead(
  userId: string
): Promise<number> {
  const updated = await db
    .update(schema.notifications)
    .set({ isRead: true, readAt: new Date() })
    .where(
      and(
        eq(schema.notifications.recipientUserId, userId),
        eq(schema.notifications.isRead, false)
      )
    )
    .returning({ id: schema.notifications.id });

  return updated.length;
}

export async function broadcastNotification(
  input: BroadcastNotificationInput,
  actorUserId: string,
  reqMeta: RequestMeta
): Promise<number> {
  const activeUsers = await db
    .select({ id: schema.user.id })
    .from(schema.user)
    .where(eq(schema.user.isActive, true));

  if (activeUsers.length === 0) return 0;

  await db.transaction(async (tx) => {
    await tx.insert(schema.notifications).values(
      activeUsers.map((u) => ({
        recipientUserId: u.id,
        type: input.type,
        title: input.title,
        body: input.body,
        link: input.link ?? null,
        metadata: { broadcastBy: actorUserId },
      }))
    );

    await tx.insert(schema.auditLogs).values({
      actorUserId,
      action: "notification.broadcast",
      resourceType: "notification",
      summary: `Broadcast '${input.title}' to ${activeUsers.length} active user(s)`,
      metadata: {
        type: input.type,
        title: input.title,
        recipientCount: activeUsers.length,
      },
      ipAddress: reqMeta.ipAddress,
      userAgent: reqMeta.userAgent,
    });
  });

  return activeUsers.length;
}
