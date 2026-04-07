import { Router } from "express";
import { eq, desc, and, sql } from "drizzle-orm";
import { db, inventoryLogsTable, inventoryLogItemsTable, amenitiesTable, propertiesTable, thresholdsTable, notificationsTable } from "@workspace/db";
import {
  ListInventoryLogsQueryParams,
  SubmitInventoryBody,
} from "@workspace/api-zod";

const router = Router();

router.get("/inventory", async (req, res): Promise<void> => {
  const params = ListInventoryLogsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const logs = await db
    .select({
      id: inventoryLogsTable.id,
      propertyId: inventoryLogsTable.propertyId,
      propertyName: propertiesTable.name,
      cleanerName: inventoryLogsTable.cleanerName,
      submittedAt: inventoryLogsTable.submittedAt,
    })
    .from(inventoryLogsTable)
    .innerJoin(propertiesTable, eq(inventoryLogsTable.propertyId, propertiesTable.id))
    .where(params.data.propertyId ? eq(inventoryLogsTable.propertyId, params.data.propertyId) : sql`1=1`)
    .orderBy(desc(inventoryLogsTable.submittedAt))
    .limit(params.data.limit ?? 50);

  const result = await Promise.all(logs.map(async (log) => {
    const items = await db
      .select({
        amenityId: inventoryLogItemsTable.amenityId,
        amenityName: amenitiesTable.name,
        quantity: inventoryLogItemsTable.quantity,
        unit: amenitiesTable.unit,
        logId: inventoryLogItemsTable.logId,
      })
      .from(inventoryLogItemsTable)
      .innerJoin(amenitiesTable, eq(inventoryLogItemsTable.amenityId, amenitiesTable.id))
      .where(eq(inventoryLogItemsTable.logId, log.id));

    const thresholds = await db
      .select()
      .from(thresholdsTable)
      .where(eq(thresholdsTable.propertyId, log.propertyId));

    return {
      ...log,
      items: items.map(item => {
        const threshold = thresholds.find(t => t.amenityId === item.amenityId);
        return {
          amenityId: item.amenityId,
          amenityName: item.amenityName,
          quantity: item.quantity,
          unit: item.unit,
          belowThreshold: threshold ? item.quantity < threshold.minQuantity : false,
          threshold: threshold?.minQuantity ?? null,
        };
      }),
    };
  }));

  res.json(result);
});

router.post("/inventory", async (req, res): Promise<void> => {
  const parsed = SubmitInventoryBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const [property] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, parsed.data.propertyId));
  if (!property) {
    res.status(404).json({ error: "Property not found" });
    return;
  }

  const [log] = await db.insert(inventoryLogsTable).values({
    propertyId: parsed.data.propertyId,
    cleanerName: parsed.data.cleanerName,
  }).returning();

  if (parsed.data.items.length > 0) {
    await db.insert(inventoryLogItemsTable).values(
      parsed.data.items.map(item => ({
        logId: log.id,
        amenityId: item.amenityId,
        quantity: item.quantity,
      }))
    );
  }

  const thresholds = await db.select().from(thresholdsTable).where(eq(thresholdsTable.propertyId, parsed.data.propertyId));
  const amenities = await db.select().from(amenitiesTable);

  const lowStockItems: string[] = [];
  let alertsTriggered = 0;

  for (const item of parsed.data.items) {
    const threshold = thresholds.find(t => t.amenityId === item.amenityId);
    if (threshold && item.quantity < threshold.minQuantity) {
      const amenity = amenities.find(a => a.id === item.amenityId);
      const amenityName = amenity?.name ?? `Amenity #${item.amenityId}`;
      lowStockItems.push(amenityName);
      alertsTriggered++;

      await db.insert(notificationsTable).values({
        type: "low_stock",
        message: `Low stock alert: ${amenityName} at ${property.name} is below minimum (${item.quantity} remaining, min: ${threshold.minQuantity})`,
        propertyId: parsed.data.propertyId,
      });
    }
  }

  const fullItems = await db
    .select({
      amenityId: inventoryLogItemsTable.amenityId,
      amenityName: amenitiesTable.name,
      quantity: inventoryLogItemsTable.quantity,
      unit: amenitiesTable.unit,
    })
    .from(inventoryLogItemsTable)
    .innerJoin(amenitiesTable, eq(inventoryLogItemsTable.amenityId, amenitiesTable.id))
    .where(eq(inventoryLogItemsTable.logId, log.id));

  const responseLog = {
    id: log.id,
    propertyId: log.propertyId,
    propertyName: property.name,
    cleanerName: log.cleanerName,
    submittedAt: log.submittedAt,
    items: fullItems.map(item => {
      const threshold = thresholds.find(t => t.amenityId === item.amenityId);
      return {
        amenityId: item.amenityId,
        amenityName: item.amenityName,
        quantity: item.quantity,
        unit: item.unit,
        belowThreshold: threshold ? item.quantity < threshold.minQuantity : false,
        threshold: threshold?.minQuantity ?? null,
      };
    }),
  };

  res.status(201).json({
    log: responseLog,
    alertsTriggered,
    lowStockItems,
  });
});

router.get("/inventory/property/:propertyId/latest", async (req, res): Promise<void> => {
  const propertyId = parseInt(req.params.propertyId);
  if (isNaN(propertyId)) {
    res.status(400).json({ error: "Invalid property ID" });
    return;
  }

  const [property] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, propertyId));
  if (!property) {
    res.status(404).json({ error: "Property not found" });
    return;
  }

  const thresholds = await db.select().from(thresholdsTable).where(eq(thresholdsTable.propertyId, propertyId));
  const allAmenities = await db.select().from(amenitiesTable);

  const [latestLog] = await db
    .select()
    .from(inventoryLogsTable)
    .where(eq(inventoryLogsTable.propertyId, propertyId))
    .orderBy(desc(inventoryLogsTable.submittedAt))
    .limit(1);

  let latestItems: { amenityId: number; quantity: number }[] = [];
  if (latestLog) {
    latestItems = await db
      .select({ amenityId: inventoryLogItemsTable.amenityId, quantity: inventoryLogItemsTable.quantity })
      .from(inventoryLogItemsTable)
      .where(eq(inventoryLogItemsTable.logId, latestLog.id));
  }

  const latestMap = Object.fromEntries(latestItems.map(i => [i.amenityId, i.quantity]));

  const items = thresholds.map(t => {
    const amenity = allAmenities.find(a => a.id === t.amenityId);
    const currentQuantity = latestMap[t.amenityId] ?? null;
    return {
      amenityId: t.amenityId,
      amenityName: amenity?.name ?? "",
      unit: amenity?.unit ?? "",
      category: amenity?.category ?? "Other",
      currentQuantity,
      minQuantity: t.minQuantity,
      belowThreshold: currentQuantity !== null ? currentQuantity < t.minQuantity : false,
    };
  });

  res.json({
    propertyId: property.id,
    propertyName: property.name,
    lastChecked: latestLog?.submittedAt ?? null,
    cleanerName: latestLog?.cleanerName ?? null,
    items,
  });
});

router.get("/inventory/latest", async (_req, res): Promise<void> => {
  const properties = await db.select().from(propertiesTable);
  const amenities = await db.select().from(amenitiesTable);

  const result = await Promise.all(properties.map(async (property) => {
    const [latestLog] = await db
      .select()
      .from(inventoryLogsTable)
      .where(eq(inventoryLogsTable.propertyId, property.id))
      .orderBy(desc(inventoryLogsTable.submittedAt))
      .limit(1);

    if (!latestLog) {
      return {
        propertyId: property.id,
        propertyName: property.name,
        lastChecked: null,
        cleanerName: null,
        items: [],
      };
    }

    const items = await db
      .select({
        amenityId: inventoryLogItemsTable.amenityId,
        amenityName: amenitiesTable.name,
        quantity: inventoryLogItemsTable.quantity,
        unit: amenitiesTable.unit,
      })
      .from(inventoryLogItemsTable)
      .innerJoin(amenitiesTable, eq(inventoryLogItemsTable.amenityId, amenitiesTable.id))
      .where(eq(inventoryLogItemsTable.logId, latestLog.id));

    const thresholds = await db.select().from(thresholdsTable).where(eq(thresholdsTable.propertyId, property.id));

    return {
      propertyId: property.id,
      propertyName: property.name,
      lastChecked: latestLog.submittedAt,
      cleanerName: latestLog.cleanerName,
      items: items.map(item => {
        const threshold = thresholds.find(t => t.amenityId === item.amenityId);
        return {
          amenityId: item.amenityId,
          amenityName: item.amenityName,
          quantity: item.quantity,
          unit: item.unit,
          belowThreshold: threshold ? item.quantity < threshold.minQuantity : false,
          threshold: threshold?.minQuantity ?? null,
        };
      }),
    };
  }));

  res.json(result);
});

export default router;
