import { Router } from "express";
import { eq, sql, like, and, not } from "drizzle-orm";
import {
  db,
  ordersTable,
  orderItemsTable,
  marketplaceItemsTable,
  propertiesTable,
  notificationsTable,
  inventoryLogsTable,
  inventoryLogItemsTable,
  amenitiesTable,
  invoicesTable,
  invoiceItemsTable,
} from "@workspace/db";
import {
  ListOrdersQueryParams,
  CreateOrderBody,
  UpdateOrderStatusParams,
  UpdateOrderStatusBody,
} from "@workspace/api-zod";

const router = Router();

// ---------- Billing helpers ----------

function getNextBillingDate(): Date {
  const now = new Date();
  const day = now.getDate();
  const month = now.getMonth();
  const year = now.getFullYear();
  if (day <= 15) {
    return new Date(year, month, 15, 23, 59, 59, 0);
  }
  // last day of current month
  return new Date(year, month + 1, 0, 23, 59, 59, 0);
}

function getBillingPeriodKey(): string {
  const d = getNextBillingDate();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

async function getOrCreateTabInvoice(propertyId: number, managerEmail: string | null) {
  const periodKey = getBillingPeriodKey();
  const tabTag = `[tab:${periodKey}]`;

  // Find open tab for this property and billing period
  const [existing] = await db
    .select()
    .from(invoicesTable)
    .where(
      and(
        eq(invoicesTable.propertyId, propertyId),
        like(invoicesTable.notes, `%${tabTag}%`),
        not(eq(invoicesTable.status, "paid"))
      )
    )
    .limit(1);

  if (existing) return existing;

  // Create a new tab invoice
  const dueDate = getNextBillingDate();
  const [tab] = await db
    .insert(invoicesTable)
    .values({
      propertyId,
      managerEmail,
      status: "approved",
      notes: tabTag,
      dueDate,
    })
    .returning();

  return tab;
}

// ---------- Response builder ----------

async function buildOrderResponse(order: typeof ordersTable.$inferSelect, propertyName: string) {
  const items = await db
    .select({
      marketplaceItemId: orderItemsTable.marketplaceItemId,
      itemName: marketplaceItemsTable.name,
      quantity: orderItemsTable.quantity,
      unitPrice: orderItemsTable.unitPrice,
    })
    .from(orderItemsTable)
    .innerJoin(marketplaceItemsTable, eq(orderItemsTable.marketplaceItemId, marketplaceItemsTable.id))
    .where(eq(orderItemsTable.orderId, order.id));

  return {
    id: order.id,
    propertyId: order.propertyId,
    propertyName,
    status: order.status,
    totalPrice: parseFloat(order.totalPrice as unknown as string),
    createdAt: order.createdAt,
    items: items.map(i => ({
      marketplaceItemId: i.marketplaceItemId,
      itemName: i.itemName,
      quantity: i.quantity,
      unitPrice: parseFloat(i.unitPrice as unknown as string),
    })),
  };
}

// ---------- Routes ----------

router.get("/orders", async (req, res): Promise<void> => {
  const params = ListOrdersQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const orders = await db
    .select({
      id: ordersTable.id,
      propertyId: ordersTable.propertyId,
      propertyName: propertiesTable.name,
      status: ordersTable.status,
      totalPrice: ordersTable.totalPrice,
      createdAt: ordersTable.createdAt,
    })
    .from(ordersTable)
    .innerJoin(propertiesTable, eq(ordersTable.propertyId, propertiesTable.id))
    .where(params.data.propertyId ? eq(ordersTable.propertyId, params.data.propertyId) : sql`1=1`)
    .orderBy(ordersTable.createdAt);

  const result = await Promise.all(orders.map(async (order) => {
    const items = await db
      .select({
        marketplaceItemId: orderItemsTable.marketplaceItemId,
        itemName: marketplaceItemsTable.name,
        quantity: orderItemsTable.quantity,
        unitPrice: orderItemsTable.unitPrice,
      })
      .from(orderItemsTable)
      .innerJoin(marketplaceItemsTable, eq(orderItemsTable.marketplaceItemId, marketplaceItemsTable.id))
      .where(eq(orderItemsTable.orderId, order.id));

    const [linkedInvoice] = await db
      .select({ id: invoicesTable.id, status: invoicesTable.status, dueDate: invoicesTable.dueDate, notes: invoicesTable.notes })
      .from(invoicesTable)
      .where(like(invoicesTable.notes, `%[order:${order.id}]%`))
      .limit(1);

    const isTabInvoice = linkedInvoice?.notes ? /\[tab:[^\]]+\]/.test(linkedInvoice.notes) : false;

    return {
      ...order,
      totalPrice: parseFloat(order.totalPrice as unknown as string),
      linkedInvoiceId: linkedInvoice?.id ?? null,
      linkedInvoiceStatus: linkedInvoice?.status ?? null,
      linkedInvoiceDueDate: linkedInvoice?.dueDate ?? null,
      isTabInvoice,
      items: items.map(i => ({
        marketplaceItemId: i.marketplaceItemId,
        itemName: i.itemName,
        quantity: i.quantity,
        unitPrice: parseFloat(i.unitPrice as unknown as string),
      })),
    };
  }));

  res.json(result.reverse());
});

router.post("/orders", async (req, res): Promise<void> => {
  const parsed = CreateOrderBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [property] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, parsed.data.propertyId));
  if (!property) {
    res.status(404).json({ error: "Property not found" });
    return;
  }

  let totalPrice = 0;
  const itemsWithPrices: Array<{ marketplaceItemId: number; quantity: number; unitPrice: number; itemName: string; mItem: typeof marketplaceItemsTable.$inferSelect }> = [];

  for (const item of parsed.data.items) {
    const [mItem] = await db.select().from(marketplaceItemsTable).where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
    if (!mItem) {
      res.status(404).json({ error: `Marketplace item ${item.marketplaceItemId} not found` });
      return;
    }

    if (mItem.stockQuantity !== null) {
      const available = mItem.stockQuantity - (mItem.pendingQuantity ?? 0);
      if (available < item.quantity) {
        res.status(400).json({
          error: `Insufficient stock for "${mItem.name}". Available: ${available}, Requested: ${item.quantity}`,
        });
        return;
      }
    }

    const unitPrice = parseFloat(mItem.price as unknown as string);
    totalPrice += unitPrice * item.quantity;
    itemsWithPrices.push({ marketplaceItemId: item.marketplaceItemId, quantity: item.quantity, unitPrice, itemName: mItem.name, mItem });
  }

  const [order] = await db.insert(ordersTable).values({
    propertyId: parsed.data.propertyId,
    status: "pending",
    totalPrice: String(totalPrice),
  }).returning();

  await db.insert(orderItemsTable).values(
    itemsWithPrices.map(i => ({
      orderId: order.id,
      marketplaceItemId: i.marketplaceItemId,
      quantity: i.quantity,
      unitPrice: String(i.unitPrice),
    }))
  );

  for (const i of itemsWithPrices) {
    if (i.mItem.stockQuantity !== null) {
      await db
        .update(marketplaceItemsTable)
        .set({ pendingQuantity: (i.mItem.pendingQuantity ?? 0) + i.quantity })
        .where(eq(marketplaceItemsTable.id, i.marketplaceItemId));
    }
  }

  const itemNames = itemsWithPrices.map(i => i.itemName).join(", ");
  await db.insert(notificationsTable).values({
    type: "order_placed",
    message: `New order placed for ${property.name}: ${itemNames} (Total: $${totalPrice.toFixed(2)})`,
    propertyId: parsed.data.propertyId,
  });

  const orderResponse = await buildOrderResponse(order, property.name);
  res.status(201).json(orderResponse);
});

router.patch("/orders/:id/status", async (req, res): Promise<void> => {
  const params = UpdateOrderStatusParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateOrderStatusBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [existingOrder] = await db.select().from(ordersTable).where(eq(ordersTable.id, params.data.id));
  if (!existingOrder) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  const [order] = await db
    .update(ordersTable)
    .set({ status: parsed.data.status })
    .where(eq(ordersTable.id, params.data.id))
    .returning();

  const [property] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, order.propertyId));

  const orderItems = await db
    .select({
      marketplaceItemId: orderItemsTable.marketplaceItemId,
      quantity: orderItemsTable.quantity,
    })
    .from(orderItemsTable)
    .where(eq(orderItemsTable.orderId, order.id));

  if (parsed.data.status === "delivered") {
    // ---- 1. Deduct marketplace stock ----
    for (const item of orderItems) {
      const [mItem] = await db.select().from(marketplaceItemsTable).where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
      if (mItem && mItem.stockQuantity !== null) {
        const newPending = Math.max(0, (mItem.pendingQuantity ?? 0) - item.quantity);
        const newStock = Math.max(0, mItem.stockQuantity - item.quantity);
        await db
          .update(marketplaceItemsTable)
          .set({ pendingQuantity: newPending, stockQuantity: newStock })
          .where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
      }
    }

    // ---- 2. Update property inventory log ----
    const deliveryItems: Array<{ amenityId: number; quantity: number; itemName: string; unitPrice: number }> = [];
    for (const item of orderItems) {
      const [mItem] = await db.select().from(marketplaceItemsTable).where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
      if (mItem?.amenityId) {
        deliveryItems.push({
          amenityId: mItem.amenityId,
          quantity: item.quantity,
          itemName: mItem.name,
          unitPrice: parseFloat(mItem.price as unknown as string),
        });
      }
    }

    if (deliveryItems.length > 0 && property) {
      const [latestLog] = await db
        .select()
        .from(inventoryLogsTable)
        .where(eq(inventoryLogsTable.propertyId, order.propertyId))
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

      const amenities = await db.select().from(amenitiesTable);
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

      if (mergedItems.length > 0) {
        const itemNamesLog = deliveryItems
          .map(d => {
            const amenity = amenities.find(a => a.id === d.amenityId);
            return amenity ? `${d.quantity}× ${amenity.name}` : null;
          })
          .filter(Boolean)
          .join(", ");

        const [newLog] = await db.insert(inventoryLogsTable).values({
          propertyId: order.propertyId,
          cleanerName: `Auto-restock (Order #${order.id})`,
        }).returning();

        await db.insert(inventoryLogItemsTable).values(
          mergedItems.map(i => ({
            logId: newLog.id,
            amenityId: i.amenityId,
            quantity: i.quantity,
          }))
        );

        await db.insert(notificationsTable).values({
          type: "order_delivered",
          message: `Order #${order.id} delivered to ${property.name}. Inventory updated: ${itemNamesLog}`,
          propertyId: order.propertyId,
        });
      }
    } else if (property) {
      await db.insert(notificationsTable).values({
        type: "order_delivered",
        message: `Order #${order.id} for ${property.name} has been delivered`,
        propertyId: order.propertyId,
      });
    }

    // ---- 3. Add to tab invoice ----
    const fullOrderItems = await db
      .select({
        marketplaceItemId: orderItemsTable.marketplaceItemId,
        quantity: orderItemsTable.quantity,
        unitPrice: orderItemsTable.unitPrice,
        itemName: marketplaceItemsTable.name,
      })
      .from(orderItemsTable)
      .innerJoin(marketplaceItemsTable, eq(orderItemsTable.marketplaceItemId, marketplaceItemsTable.id))
      .where(eq(orderItemsTable.orderId, order.id));

    const tab = await getOrCreateTabInvoice(order.propertyId, property?.managerEmail ?? null);

    // Append items to tab (stamped with orderId so cancellation can remove them)
    await db.insert(invoiceItemsTable).values(
      fullOrderItems.map(i => ({
        invoiceId: tab.id,
        amenityName: i.itemName,
        marketplaceItemId: i.marketplaceItemId,
        orderId: order.id,
        qty: i.quantity,
        unitPrice: i.unitPrice as unknown as string,
      }))
    );

    // Tag tab notes with this order ID for linking
    const currentNotes = tab.notes ?? "";
    const orderTag = ` [order:${order.id}]`;
    if (!currentNotes.includes(orderTag.trim())) {
      await db
        .update(invoicesTable)
        .set({ notes: currentNotes + orderTag })
        .where(eq(invoicesTable.id, tab.id));
    }

    // Remove [order:X] from any OTHER invoice (e.g. the draft restock invoice) so
    // only the tab invoice is linked to this order in the orders list query.
    const otherInvoices = await db
      .select()
      .from(invoicesTable)
      .where(
        and(
          like(invoicesTable.notes, `%[order:${order.id}]%`),
          not(eq(invoicesTable.id, tab.id))
        )
      );
    for (const other of otherInvoices) {
      const cleaned = (other.notes ?? "")
        .replace(new RegExp(`\\s*\\[order:${order.id}\\]`, "g"), "")
        .trim();
      await db
        .update(invoicesTable)
        .set({ notes: cleaned || null })
        .where(eq(invoicesTable.id, other.id));
    }

  } else if (parsed.data.status === "cancelled") {
    // Release pending marketplace quantities (only if order wasn't yet delivered)
    if (existingOrder.status !== "delivered") {
      for (const item of orderItems) {
        const [mItem] = await db.select().from(marketplaceItemsTable).where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
        if (mItem && mItem.stockQuantity !== null) {
          const newPending = Math.max(0, (mItem.pendingQuantity ?? 0) - item.quantity);
          await db
            .update(marketplaceItemsTable)
            .set({ pendingQuantity: newPending })
            .where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
        }
      }
    }

    // ---- Remove this order's line items from any linked invoice ----
    const orderTag = `[order:${order.id}]`;
    const linkedInvoices = await db
      .select()
      .from(invoicesTable)
      .where(
        and(
          eq(invoicesTable.propertyId, order.propertyId),
          like(invoicesTable.notes, `%${orderTag}%`),
          not(eq(invoicesTable.status, "paid"))
        )
      );

    for (const inv of linkedInvoices) {
      // Delete only the line items belonging to this order
      await db
        .delete(invoiceItemsTable)
        .where(and(eq(invoiceItemsTable.invoiceId, inv.id), eq(invoiceItemsTable.orderId, order.id)));

      // Strip the order tag from the invoice notes
      const updatedNotes = (inv.notes ?? "")
        .replace(new RegExp(`\\s*\\[order:${order.id}\\]`, "g"), "")
        .trim();

      // Count remaining items
      const remaining = await db
        .select({ id: invoiceItemsTable.id })
        .from(invoiceItemsTable)
        .where(eq(invoiceItemsTable.invoiceId, inv.id));

      if (remaining.length === 0) {
        // Invoice is now empty — delete it entirely
        await db.delete(invoicesTable).where(eq(invoicesTable.id, inv.id));
      } else {
        // Still has items from other orders — update notes only
        await db
          .update(invoicesTable)
          .set({ notes: updatedNotes || null })
          .where(eq(invoicesTable.id, inv.id));
      }
    }

  } else if (parsed.data.status === "confirmed") {
    await db.insert(notificationsTable).values({
      type: "order_confirmed",
      message: `Order #${order.id} for ${property?.name ?? ""} has been confirmed`,
      propertyId: order.propertyId,
    });
  }

  res.json(await buildOrderResponse(order, property?.name ?? ""));
});

export default router;
