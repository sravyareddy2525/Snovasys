import { PoolClient } from "pg";
import { query } from "@/lib/database/pool";
import type { UserRecord, UserRole } from "@/types";

export async function findUserById(id: string): Promise<UserRecord | null> {
  const res = await query<UserRecord>(
    `SELECT id, name, email, email_verified, password_hash, avatar_url, role, created_at, updated_at
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [id]
  );
  return res.rows[0] ?? null;
}

export async function findUserByEmail(email: string): Promise<UserRecord | null> {
  const res = await query<UserRecord>(
    `SELECT id, name, email, email_verified, password_hash, avatar_url, role, created_at, updated_at
     FROM users
     WHERE LOWER(email) = LOWER($1)
     LIMIT 1`,
    [email.trim()]
  );
  return res.rows[0] ?? null;
}

export async function createUser(
  params: {
    name: string;
    email: string;
    passwordHash?: string | null;
    emailVerified?: Date | null;
    avatarUrl?: string | null;
    role?: UserRole;
  },
  client?: PoolClient
): Promise<UserRecord> {
  const sql = `
    INSERT INTO users (name, email, password_hash, email_verified, avatar_url, role)
    VALUES ($1, $2, $3, $4, $5, $6)
    RETURNING id, name, email, email_verified, password_hash, avatar_url, role, created_at, updated_at
  `;
  const values = [
    params.name.trim(),
    params.email.trim().toLowerCase(),
    params.passwordHash ?? null,
    params.emailVerified ?? null,
    params.avatarUrl ?? null,
    params.role ?? "USER",
  ];

  const res = client
    ? await client.query<UserRecord>(sql, values)
    : await query<UserRecord>(sql, values);
  return res.rows[0]!;
}
