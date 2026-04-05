import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, notificationsTable, propertiesTable } from "@workspace/db";
import {
  ListNotificationsQueryParams,
  MarkNotificationReadParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/notifications", async (req, res): Promise<void> => {
  const params = ListNotificationsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const rows = await db
    .select({
      id: notificationsTable.id,
      type: notificationsTable.type,
      message: notificationsTable.message,
      propertyId: notificationsTable.propertyId,
      propertyName: propertiesTable.name,
      invoiceId: notificationsTable.invoiceId,
      read: notificationsTable.read,
      createdAt: notificationsTable.createdAt,
    })
    .from(notificationsTable)
    .innerJoin(propertiesTable, eq(notificationsTable.propertyId, propertiesTable.id))
    .orderBy(notificationsTable.createdAt);

  const result = params.data.unreadOnly
    ? rows.filter(n => !n.read)
    : rows;

  res.json(result.reverse());
});

router.patch("/notifications/:id/read", async (req, res): Promise<void> => {
  const params = MarkNotificationReadParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [notification] = await db
    .update(notificationsTable)
    .set({ read: true })
    .where(eq(notificationsTable.id, params.data.id))
    .returning();

  if (!notification) {
    res.status(404).json({ error: "Notification not found" });
    return;
  }

  const [prop] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, notification.propertyId));

  res.json({
    id: notification.id,
    type: notification.type,
    message: notification.message,
    propertyId: notification.propertyId,
    propertyName: prop?.name ?? "",
    read: notification.read,
    createdAt: notification.createdAt,
  });
});

export default router;
