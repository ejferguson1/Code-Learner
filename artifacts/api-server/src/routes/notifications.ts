import { Router } from "express";
import { eq, inArray } from "drizzle-orm";
import { db, notificationsTable, propertiesTable, invoicesTable, invoiceItemsTable } from "@workspace/db";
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

  const filtered = params.data.unreadOnly ? rows.filter(n => !n.read) : rows;
  const reversed = [...filtered].reverse();

  // For restock_request notifications, enrich with invoice status and items
  const restockNotifs = reversed.filter(n => n.type === "restock_request" && n.invoiceId != null);
  const invoiceIds = restockNotifs.map(n => n.invoiceId!);

  let invoiceStatusMap = new Map<number, string>();
  let invoiceItemsMap = new Map<number, { amenityName: string; qty: number; unitPrice: number }[]>();
  let invoiceSubtotalMap = new Map<number, number>();

  if (invoiceIds.length > 0) {
    const invRows = await db
      .select({ id: invoicesTable.id, status: invoicesTable.status })
      .from(invoicesTable)
      .where(inArray(invoicesTable.id, invoiceIds));

    for (const inv of invRows) {
      invoiceStatusMap.set(inv.id, inv.status);
    }

    const itemRows = await db
      .select({
        invoiceId: invoiceItemsTable.invoiceId,
        amenityName: invoiceItemsTable.amenityName,
        qty: invoiceItemsTable.qty,
        unitPrice: invoiceItemsTable.unitPrice,
      })
      .from(invoiceItemsTable)
      .where(inArray(invoiceItemsTable.invoiceId, invoiceIds));

    for (const item of itemRows) {
      const unitPrice = parseFloat(item.unitPrice as unknown as string);
      const existing = invoiceItemsMap.get(item.invoiceId) ?? [];
      existing.push({ amenityName: item.amenityName, qty: item.qty, unitPrice });
      invoiceItemsMap.set(item.invoiceId, existing);
      invoiceSubtotalMap.set(item.invoiceId, (invoiceSubtotalMap.get(item.invoiceId) ?? 0) + unitPrice * item.qty);
    }
  }

  const result = reversed.map(n => {
    if (n.type === "restock_request" && n.invoiceId != null) {
      return {
        ...n,
        invoiceStatus: invoiceStatusMap.get(n.invoiceId) ?? null,
        invoiceItems: invoiceItemsMap.get(n.invoiceId) ?? [],
        invoiceSubtotal: invoiceSubtotalMap.get(n.invoiceId) ?? 0,
      };
    }
    return n;
  });

  res.json(result);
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
