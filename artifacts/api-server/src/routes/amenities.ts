import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, amenitiesTable } from "@workspace/db";
import {
  CreateAmenityBody,
  UpdateAmenityBody,
  UpdateAmenityParams,
  DeleteAmenityParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/amenities", async (_req, res): Promise<void> => {
  const amenities = await db.select().from(amenitiesTable).orderBy(amenitiesTable.category, amenitiesTable.name);
  res.json(amenities);
});

router.post("/amenities", async (req, res): Promise<void> => {
  const parsed = CreateAmenityBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [amenity] = await db.insert(amenitiesTable).values(parsed.data).returning();
  res.status(201).json(amenity);
});

router.put("/amenities/:id", async (req, res): Promise<void> => {
  const params = UpdateAmenityParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateAmenityBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [amenity] = await db.update(amenitiesTable).set(parsed.data).where(eq(amenitiesTable.id, params.data.id)).returning();
  if (!amenity) {
    res.status(404).json({ error: "Amenity not found" });
    return;
  }
  res.json(amenity);
});

router.delete("/amenities/:id", async (req, res): Promise<void> => {
  const params = DeleteAmenityParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deleted] = await db.delete(amenitiesTable).where(eq(amenitiesTable.id, params.data.id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Amenity not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
