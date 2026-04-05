import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, propertiesTable } from "@workspace/db";
import {
  CreatePropertyBody,
  UpdatePropertyBody,
  GetPropertyParams,
  UpdatePropertyParams,
  DeletePropertyParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/properties", async (req, res): Promise<void> => {
  const properties = await db.select().from(propertiesTable).orderBy(propertiesTable.name);
  res.json(properties.map(p => ({
    id: p.id,
    name: p.name,
    address: p.address,
    managerName: p.managerName,
    managerEmail: p.managerEmail,
    createdAt: p.createdAt,
  })));
});

router.post("/properties", async (req, res): Promise<void> => {
  const parsed = CreatePropertyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [property] = await db.insert(propertiesTable).values({
    name: parsed.data.name,
    address: parsed.data.address,
    managerName: parsed.data.managerName ?? null,
    managerEmail: parsed.data.managerEmail ?? null,
  }).returning();
  res.status(201).json({
    id: property.id,
    name: property.name,
    address: property.address,
    managerName: property.managerName ?? null,
    managerEmail: property.managerEmail ?? null,
    createdAt: property.createdAt,
  });
});

router.get("/properties/:id", async (req, res): Promise<void> => {
  const params = GetPropertyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [property] = await db.select().from(propertiesTable).where(eq(propertiesTable.id, params.data.id));
  if (!property) {
    res.status(404).json({ error: "Property not found" });
    return;
  }
  res.json({
    id: property.id,
    name: property.name,
    address: property.address,
    managerName: property.managerName,
    managerEmail: property.managerEmail,
    createdAt: property.createdAt,
  });
});

router.put("/properties/:id", async (req, res): Promise<void> => {
  const params = UpdatePropertyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdatePropertyBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [property] = await db.update(propertiesTable).set(parsed.data).where(eq(propertiesTable.id, params.data.id)).returning();
  if (!property) {
    res.status(404).json({ error: "Property not found" });
    return;
  }
  res.json({
    id: property.id,
    name: property.name,
    address: property.address,
    managerName: property.managerName,
    managerEmail: property.managerEmail,
    createdAt: property.createdAt,
  });
});

router.delete("/properties/:id", async (req, res): Promise<void> => {
  const params = DeletePropertyParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deleted] = await db.delete(propertiesTable).where(eq(propertiesTable.id, params.data.id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Property not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
