import { pgTable, text, serial } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const amenitiesTable = pgTable("amenities", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  unit: text("unit").notNull(),
  category: text("category").notNull(),
});

export const insertAmenitySchema = createInsertSchema(amenitiesTable).omit({ id: true });
export type InsertAmenity = z.infer<typeof insertAmenitySchema>;
export type Amenity = typeof amenitiesTable.$inferSelect;
