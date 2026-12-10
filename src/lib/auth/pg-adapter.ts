import type { Adapter, AdapterAccount, AdapterSession, AdapterUser, VerificationToken } from "next-auth/adapters";
import { query } from "@/lib/database/pool";
import type { UserRole } from "@/types";

interface DbUserRow {
  id: string;
  name: string;
  email: string;
  email_verified: Date | null;
  avatar_url: string | null;
  role: UserRole;
}

function mapUser(row: DbUserRow): AdapterUser & { role: UserRole } {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    emailVerified: row.email_verified,
    image: row.avatar_url,
    role: row.role,
  };
}

/**
 * Custom Auth.js v5 PostgreSQL Adapter using raw parameterised `pg` queries (No Prisma).
 */
export function TrustVaultPgAdapter(): Adapter {
  return {
    async createUser(user) {
      const res = await query<DbUserRow>(
        `INSERT INTO users (name, email, email_verified, avatar_url, role)
         VALUES ($1, $2, $3, $4, 'USER')
         RETURNING id, name, email, email_verified, avatar_url, role`,
        [
          user.name ?? user.email.split("@")[0] ?? "Vault User",
          user.email.toLowerCase(),
          user.emailVerified ?? null,
          user.image ?? null,
        ]
      );
      return mapUser(res.rows[0]!);
    },

    async getUser(id) {
      const res = await query<DbUserRow>(
        `SELECT id, name, email, email_verified, avatar_url, role
         FROM users WHERE id = $1 LIMIT 1`,
        [id]
      );
      return res.rows[0] ? mapUser(res.rows[0]) : null;
    },

    async getUserByEmail(email) {
      const res = await query<DbUserRow>(
        `SELECT id, name, email, email_verified, avatar_url, role
         FROM users WHERE LOWER(email) = LOWER($1) LIMIT 1`,
        [email]
      );
      return res.rows[0] ? mapUser(res.rows[0]) : null;
    },

    async getUserByAccount({ provider, providerAccountId }) {
      const res = await query<DbUserRow>(
        `SELECT u.id, u.name, u.email, u.email_verified, u.avatar_url, u.role
         FROM accounts a
         INNER JOIN users u ON u.id = a.user_id
         WHERE a.provider = $1 AND a.provider_account_id = $2
         LIMIT 1`,
        [provider, providerAccountId]
      );
      return res.rows[0] ? mapUser(res.rows[0]) : null;
    },

    async updateUser(user) {
      const res = await query<DbUserRow>(
        `UPDATE users
         SET name = COALESCE($2, name),
             email = COALESCE($3, email),
             email_verified = COALESCE($4, email_verified),
             avatar_url = COALESCE($5, avatar_url),
             updated_at = (NOW() AT TIME ZONE 'UTC')
         WHERE id = $1
         RETURNING id, name, email, email_verified, avatar_url, role`,
        [
          user.id,
          user.name ?? null,
          user.email ? user.email.toLowerCase() : null,
          user.emailVerified ?? null,
          user.image ?? null,
        ]
      );
      return mapUser(res.rows[0]!);
    },

    async deleteUser(userId) {
      await query(`DELETE FROM users WHERE id = $1`, [userId]);
    },

    async linkAccount(account: AdapterAccount) {
      await query(
        `INSERT INTO accounts (
           user_id, type, provider, provider_account_id,
           refresh_token, access_token, expires_at, token_type, scope, id_token, session_state
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         ON CONFLICT (provider, provider_account_id) DO NOTHING`,
        [
          account.userId,
          account.type,
          account.provider,
          account.providerAccountId,
          account.refresh_token ?? null,
          account.access_token ?? null,
          account.expires_at ?? null,
          account.token_type ?? null,
          account.scope ?? null,
          account.id_token ?? null,
          account.session_state ? String(account.session_state) : null,
        ]
      );
      return account;
    },

    async unlinkAccount({ provider, providerAccountId }) {
      await query(
        `DELETE FROM accounts WHERE provider = $1 AND provider_account_id = $2`,
        [provider, providerAccountId]
      );
    },

    async createSession(session: AdapterSession) {
      const res = await query<{
        session_token: string;
        user_id: string;
        expires: Date;
      }>(
        `INSERT INTO sessions (session_token, user_id, expires)
         VALUES ($1, $2, $3)
         RETURNING session_token, user_id, expires`,
        [session.sessionToken, session.userId, session.expires]
      );
      const row = res.rows[0]!;
      return {
        sessionToken: row.session_token,
        userId: row.user_id,
        expires: row.expires,
      };
    },

    async getSessionAndUser(sessionToken) {
      const res = await query<
        DbUserRow & { session_token: string; user_id: string; expires: Date }
      >(
        `SELECT s.session_token, s.user_id, s.expires,
                u.id, u.name, u.email, u.email_verified, u.avatar_url, u.role
         FROM sessions s
         INNER JOIN users u ON u.id = s.user_id
         WHERE s.session_token = $1 AND s.expires > (NOW() AT TIME ZONE 'UTC')
         LIMIT 1`,
        [sessionToken]
      );
      const row = res.rows[0];
      if (!row) return null;

      return {
        session: {
          sessionToken: row.session_token,
          userId: row.user_id,
          expires: row.expires,
        },
        user: mapUser(row),
      };
    },

    async updateSession(session) {
      const res = await query<{
        session_token: string;
        user_id: string;
        expires: Date;
      }>(
        `UPDATE sessions
         SET expires = COALESCE($2, expires)
         WHERE session_token = $1
         RETURNING session_token, user_id, expires`,
        [session.sessionToken, session.expires ?? null]
      );
      const row = res.rows[0];
      if (!row) return null;
      return {
        sessionToken: row.session_token,
        userId: row.user_id,
        expires: row.expires,
      };
    },

    async deleteSession(sessionToken) {
      await query(`DELETE FROM sessions WHERE session_token = $1`, [sessionToken]);
    },

    async createVerificationToken(token: VerificationToken) {
      const res = await query<VerificationToken>(
        `INSERT INTO verification_tokens (identifier, token, expires)
         VALUES ($1, $2, $3)
         RETURNING identifier, token, expires`,
        [token.identifier, token.token, token.expires]
      );
      return res.rows[0]!;
    },

    async useVerificationToken({ identifier, token }) {
      const res = await query<VerificationToken>(
        `DELETE FROM verification_tokens
         WHERE identifier = $1 AND token = $2
         RETURNING identifier, token, expires`,
        [identifier, token]
      );
      return res.rows[0] ?? null;
    },
  };
}
