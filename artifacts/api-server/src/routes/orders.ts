import { Router } from "express";
import { eq, sql, like } from "drizzle-orm";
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

    return {
      ...order,
      totalPrice: parseFloat(order.totalPrice as unknown as string),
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

  // Auto-create a linked invoice (approved = manager already purchased) so admin can track it
  const [linkedInvoice] = await db.insert(invoicesTable).values({
    propertyId: parsed.data.propertyId,
    managerEmail: property.managerEmail ?? null,
    status: "approved",
    notes: `[order:${order.id}]`,
  }).returning();

  await db.insert(invoiceItemsTable).values(
    itemsWithPrices.map(i => ({
      invoiceId: linkedInvoice.id,
      amenityName: i.itemName,
      marketplaceItemId: i.marketplaceItemId,
      qty: i.quantity,
      unitPrice: String(i.unitPrice),
    }))
  );

  const itemNames = itemsWithPrices.map(i => i.itemName).join(", ");
  await db.insert(notificationsTable).values({
    type: "order_placed",
    message: `New order placed for ${property.name}: ${itemNames} (Total: $${totalPrice.toFixed(2)})`,
    propertyId: parsed.data.propertyId,
  });

  const orderResponse = await buildOrderResponse(order, property.name);
  res.status(201).json({ ...orderResponse, invoiceId: linkedInvoice.id });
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
    // Check if a linked invoice is already paid — if so, skip stock deduction (invoice paid already handled it)
    const [linkedPaidInvoice] = await db
      .select({ id: invoicesTable.id })
      .from(invoicesTable)
      .where(like(invoicesTable.notes, `[order:${order.id}]`))
      .limit(1);
    const invoiceAlreadyPaid = linkedPaidInvoice !== undefined;

    if (!invoiceAlreadyPaid) {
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
    }

    const deliveryItems: Array<{ amenityId: number; quantity: number }> = [];
    for (const item of orderItems) {
      const [mItem] = await db.select().from(marketplaceItemsTable).where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
      if (mItem?.amenityId) {
        deliveryItems.push({ amenityId: mItem.amenityId, quantity: item.quantity });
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
        const itemNames = deliveryItems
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
          message: `Order #${order.id} delivered to ${property.name}. Inventory updated: ${itemNames}`,
          propertyId: order.propertyId,
        });
      }
    } else {
      await db.insert(notificationsTable).values({
        type: "order_delivered",
        message: `Order #${order.id} for ${property?.name ?? ""} has been delivered`,
        propertyId: order.propertyId,
      });
    }
  } else if (parsed.data.status === "cancelled" && existingOrder.status !== "delivered") {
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
