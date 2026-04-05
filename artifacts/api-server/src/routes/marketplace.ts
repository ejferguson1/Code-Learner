import { Router } from "express";
import { eq } from "drizzle-orm";
import { db, marketplaceItemsTable } from "@workspace/db";
import {
  CreateMarketplaceItemBody,
  UpdateMarketplaceItemBody,
  UpdateMarketplaceItemParams,
  DeleteMarketplaceItemParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/marketplace", async (_req, res): Promise<void> => {
  const items = await db.select().from(marketplaceItemsTable).orderBy(marketplaceItemsTable.category, marketplaceItemsTable.name);
  res.json(items.map(i => ({
    id: i.id,
    name: i.name,
    description: i.description,
    price: parseFloat(i.price as unknown as string),
    unit: i.unit,
    category: i.category,
    inStock: i.inStock,
    amenityId: i.amenityId ?? null,
  })));
});

router.post("/marketplace", async (req, res): Promise<void> => {
  const parsed = CreateMarketplaceItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [item] = await db.insert(marketplaceItemsTable).values({
    ...parsed.data,
    price: String(parsed.data.price),
  }).returning();
  res.status(201).json({
    id: item.id,
    name: item.name,
    description: item.description,
    price: parseFloat(item.price as unknown as string),
    unit: item.unit,
    category: item.category,
    inStock: item.inStock,
    amenityId: item.amenityId ?? null,
  });
});

router.put("/marketplace/:id", async (req, res): Promise<void> => {
  const params = UpdateMarketplaceItemParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const parsed = UpdateMarketplaceItemBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const [item] = await db.update(marketplaceItemsTable).set({
    ...parsed.data,
    price: parsed.data.price !== undefined ? String(parsed.data.price) : undefined,
  }).where(eq(marketplaceItemsTable.id, params.data.id)).returning();
  if (!item) {
    res.status(404).json({ error: "Item not found" });
    return;
  }
  res.json({
    id: item.id,
    name: item.name,
    description: item.description,
    price: parseFloat(item.price as unknown as string),
    unit: item.unit,
    category: item.category,
    inStock: item.inStock,
    amenityId: item.amenityId ?? null,
  });
});

router.delete("/marketplace/:id", async (req, res): Promise<void> => {
  const params = DeleteMarketplaceItemParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  const [deleted] = await db.delete(marketplaceItemsTable).where(eq(marketplaceItemsTable.id, params.data.id)).returning();
  if (!deleted) {
    res.status(404).json({ error: "Item not found" });
    return;
  }
  res.sendStatus(204);
});

export default router;
