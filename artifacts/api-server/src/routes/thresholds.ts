import { Router } from "express";
import { eq, and } from "drizzle-orm";
import { db, thresholdsTable, amenitiesTable } from "@workspace/db";
import {
  ListThresholdsQueryParams,
  UpsertThresholdBody,
  DeleteThresholdParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/thresholds", async (req, res): Promise<void> => {
  const params = ListThresholdsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  let query = db
    .select({
      id: thresholdsTable.id,
      propertyId: thresholdsTable.propertyId,
      amenityId: thresholdsTable.amenityId,
      amenityName: amenitiesTable.name,
      minQuantity: thresholdsTable.minQuantity,
    })
    .from(thresholdsTable)
    .innerJoin(amenitiesTable, eq(thresholdsTable.amenityId, amenitiesTable.id));

  const results = params.data.propertyId
    ? await query.where(eq(thresholdsTable.propertyId, params.data.propertyId))
    : await query;

  res.json(results);
});

router.post("/thresholds", async (req, res): Promise<void> => {
  const parsed = UpsertThresholdBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const existing = await db
    .select()
    .from(thresholdsTable)
    .where(and(
      eq(thresholdsTable.propertyId, parsed.data.propertyId),
      eq(thresholdsTable.amenityId, parsed.data.amenityId),
    ));

  let threshold;
  if (existing.length > 0) {
    [threshold] = await db
      .update(thresholdsTable)
      .set({ minQuantity: parsed.data.minQuantity })
      .where(eq(thresholdsTable.id, existing[0].id))
      .returning();
  } else {
    [threshold] = await db.insert(thresholdsTable).values(parsed.data).returning();
  }

  const [amenity] = await db.select().from(amenitiesTable).where(eq(amenitiesTable.id, threshold.amenityId));

  res.json({
    id: threshold.id,
    propertyId: threshold.propertyId,
    amenityId: threshold.amenityId,
    amenityName: amenity?.name ?? "",
    minQuantity: threshold.minQuantity,
  });
});

router.delete("/thresholds/:id", async (req, res): Promise<void> => {
  const params = DeleteThresholdParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deleted] = await db.delete(thresholdsTable).where(eq(thresholdsTable.id, params.data.id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Threshold not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
