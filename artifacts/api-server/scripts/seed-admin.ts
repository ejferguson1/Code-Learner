import bcrypt from "bcryptjs";
import { db, adminUsersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

async function seedAdmin() {
  const hash = await bcrypt.hash("Squirt@321", 12);
  const existing = await db.select().from(adminUsersTable).where(eq(adminUsersTable.username, "Ejferguson"));
  if (existing.length > 0) {
    console.log("Admin user already exists.");
    return;
  }
  await db.insert(adminUsersTable).values({
    username: "Ejferguson",
    email: "admin@supplytrack.app",
    passwordHash: hash,
  });
  console.log("Admin user seeded: username=Ejferguson");
}

seedAdmin().catch(console.error).finally(() => process.exit(0));
