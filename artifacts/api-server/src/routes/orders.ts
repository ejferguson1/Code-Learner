import { Router } from "express";
import { eq, sql } from "drizzle-orm";
import { db, ordersTable, orderItemsTable, marketplaceItemsTable, propertiesTable, notificationsTable } from "@workspace/db";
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
  const itemsWithPrices: Array<{ marketplaceItemId: number; quantity: number; unitPrice: number; itemName: string }> = [];

  for (const item of parsed.data.items) {
    const [mItem] = await db.select().from(marketplaceItemsTable).where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
    if (!mItem) {
      res.status(404).json({ error: `Marketplace item ${item.marketplaceItemId} not found` });
      return;
    }
    const unitPrice = parseFloat(mItem.price as unknown as string);
    totalPrice += unitPrice * item.quantity;
    itemsWithPrices.push({ marketplaceItemId: item.marketplaceItemId, quantity: item.quantity, unitPrice, itemName: mItem.name });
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

  const itemNames = itemsWithPrices.map(i => i.itemName).join(", ");
  await db.insert(notificationsTable).values({
    type: "order_placed",
    message: `New order placed for ${property.name}: ${itemNames} (Total: $${totalPrice.toFixed(2)})`,
    propertyId: parsed.data.propertyId,
  });

  res.status(201).json(await buildOrderResponse(order, property.name));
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

  const [order] = await db
    .update(ordersTable)
    .set({ status: parsed.data.status })
    .where(eq(ordersTable.id, params.data.id))
    .returning();

  if (!order) {
    res.status(404).json({ error: "Order not found" });
    return;
  }

  const [property] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, order.propertyId));

  if (parsed.data.status === "confirmed" || parsed.data.status === "delivered") {
    await db.insert(notificationsTable).values({
      type: parsed.data.status === "confirmed" ? "order_confirmed" : "order_delivered",
      message: `Order #${order.id} for ${property?.name ?? ""} has been ${parsed.data.status}`,
      propertyId: order.propertyId,
    });
  }

  res.json(await buildOrderResponse(order, property?.name ?? ""));
});

export default router;
