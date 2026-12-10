import { hashPassword } from "../src/lib/auth/password";
import { createUser, findUserByEmail } from "../src/repositories/user.repository";
import { closePool } from "../src/lib/database/pool";

async function seed() {
  const testUsers = [
    { name: "Alice Mercer (Owner)", email: "alice@trustvault.local", role: "USER" as const },
    { name: "Bob Vance (Viewer)", email: "bob@trustvault.local", role: "USER" as const },
    { name: "Charlie Dunn (Downloader)", email: "charlie@trustvault.local", role: "USER" as const },
    { name: "Eve Holloway (Stranger)", email: "eve@trustvault.local", role: "USER" as const },
    { name: "Admin Operator", email: "admin@trustvault.local", role: "ADMIN" as const },
  ];

  const defaultPassword = "TrustVault!Demo2026";
  const passwordHash = await hashPassword(defaultPassword);

  for (const u of testUsers) {
    const existing = await findUserByEmail(u.email);
    if (existing) {
      console.log(`User already exists: ${u.email}`);
      continue;
    }
    await createUser({
      name: u.name,
      email: u.email,
      passwordHash,
      role: u.role,
    });
    console.log(`Seeded user: ${u.email} (${u.role})`);
  }

  console.log(`Seed complete. Default password for demo users: ${defaultPassword}`);
  await closePool();
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
