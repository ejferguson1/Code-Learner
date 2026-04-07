import { eq, sql, like } from "drizzle-orm";
import {
  db, invoicesTable, invoiceItemsTable, propertiesTable,
  marketplaceItemsTable, notificationsTable, amenitiesTable,
  inventoryLogsTable, inventoryLogItemsTable, ordersTable,
} from "@workspace/db";
import { logger } from "./logger";

export async function markInvoicePaid(invoiceId: number): Promise<void> {
  const [invoice] = await db.select().from(invoicesTable).where(eq(invoicesTable.id, invoiceId));
  if (!invoice) { logger.warn({ invoiceId }, "markInvoicePaid: invoice not found"); return; }
  if (invoice.status === "paid") { logger.info({ invoiceId }, "markInvoicePaid: already paid — skipping"); return; }

  await db.update(invoicesTable).set({ status: "paid" }).where(eq(invoicesTable.id, invoiceId));
  logger.info({ invoiceId }, "Invoice marked as paid");

  // If this invoice is linked to an order, inventory was already handled when the order was
  // marked as delivered. No further stock or inventory-log changes are needed here.
  const orderLinkMatch = invoice.notes?.match(/\[order:(\d+)\]/);
  if (orderLinkMatch) {
    logger.info({ invoiceId, orderId: orderLinkMatch[1] }, "Invoice linked to order — skipping inventory update (handled at delivery)");
    return;
  }

  // Standalone invoice (no linked order) — apply stock/inventory updates now.
  const [prop] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, invoice.propertyId));

  const invoiceItems = await db.select().from(invoiceItemsTable).where(eq(invoiceItemsTable.invoiceId, invoiceId));
  const deliveryItems: Array<{ amenityId: number; quantity: number }> = [];

  for (const item of invoiceItems) {
    if (!item.marketplaceItemId) continue;
    const [mItem] = await db.select().from(marketplaceItemsTable).where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
    if (!mItem) continue;

    if (mItem.stockQuantity !== null) {
      const newStock = Math.max(0, mItem.stockQuantity - item.qty);
      const newPending = Math.max(0, (mItem.pendingQuantity ?? 0) - item.qty);
      await db.update(marketplaceItemsTable)
        .set({ stockQuantity: newStock, pendingQuantity: newPending })
        .where(eq(marketplaceItemsTable.id, item.marketplaceItemId));
    }

    if (mItem.amenityId) {
      deliveryItems.push({ amenityId: mItem.amenityId, quantity: item.qty });
    }
  }

  if (deliveryItems.length > 0 && prop) {
    const [latestLog] = await db.select()
      .from(inventoryLogsTable)
      .where(eq(inventoryLogsTable.propertyId, invoice.propertyId))
      .orderBy(sql`submitted_at DESC`)
      .limit(1);

    const currentInventory: Record<number, number> = {};
    if (latestLog) {
      const currentItems = await db.select().from(inventoryLogItemsTable).where(eq(inventoryLogItemsTable.logId, latestLog.id));
      for (const ci of currentItems) currentInventory[ci.amenityId] = ci.quantity;
    }

    const allAmenityIds = new Set([...Object.keys(currentInventory).map(Number), ...deliveryItems.map(d => d.amenityId)]);
    const mergedItems: Array<{ amenityId: number; quantity: number }> = [];
    for (const aId of allAmenityIds) {
      const existing = currentInventory[aId] ?? 0;
      const delivered = deliveryItems.find(d => d.amenityId === aId)?.quantity ?? 0;
      mergedItems.push({ amenityId: aId, quantity: existing + delivered });
    }

    const allAmenities = await db.select().from(amenitiesTable);
    const itemNames = deliveryItems
      .map(d => { const a = allAmenities.find(a => a.id === d.amenityId); return a ? `${d.quantity}× ${a.name}` : null; })
      .filter(Boolean).join(", ");

    const [newLog] = await db.insert(inventoryLogsTable)
      .values({ propertyId: invoice.propertyId, cleanerName: `Restock (Invoice #${invoiceId})` })
      .returning();
    await db.insert(inventoryLogItemsTable).values(mergedItems.map(i => ({ logId: newLog.id, amenityId: i.amenityId, quantity: i.quantity })));

    await db.insert(notificationsTable).values({
      type: "order_delivered",
      message: `Restock for ${prop.name} marked as paid. Inventory updated: ${itemNames}`,
      propertyId: invoice.propertyId,
    });
  }
}
