import { pgTable, serial, integer, unique } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { propertiesTable } from "./properties";
import { amenitiesTable } from "./amenities";

export const thresholdsTable = pgTable("thresholds", {
  id: serial("id").primaryKey(),
  propertyId: integer("property_id").notNull().references(() => propertiesTable.id, { onDelete: "cascade" }),
  amenityId: integer("amenity_id").notNull().references(() => amenitiesTable.id, { onDelete: "cascade" }),
  minQuantity: integer("min_quantity").notNull().default(2),
}, (t) => [unique().on(t.propertyId, t.amenityId)]);

export const insertThresholdSchema = createInsertSchema(thresholdsTable).omit({ id: true });
export type InsertThreshold = z.infer<typeof insertThresholdSchema>;
export type Threshold = typeof thresholdsTable.$inferSelect;
