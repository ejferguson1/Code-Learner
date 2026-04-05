import { pgTable, text, serial, integer, timestamp } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { propertiesTable } from "./properties";

export const inventoryLogsTable = pgTable("inventory_logs", {
  id: serial("id").primaryKey(),
  propertyId: integer("property_id").notNull().references(() => propertiesTable.id, { onDelete: "cascade" }),
  cleanerName: text("cleaner_name").notNull(),
  submittedAt: timestamp("submitted_at", { withTimezone: true }).notNull().defaultNow(),
});

export const inventoryLogItemsTable = pgTable("inventory_log_items", {
  id: serial("id").primaryKey(),
  logId: integer("log_id").notNull().references(() => inventoryLogsTable.id, { onDelete: "cascade" }),
  amenityId: integer("amenity_id").notNull(),
  quantity: integer("quantity").notNull(),
});

export const insertInventoryLogSchema = createInsertSchema(inventoryLogsTable).omit({ id: true, submittedAt: true });
export type InsertInventoryLog = z.infer<typeof insertInventoryLogSchema>;
export type InventoryLog = typeof inventoryLogsTable.$inferSelect;
export type InventoryLogItem = typeof inventoryLogItemsTable.$inferSelect;
