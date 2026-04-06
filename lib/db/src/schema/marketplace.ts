import { pgTable, text, serial, integer, boolean, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const marketplaceItemsTable = pgTable("marketplace_items", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  description: text("description").notNull(),
  price: numeric("price", { precision: 10, scale: 2 }).notNull(),
  unit: text("unit").notNull(),
  category: text("category").notNull(),
  inStock: boolean("in_stock").notNull().default(true),
  amenityId: integer("amenity_id"),
  stockQuantity: integer("stock_quantity"),
  pendingQuantity: integer("pending_quantity").notNull().default(0),
});

export const insertMarketplaceItemSchema = createInsertSchema(marketplaceItemsTable).omit({ id: true });
export type InsertMarketplaceItem = z.infer<typeof insertMarketplaceItemSchema>;
export type MarketplaceItem = typeof marketplaceItemsTable.$inferSelect;
