import fs from "node:fs";
import path from "node:path";

// Load .env into process.env for Vitest runs without hardcoding credentials in code
const envPath = path.resolve(process.cwd(), ".env");
if (fs.existsSync(envPath)) {
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIndex = trimmed.indexOf("=");
    if (eqIndex === -1) continue;
    const key = trimmed.slice(0, eqIndex).trim();
    const val = trimmed.slice(eqIndex + 1).trim();
    if (!(key in process.env)) {
      process.env[key] = val;
    }
  }
}

process.env.DATABASE_URL ??= process.env.TEST_DATABASE_URL ?? "";
process.env.AUTH_SECRET ??= "test-only-auth-secret-minimum-32-characters-long";
process.env.FILE_ENCRYPTION_KEY ??=
  "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef";
process.env.AUDIT_HMAC_SECRET ??=
  "test-only-audit-hmac-secret-minimum-32-characters";
process.env.AUDIT_CHECKPOINT_SECRET ??=
  "test-only-checkpoint-secret-minimum-32-characters";
