import { Router } from "express";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, adminUsersTable, managerInvitationsTable } from "@workspace/db";
import { AdminLoginBody } from "@workspace/api-zod";

const router = Router();

router.post("/auth/admin/login", async (req, res): Promise<void> => {
  const parsed = AdminLoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: "Invalid request body", user: null });
    return;
  }
  const { username, password } = parsed.data;
  const [admin] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.username, username));
  if (!admin) {
    res.status(401).json({ success: false, message: "Invalid username or password", user: null });
    return;
  }
  const valid = await bcrypt.compare(password, admin.passwordHash);
  if (!valid) {
    res.status(401).json({ success: false, message: "Invalid username or password", user: null });
    return;
  }
  (req.session as any).adminId = admin.id;
  await new Promise<void>((resolve, reject) => req.session.save(err => err ? reject(err) : resolve()));
  res.json({
    success: true,
    message: "Logged in",
    user: { id: admin.id, username: admin.username, email: admin.email, createdAt: admin.createdAt },
  });
});

router.post("/auth/logout", (req, res): void => {
  req.session.destroy(() => {
    res.clearCookie("connect.sid");
    res.json({ message: "Logged out" });
  });
});

router.get("/auth/me", async (req, res): Promise<void> => {
  const adminId = (req.session as any).adminId;
  if (!adminId) {
    res.json({ authenticated: false, user: null });
    return;
  }
  const [admin] = await db.select().from(adminUsersTable).where(eq(adminUsersTable.id, adminId));
  if (!admin) {
    res.json({ authenticated: false, user: null });
    return;
  }
  res.json({
    authenticated: true,
    user: { id: admin.id, username: admin.username, email: admin.email, createdAt: admin.createdAt },
  });
});

router.get("/invitations/verify/:token", async (req, res): Promise<void> => {
  const token = req.params.token as string;
  const [invite] = await db.select().from(managerInvitationsTable).where(eq(managerInvitationsTable.token, token));
  if (!invite) {
    res.json({ valid: false, email: null });
    return;
  }
  res.json({ valid: true, email: invite.email });
  if (!invite.used) {
    await db.update(managerInvitationsTable)
      .set({ used: true, usedAt: new Date() })
      .where(eq(managerInvitationsTable.id, invite.id));
  }
});

export default router;
