import { Router } from "express";
import { eq } from "drizzle-orm";
import bcrypt from "bcryptjs";
import { db, adminUsersTable, managerInvitationsTable, cleanersTable } from "@workspace/db";
import { AdminLoginBody } from "@workspace/api-zod";
import { z } from "zod";

const router = Router();

// --- Admin Auth ---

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

// --- Invitation Verify (supports both manager and cleaner invites) ---

router.get("/invitations/verify/:token", async (req, res): Promise<void> => {
  const token = req.params.token as string;
  const [invite] = await db.select().from(managerInvitationsTable).where(eq(managerInvitationsTable.token, token));
  if (!invite) {
    res.json({ valid: false, email: null, role: null });
    return;
  }
  res.json({ valid: true, email: invite.email, role: invite.role ?? "manager" });
  if (!invite.used) {
    await db.update(managerInvitationsTable)
      .set({ used: true, usedAt: new Date() })
      .where(eq(managerInvitationsTable.id, invite.id));
  }
});

// --- Cleaner Auth ---

const CleanerRegisterBody = z.object({
  token: z.string(),
  name: z.string().min(1),
  username: z.string().min(2),
  password: z.string().min(6),
  email: z.string().email().optional(),
});

const CleanerLoginBody = z.object({
  username: z.string(),
  password: z.string(),
});

router.post("/auth/cleaner/register", async (req, res): Promise<void> => {
  const parsed = CleanerRegisterBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }
  const { token, name, username, password, email } = parsed.data;

  // Verify invite token
  const [invite] = await db.select().from(managerInvitationsTable).where(eq(managerInvitationsTable.token, token));
  if (!invite || invite.role !== "cleaner") {
    res.status(400).json({ error: "Invalid or expired cleaner invite token." });
    return;
  }

  // Check username availability
  const [existing] = await db.select().from(cleanersTable).where(eq(cleanersTable.username, username));
  if (existing) {
    res.status(409).json({ error: "Username already taken. Please choose another." });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const [cleaner] = await db.insert(cleanersTable).values({
    name,
    username,
    email: email ?? null,
    passwordHash,
    inviteId: invite.id,
  }).returning();

  // Mark invite as used
  if (!invite.used) {
    await db.update(managerInvitationsTable)
      .set({ used: true, usedAt: new Date() })
      .where(eq(managerInvitationsTable.id, invite.id));
  }

  res.status(201).json({
    id: cleaner.id,
    name: cleaner.name,
    username: cleaner.username,
    email: cleaner.email ?? null,
    createdAt: cleaner.createdAt,
  });
});

router.post("/auth/cleaner/login", async (req, res): Promise<void> => {
  const parsed = CleanerLoginBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ success: false, message: "Invalid request", cleaner: null });
    return;
  }
  const { username, password } = parsed.data;
  const [cleaner] = await db.select().from(cleanersTable).where(eq(cleanersTable.username, username));
  if (!cleaner) {
    res.status(401).json({ success: false, message: "Invalid username or password", cleaner: null });
    return;
  }
  const valid = await bcrypt.compare(password, cleaner.passwordHash);
  if (!valid) {
    res.status(401).json({ success: false, message: "Invalid username or password", cleaner: null });
    return;
  }
  res.json({
    success: true,
    message: "Logged in",
    cleaner: { id: cleaner.id, name: cleaner.name, username: cleaner.username, email: cleaner.email ?? null, createdAt: cleaner.createdAt },
  });
});

export default router;
