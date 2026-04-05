import { Router } from "express";
import { eq, desc, count, gte, and } from "drizzle-orm";
import { db, propertiesTable, amenitiesTable, inventoryLogsTable, inventoryLogItemsTable, ordersTable, notificationsTable, thresholdsTable } from "@workspace/db";

const router = Router();

router.get("/dashboard/summary", async (_req, res): Promise<void> => {
  const [{ totalProperties }] = await db.select({ totalProperties: count() }).from(propertiesTable);
  const [{ totalAmenities }] = await db.select({ totalAmenities: count() }).from(amenitiesTable);

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [{ totalChecksToday }] = await db.select({ totalChecksToday: count() }).from(inventoryLogsTable).where(gte(inventoryLogsTable.submittedAt, today));

  const [{ pendingOrders }] = await db.select({ pendingOrders: count() }).from(ordersTable).where(eq(ordersTable.status, "pending"));

  const [{ unreadNotifications }] = await db.select({ unreadNotifications: count() }).from(notificationsTable).where(eq(notificationsTable.read, false));

  const allThresholds = await db.select().from(thresholdsTable);
  const properties = await db.select().from(propertiesTable);

  let lowStockCount = 0;
  for (const property of properties) {
    const thresholds = allThresholds.filter(t => t.propertyId === property.id);
    if (thresholds.length === 0) continue;

    const [latestLog] = await db
      .select()
      .from(inventoryLogsTable)
      .where(eq(inventoryLogsTable.propertyId, property.id))
      .orderBy(desc(inventoryLogsTable.submittedAt))
      .limit(1);

    if (!latestLog) continue;

    const items = await db
      .select()
      .from(inventoryLogItemsTable)
      .where(eq(inventoryLogItemsTable.logId, latestLog.id));

    for (const item of items) {
      const threshold = thresholds.find(t => t.amenityId === item.amenityId);
      if (threshold && item.quantity < threshold.minQuantity) {
        lowStockCount++;
      }
    }
  }

  res.json({
    totalProperties,
    totalAmenities,
    totalChecksToday,
    lowStockCount,
    pendingOrders,
    unreadNotifications,
  });
});

router.get("/dashboard/low-stock", async (_req, res): Promise<void> => {
  const properties = await db.select().from(propertiesTable);
  const amenities = await db.select().from(amenitiesTable);
  const allThresholds = await db.select().from(thresholdsTable);

  const alerts: Array<{
    propertyId: number;
    propertyName: string;
    amenityId: number;
    amenityName: string;
    currentQuantity: number;
    threshold: number;
    lastChecked: Date | null;
    marketplaceItemId: null;
  }> = [];

  for (const property of properties) {
    const thresholds = allThresholds.filter(t => t.propertyId === property.id);
    if (thresholds.length === 0) continue;

    const [latestLog] = await db
      .select()
      .from(inventoryLogsTable)
      .where(eq(inventoryLogsTable.propertyId, property.id))
      .orderBy(desc(inventoryLogsTable.submittedAt))
      .limit(1);

    if (!latestLog) continue;

    const items = await db
      .select()
      .from(inventoryLogItemsTable)
      .where(eq(inventoryLogItemsTable.logId, latestLog.id));

    for (const item of items) {
      const threshold = thresholds.find(t => t.amenityId === item.amenityId);
      if (threshold && item.quantity < threshold.minQuantity) {
        const amenity = amenities.find(a => a.id === item.amenityId);
        alerts.push({
          propertyId: property.id,
          propertyName: property.name,
          amenityId: item.amenityId,
          amenityName: amenity?.name ?? `Amenity #${item.amenityId}`,
          currentQuantity: item.quantity,
          threshold: threshold.minQuantity,
          lastChecked: latestLog.submittedAt,
          marketplaceItemId: null,
        });
      }
    }
  }

  res.json(alerts);
});

export default router;
