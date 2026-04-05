import { Router } from "express";
import { eq, desc } from "drizzle-orm";
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import {
  db,
  adminUsersTable,
  managerInvitationsTable,
  cleanersTable,
  propertiesTable,
  amenitiesTable,
  inventoryLogsTable,
  inventoryLogItemsTable,
  thresholdsTable,
} from "@workspace/db";
import { UpdateAdminProfileBody } from "@workspace/api-zod";
import { z } from "zod";

const router = Router();

function requireAdmin(req: any, res: any, next: any) {
  if (!(req.session as any).adminId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  next();
}

// --- Invitations ---

router.get("/admin/invitations", requireAdmin, async (req, res): Promise<void> => {
  const invitations = await db.select().from(managerInvitationsTable).orderBy(desc(managerInvitationsTable.createdAt));
  res.json(invitations.map(i => ({
    id: i.id,
    email: i.email,
    token: i.token,
    role: i.role ?? "manager",
    used: i.used,
    createdAt: i.createdAt,
    usedAt: i.usedAt ?? null,
  })));
});

const CreateInvitationBody = z.object({
  email: z.string().email(),
  role: z.enum(["manager", "cleaner"]).default("manager"),
});

router.post("/admin/invitations", requireAdmin, async (req, res): Promise<void> => {
  const parsed = CreateInvitationBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const token = randomBytes(32).toString("hex");
  const [invite] = await db.insert(managerInvitationsTable).values({
    email: parsed.data.email,
    token,
    role: parsed.data.role,
  }).returning();
  res.status(201).json({
    id: invite.id,
    email: invite.email,
    token: invite.token,
    role: invite.role ?? "manager",
    used: invite.used,
    createdAt: invite.createdAt,
    usedAt: invite.usedAt ?? null,
  });
});

router.delete("/admin/invitations/:id", requireAdmin, async (req, res): Promise<void> => {
  const id = parseInt(req.params.id as string, 10);
  if (isNaN(id)) {
    res.status(400).json({ error: "Invalid id" });
    return;
  }
  await db.delete(managerInvitationsTable).where(eq(managerInvitationsTable.id, id));
  res.sendStatus(204);
});

// --- Admin Profile ---

router.put("/admin/profile", requireAdmin, async (req, res): Promise<void> => {
  const parsed = UpdateAdminProfileBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const adminId = (req.session as any).adminId;
  const [admin] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.id, adminId));
  if (!admin) {
    res.status(404).json({ error: "Admin not found" });
    return;
  }
  const passwordValid = await bcrypt.compare(parsed.data.currentPassword, admin.passwordHash);
  if (!passwordValid) {
    res.status(401).json({ error: "Current password is incorrect" });
    return;
  }
  const updates: Record<string, any> = {};
  if (parsed.data.username) updates.username = parsed.data.username;
  if (parsed.data.email) updates.email = parsed.data.email;
  if (parsed.data.newPassword) {
    updates.passwordHash = await bcrypt.hash(parsed.data.newPassword, 12);
  }
  const [updated] = await db.update(adminUsersTable).set(updates).where(eq(adminUsersTable.id, adminId)).returning();
  res.json({ id: updated.id, username: updated.username, email: updated.email, createdAt: updated.createdAt });
});

// --- Inventory Overview ---

router.get("/admin/inventory-overview", requireAdmin, async (req, res): Promise<void> => {
  const properties = await db.select().from(propertiesTable).orderBy(propertiesTable.name);
  const amenities = await db.select().from(amenitiesTable);
  const thresholds = await db.select().from(thresholdsTable);

  // Get the latest inventory log per property
  const latestLogs = await db
    .select()
    .from(inventoryLogsTable)
    .orderBy(desc(inventoryLogsTable.submittedAt));

  // Get all log items for all logs
  const allItems = await db.select().from(inventoryLogItemsTable);

  const result = properties.map(property => {
    // Most recent log for this property
    const recentLog = latestLogs.find(l => l.propertyId === property.id);
    const logItems = recentLog ? allItems.filter(i => i.logId === recentLog.id) : [];
    const propertyThresholds = thresholds.filter(t => t.propertyId === property.id);

    // Only show amenities that have been explicitly added to this property
    const assignedAmenities = amenities.filter(a => propertyThresholds.some(t => t.amenityId === a.id));
    const stockItems = assignedAmenities.map(amenity => {
      const logItem = logItems.find(i => i.amenityId === amenity.id);
      const threshold = propertyThresholds.find(t => t.amenityId === amenity.id);
      const minQty = threshold?.minQuantity ?? 2;
      const qty = logItem?.quantity ?? null;

      let status: "ok" | "low" | "critical" | "unchecked" = "unchecked";
      if (qty !== null) {
        if (qty === 0) status = "critical";
        else if (qty < minQty) status = "low";
        else status = "ok";
      }

      return {
        amenityId: amenity.id,
        amenityName: amenity.name,
        unit: amenity.unit,
        category: amenity.category,
        quantity: qty,
        threshold: minQty,
        status,
      };
    });

    const statuses = stockItems.map(s => s.status);
    let overallStatus: "ok" | "low" | "critical" | "unchecked" = "unchecked";
    if (statuses.includes("critical")) overallStatus = "critical";
    else if (statuses.includes("low")) overallStatus = "low";
    else if (statuses.every(s => s === "ok")) overallStatus = "ok";

    return {
      propertyId: property.id,
      propertyName: property.name,
      propertyAddress: property.address,
      lastChecked: recentLog?.submittedAt ?? null,
      checkedBy: recentLog?.cleanerName ?? null,
      stockItems,
      overallStatus,
    };
  });

  res.json(result);
});

// --- Cleaners ---

router.get("/admin/cleaners", requireAdmin, async (req, res): Promise<void> => {
  const cleaners = await db.select().from(cleanersTable).orderBy(desc(cleanersTable.createdAt));
  res.json(cleaners.map(c => ({
    id: c.id,
    name: c.name,
    username: c.username,
    email: c.email ?? null,
    createdAt: c.createdAt,
  })));
});

export default router;
