import { Router } from "express";
import { eq, desc, sql, like } from "drizzle-orm";
import {
  db, invoicesTable, invoiceItemsTable, propertiesTable,
  marketplaceItemsTable, notificationsTable, thresholdsTable, amenitiesTable,
  inventoryLogsTable, inventoryLogItemsTable, ordersTable, orderItemsTable,
} from "@workspace/db";
import { z } from "zod";

const router = Router();

async function buildInvoiceResponse(invoice: typeof invoicesTable.$inferSelect, propertyName: string) {
  const items = await db
    .select({
      id: invoiceItemsTable.id,
      amenityName: invoiceItemsTable.amenityName,
      marketplaceItemId: invoiceItemsTable.marketplaceItemId,
      productName: marketplaceItemsTable.name,
      qty: invoiceItemsTable.qty,
      unitPrice: invoiceItemsTable.unitPrice,
    })
    .from(invoiceItemsTable)
    .leftJoin(marketplaceItemsTable, eq(invoiceItemsTable.marketplaceItemId, marketplaceItemsTable.id))
    .where(eq(invoiceItemsTable.invoiceId, invoice.id));

  const subtotal = items.reduce(
    (sum, i) => sum + parseFloat(i.unitPrice as unknown as string) * i.qty,
    0
  );

  const displayNotes = invoice.notes?.replace(/\[order:\d+\]/g, "").replace(/\[tab:[^\]]+\]/g, "").trim() || null;

  return {
    id: invoice.id,
    propertyId: invoice.propertyId,
    propertyName,
    managerEmail: invoice.managerEmail,
    status: invoice.status,
    notes: displayNotes,
    dueDate: invoice.dueDate,
    createdAt: invoice.createdAt,
    subtotal,
    items: items.map(i => ({
      id: i.id,
      amenityName: i.amenityName,
      marketplaceItemId: i.marketplaceItemId,
      productName: i.productName ?? i.amenityName,
      qty: i.qty,
      unitPrice: parseFloat(i.unitPrice as unknown as string),
      total: parseFloat(i.unitPrice as unknown as string) * i.qty,
    })),
  };
}

// GET /api/admin/invoices
router.get("/admin/invoices", async (req, res): Promise<void> => {
  const { status, propertyId } = req.query as { status?: string; propertyId?: string };

  const rows = await db
    .select({
      id: invoicesTable.id,
      propertyId: invoicesTable.propertyId,
      propertyName: propertiesTable.name,
      managerEmail: invoicesTable.managerEmail,
      status: invoicesTable.status,
      notes: invoicesTable.notes,
      dueDate: invoicesTable.dueDate,
      createdAt: invoicesTable.createdAt,
    })
    .from(invoicesTable)
    .innerJoin(propertiesTable, eq(invoicesTable.propertyId, propertiesTable.id))
    .where(
      sql`${status ? sql`${invoicesTable.status} = ${status}` : sql`1=1`} AND ${propertyId ? sql`${invoicesTable.propertyId} = ${parseInt(propertyId)}` : sql`1=1`}`
    )
    .orderBy(desc(invoicesTable.createdAt));

  const result = await Promise.all(
    rows.map(async r => {
      const items = await db
        .select({ count: sql<number>`count(*)` })
        .from(invoiceItemsTable)
        .where(eq(invoiceItemsTable.invoiceId, r.id));
      const subtotalRows = await db
        .select({ s: invoiceItemsTable.unitPrice, q: invoiceItemsTable.qty })
        .from(invoiceItemsTable)
        .where(eq(invoiceItemsTable.invoiceId, r.id));
      const subtotal = subtotalRows.reduce(
        (sum, i) => sum + parseFloat(i.s as unknown as string) * i.q, 0
      );
      return { ...r, itemCount: Number(items[0]?.count ?? 0), subtotal };
    })
  );

  res.json(result);
});

// GET /api/admin/invoices/:id
router.get("/admin/invoices/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [invoice] = await db
    .select({ invoice: invoicesTable, propertyName: propertiesTable.name })
    .from(invoicesTable)
    .innerJoin(propertiesTable, eq(invoicesTable.propertyId, propertiesTable.id))
    .where(eq(invoicesTable.id, id));

  if (!invoice) { res.status(404).json({ error: "Invoice not found" }); return; }

  res.json(await buildInvoiceResponse(invoice.invoice, invoice.propertyName));
});

const CreateInvoiceBody = z.object({
  propertyId: z.number().int().positive(),
  managerEmail: z.string().optional(),
  notes: z.string().optional(),
  dueDate: z.string().optional(),
  items: z.array(z.object({
    amenityName: z.string(),
    marketplaceItemId: z.number().int().optional(),
    qty: z.number().int().positive(),
    unitPrice: z.number().min(0),
  })).min(1),
});

// POST /api/admin/invoices
router.post("/admin/invoices", async (req, res): Promise<void> => {
  const body = CreateInvoiceBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const { propertyId, managerEmail, notes, dueDate, items } = body.data;

  const [prop] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, propertyId));
  if (!prop) { res.status(404).json({ error: "Property not found" }); return; }

  const [invoice] = await db
    .insert(invoicesTable)
    .values({ propertyId, managerEmail: managerEmail ?? prop.managerEmail, notes, dueDate: dueDate ? new Date(dueDate) : null })
    .returning();

  await db.insert(invoiceItemsTable).values(
    items.map(i => ({
      invoiceId: invoice.id,
      amenityName: i.amenityName,
      marketplaceItemId: i.marketplaceItemId ?? null,
      qty: i.qty,
      unitPrice: String(i.unitPrice),
    }))
  );

  res.status(201).json(await buildInvoiceResponse(invoice, prop.name));
});

const InvoiceItemInput = z.object({
  amenityName: z.string(),
  marketplaceItemId: z.number().int().optional(),
  qty: z.number().int().positive(),
  unitPrice: z.number().min(0),
});

const UpdateInvoiceBody = z.object({
  status: z.enum(["draft", "sent", "approved", "paid"]).optional(),
  notes: z.string().optional(),
  dueDate: z.string().nullable().optional(),
  items: z.array(InvoiceItemInput).optional(),
});

// PATCH /api/admin/invoices/:id
router.patch("/admin/invoices/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const body = UpdateInvoiceBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const updates: Partial<typeof invoicesTable.$inferInsert> = {};
  if (body.data.status !== undefined) updates.status = body.data.status;
  if (body.data.notes !== undefined) updates.notes = body.data.notes;
  if (body.data.dueDate !== undefined) updates.dueDate = body.data.dueDate ? new Date(body.data.dueDate) : null;

  const [invoice] = await db
    .update(invoicesTable)
    .set(updates)
    .where(eq(invoicesTable.id, id))
    .returning();

  if (!invoice) { res.status(404).json({ error: "Invoice not found" }); return; }

  if (body.data.items !== undefined) {
    await db.delete(invoiceItemsTable).where(eq(invoiceItemsTable.invoiceId, id));
    if (body.data.items.length > 0) {
      await db.insert(invoiceItemsTable).values(
        body.data.items.map(i => ({
          invoiceId: id,
          amenityName: i.amenityName,
          marketplaceItemId: i.marketplaceItemId ?? null,
          qty: i.qty,
          unitPrice: String(i.unitPrice),
        }))
      );
    }
  }

  const [prop] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, invoice.propertyId));

  // When invoice is marked paid: deduct warehouse stock + update property inventory
  if (body.data.status === "paid") {
    const invoiceItems = await db
      .select()
      .from(invoiceItemsTable)
      .where(eq(invoiceItemsTable.invoiceId, id));

    const deliveryItems: Array<{ amenityId: number; quantity: number }> = [];

    for (const item of invoiceItems) {
      if (!item.marketplaceItemId) continue;
      const [mItem] = await db.select().from(marketplaceItemsTable).where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
      if (!mItem) continue;

      // Deduct from warehouse stock
      if (mItem.stockQuantity !== null) {
        const newStock = Math.max(0, mItem.stockQuantity - item.qty);
        const newPending = Math.max(0, (mItem.pendingQuantity ?? 0) - item.qty);
        await db
          .update(marketplaceItemsTable)
          .set({ stockQuantity: newStock, pendingQuantity: newPending })
          .where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
      }

      // Map marketplace item → amenity for inventory log
      if (mItem.amenityId) {
        deliveryItems.push({ amenityId: mItem.amenityId, quantity: item.qty });
      }
    }

    // Log delivery to property inventory
    if (deliveryItems.length > 0 && prop) {
      const [latestLog] = await db
        .select()
        .from(inventoryLogsTable)
        .where(eq(inventoryLogsTable.propertyId, invoice.propertyId))
        .orderBy(sql`submitted_at DESC`)
        .limit(1);

      const currentInventory: Record<number, number> = {};
      if (latestLog) {
        const currentItems = await db
          .select()
          .from(inventoryLogItemsTable)
          .where(eq(inventoryLogItemsTable.logId, latestLog.id));
        for (const ci of currentItems) {
          currentInventory[ci.amenityId] = ci.quantity;
        }
      }

      const allAmenityIds = new Set([
        ...Object.keys(currentInventory).map(Number),
        ...deliveryItems.map(d => d.amenityId),
      ]);

      const mergedItems: Array<{ amenityId: number; quantity: number }> = [];
      for (const amenityId of allAmenityIds) {
        const existing = currentInventory[amenityId] ?? 0;
        const delivered = deliveryItems.find(d => d.amenityId === amenityId)?.quantity ?? 0;
        mergedItems.push({ amenityId, quantity: existing + delivered });
      }

      const allAmenities = await db.select().from(amenitiesTable);
      const itemNames = deliveryItems
        .map(d => {
          const a = allAmenities.find(a => a.id === d.amenityId);
          return a ? `${d.quantity}× ${a.name}` : null;
        })
        .filter(Boolean)
        .join(", ");

      const [newLog] = await db
        .insert(inventoryLogsTable)
        .values({ propertyId: invoice.propertyId, cleanerName: `Restock (Invoice #${id})` })
        .returning();

      await db.insert(inventoryLogItemsTable).values(
        mergedItems.map(i => ({ logId: newLog.id, amenityId: i.amenityId, quantity: i.quantity }))
      );

      await db.insert(notificationsTable).values({
        type: "order_delivered",
        message: `Restock for ${prop.name} marked as paid. Inventory updated: ${itemNames}`,
        propertyId: invoice.propertyId,
      });
    }

    // If this invoice was auto-created from a direct order, mark that order as delivered
    const orderLinkMatch = invoice.notes?.match(/\[order:(\d+)\]/);
    if (orderLinkMatch) {
      const linkedOrderId = parseInt(orderLinkMatch[1]);
      await db
        .update(ordersTable)
        .set({ status: "delivered" })
        .where(eq(ordersTable.id, linkedOrderId));
    }
  }

  res.json(await buildInvoiceResponse(invoice, prop?.name ?? ""));
});

// POST /api/admin/invoices/:id/send  — notify manager and set status to "sent"
router.post("/admin/invoices/:id/send", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [invoiceRow] = await db
    .select({ invoice: invoicesTable, propertyName: propertiesTable.name })
    .from(invoicesTable)
    .innerJoin(propertiesTable, eq(invoicesTable.propertyId, propertiesTable.id))
    .where(eq(invoicesTable.id, id));

  if (!invoiceRow) { res.status(404).json({ error: "Invoice not found" }); return; }

  const items = await db.select().from(invoiceItemsTable).where(eq(invoiceItemsTable.invoiceId, id));
  const subtotal = items.reduce((sum, i) => sum + parseFloat(i.unitPrice as unknown as string) * i.qty, 0);
  const itemList = items.map(i => `• ${i.amenityName} (qty: ${i.qty})`).join("\n");

  const [invoice] = await db
    .update(invoicesTable)
    .set({ status: "sent" })
    .where(eq(invoicesTable.id, id))
    .returning();

  await db.insert(notificationsTable).values({
    type: "restock_request",
    message: `You have a new invoice for ${invoiceRow.propertyName}:\n${itemList}\n\nEstimated cost: $${subtotal.toFixed(2)}.`,
    propertyId: invoiceRow.invoice.propertyId,
    invoiceId: id,
  });

  res.json(await buildInvoiceResponse(invoice, invoiceRow.propertyName));
});

// DELETE /api/admin/invoices/:id
router.delete("/admin/invoices/:id", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [deleted] = await db.delete(invoicesTable).where(eq(invoicesTable.id, id)).returning();
  if (!deleted) { res.status(404).json({ error: "Invoice not found" }); return; }
  res.status(204).send();
});

const SendRestockBody = z.object({
  propertyId: z.number().int().positive(),
  items: z.array(z.object({
    amenityName: z.string(),
    marketplaceItemId: z.number().int().optional(),
    qty: z.number().int().positive(),
    unitPrice: z.number().min(0),
  })).min(1),
  notes: z.string().optional(),
  dueDate: z.string().optional(),
});

// POST /api/admin/send-restock  — creates invoice + notification
router.post("/admin/send-restock", async (req, res): Promise<void> => {
  const body = SendRestockBody.safeParse(req.body);
  if (!body.success) { res.status(400).json({ error: body.error.message }); return; }

  const { propertyId, items, notes, dueDate } = body.data;

  const [prop] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, propertyId));
  if (!prop) { res.status(404).json({ error: "Property not found" }); return; }

  const itemList = items.map(i => `• ${i.amenityName} (qty: ${i.qty})`).join("\n");
  const subtotal = items.reduce((s, i) => s + i.qty * i.unitPrice, 0);

  // Create an order as "pending" — status advances to "confirmed" only when the manager accepts,
  // or "cancelled" when the manager declines.
  const orderableItems = items.filter(i => i.marketplaceItemId != null);
  let orderLink = "";
  if (orderableItems.length > 0) {
    const orderTotal = orderableItems.reduce((s, i) => s + i.qty * i.unitPrice, 0);
    const [order] = await db.insert(ordersTable).values({
      propertyId,
      status: "pending",
      totalPrice: String(orderTotal),
    }).returning();

    await db.insert(orderItemsTable).values(
      orderableItems.map(i => ({
        orderId: order.id,
        marketplaceItemId: i.marketplaceItemId!,
        quantity: i.qty,
        unitPrice: String(i.unitPrice),
      }))
    );

    // Reserve stock (pending) for each marketplace item
    for (const item of orderableItems) {
      const [mItem] = await db.select().from(marketplaceItemsTable).where(eq(marketplaceItemsTable.id, item.marketplaceItemId!));
      if (mItem) {
        await db.update(marketplaceItemsTable)
          .set({ pendingQuantity: (mItem.pendingQuantity ?? 0) + item.qty })
          .where(eq(marketplaceItemsTable.id, item.marketplaceItemId!));
      }
    }

    orderLink = ` [order:${order.id}]`;
  }

  // Create invoice as a draft — becomes active only if manager accepts
  const invoiceNotes = notes ? `${notes}${orderLink}` : orderLink.trim() || null;
  const [invoice] = await db
    .insert(invoicesTable)
    .values({
      propertyId,
      managerEmail: prop.managerEmail,
      status: "draft",
      notes: invoiceNotes,
      dueDate: dueDate ? new Date(dueDate) : null,
    })
    .returning();

  await db.insert(invoiceItemsTable).values(
    items.map(i => ({
      invoiceId: invoice.id,
      amenityName: i.amenityName,
      marketplaceItemId: i.marketplaceItemId ?? null,
      qty: i.qty,
      unitPrice: String(i.unitPrice),
    }))
  );

  // Notify manager — they can accept or decline the restock offer
  await db.insert(notificationsTable).values({
    type: "restock_request",
    message: `The following items are running low at ${prop.name}:\n${itemList}\n\nWould you like us to restock these for you? Estimated cost: $${subtotal.toFixed(2)}.`,
    propertyId,
    invoiceId: invoice.id,
  });

  res.status(201).json(await buildInvoiceResponse(invoice, prop.name));
});

// GET /api/manager/invoices?propertyId=...
router.get("/manager/invoices", async (req, res): Promise<void> => {
  const propertyId = parseInt(req.query.propertyId as string);
  if (isNaN(propertyId)) { res.status(400).json({ error: "propertyId required" }); return; }

  const rows = await db
    .select()
    .from(invoicesTable)
    .where(eq(invoicesTable.propertyId, propertyId))
    .orderBy(desc(invoicesTable.createdAt));

  const [prop] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, propertyId));
  const result = await Promise.all(rows.map(r => buildInvoiceResponse(r, prop?.name ?? "")));
  res.json(result);
});

// POST /api/manager/invoices/:id/approve
router.post("/manager/invoices/:id/approve", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [invoice] = await db
    .update(invoicesTable)
    .set({ status: "approved" })
    .where(eq(invoicesTable.id, id))
    .returning();

  if (!invoice) { res.status(404).json({ error: "Invoice not found" }); return; }

  // Confirm the linked order so admin sees it as ready to fulfil
  const orderLinkMatch = invoice.notes?.match(/\[order:(\d+)\]/);
  if (orderLinkMatch) {
    const linkedOrderId = parseInt(orderLinkMatch[1]);
    await db
      .update(ordersTable)
      .set({ status: "confirmed" })
      .where(eq(ordersTable.id, linkedOrderId));
  }

  // Mark the linked notification as read
  await db
    .update(notificationsTable)
    .set({ read: true })
    .where(eq(notificationsTable.invoiceId, id));

  const [prop] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, invoice.propertyId));
  res.json(await buildInvoiceResponse(invoice, prop?.name ?? ""));
});

// POST /api/manager/invoices/:id/decline
router.post("/manager/invoices/:id/decline", async (req, res): Promise<void> => {
  const id = parseInt(req.params.id);
  if (isNaN(id)) { res.status(400).json({ error: "Invalid id" }); return; }

  const [invoice] = await db
    .update(invoicesTable)
    .set({ status: "rejected" })
    .where(eq(invoicesTable.id, id))
    .returning();

  if (!invoice) { res.status(404).json({ error: "Invoice not found" }); return; }

  // Cancel any linked order and release pending quantities
  const orderLinkMatch = invoice.notes?.match(/\[order:(\d+)\]/);
  if (orderLinkMatch) {
    const linkedOrderId = parseInt(orderLinkMatch[1]);
    const [linkedOrder] = await db.select().from(ordersTable).where(eq(ordersTable.id, linkedOrderId));
    if (linkedOrder && linkedOrder.status !== "delivered") {
      await db.update(ordersTable).set({ status: "cancelled" }).where(eq(ordersTable.id, linkedOrderId));
      // Release pendingQuantity for each order item
      const orderItems = await db.select().from(orderItemsTable).where(eq(orderItemsTable.orderId, linkedOrderId));
      for (const item of orderItems) {
        const [mItem] = await db.select().from(marketplaceItemsTable).where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
        if (mItem) {
          await db.update(marketplaceItemsTable)
            .set({ pendingQuantity: Math.max(0, (mItem.pendingQuantity ?? 0) - item.quantity) })
            .where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
        }
      }
    }
  }

  // Mark the linked notification as read
  await db
    .update(notificationsTable)
    .set({ read: true })
    .where(eq(notificationsTable.invoiceId, id));

  const [prop] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, invoice.propertyId));
  res.json(await buildInvoiceResponse(invoice, prop?.name ?? ""));
});

export default router;
