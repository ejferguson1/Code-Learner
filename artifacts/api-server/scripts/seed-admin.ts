import bcrypt from "bcryptjs";
import { db, adminUsersTable } from "@workspace/db";
import { eq } from "drizzle-orm";

async function seedAdmin() {
  const hash = await bcrypt.hash("SupplyTrack2025!", 12);
  const existing = await db.select().from(adminUsersTable).where(eq(adminUsersTable.username, "admin"));
  if (existing.length > 0) {
    console.log("Admin user already exists.");
    return;
  }
  await db.insert(adminUsersTable).values({
    username: "admin",
    email: "admin@supplytrack.app",
    passwordHash: hash,
  });
  console.log("Admin user seeded: username=admin password=SupplyTrack2025!");
}

seedAdmin().catch(console.error).finally(() => process.exit(0));
