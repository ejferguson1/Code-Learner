import { Router } from "express";
import { eq } from "drizzle-orm";
import { randomBytes } from "crypto";
import bcrypt from "bcryptjs";
import { db, adminUsersTable, managerInvitationsTable } from "@workspace/db";
import { CreateInvitationBody, DeleteInvitationParams, UpdateAdminProfileBody } from "@workspace/api-zod";

const router = Router();

function requireAdmin(req: any, res: any, next: any) {
  if (!(req.session as any).adminId) {
    res.status(401).json({ error: "Not authenticated" });
    return;
  }
  next();
}

router.get("/admin/invitations", requireAdmin, async (req, res): Promise<void> => {
  const invitations = await db.select().from(managerInvitationsTable).orderBy(managerInvitationsTable.createdAt);
  res.json(invitations.map(i => ({
    id: i.id,
    email: i.email,
    token: i.token,
    used: i.used,
    createdAt: i.createdAt,
    usedAt: i.usedAt ?? null,
  })));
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
  }).returning();
  res.status(201).json({
    id: invite.id,
    email: invite.email,
    token: invite.token,
    used: invite.used,
    createdAt: invite.createdAt,
    usedAt: invite.usedAt ?? null,
  });
});

router.delete("/admin/invitations/:id", requireAdmin, async (req, res): Promise<void> => {
  const params = DeleteInvitationParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(managerInvitationsTable).where(eq(managerInvitationsTable.id, params.data.id));
  res.sendStatus(204);
});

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

export default router;
