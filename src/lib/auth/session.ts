import { auth } from "./auth";
import { query } from "@/lib/database/pool";
import { UnauthorizedError } from "@/lib/security/errors";
import type { SessionUser, UserRole } from "@/types";

interface SessionUserRow {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatar_url: string | null;
}

/**
 * Resolves the authenticated user strictly from the server-side PostgreSQL
 * `sessions` and `users` tables. Never trusts JWT claims or client headers.
 */
export async function getAuthenticatedUser(): Promise<SessionUser | null> {
  const session = await auth();
  const sessionToken = (session as unknown as { sessionToken?: string } | null)
    ?.sessionToken;

  if (!sessionToken) {
    return null;
  }

  const res = await query<SessionUserRow>(
    `SELECT u.id, u.name, u.email, u.role, u.avatar_url
     FROM sessions s
     INNER JOIN users u ON u.id = s.user_id
     WHERE s.session_token = $1
       AND s.expires > (NOW() AT TIME ZONE 'UTC')
     LIMIT 1`,
    [sessionToken]
  );

  const row = res.rows[0];
  if (!row) {
    return null;
  }

  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    avatarUrl: row.avatar_url,
  };
}

export async function requireAuthenticatedUser(): Promise<SessionUser> {
  const user = await getAuthenticatedUser();
  if (!user) {
    throw new UnauthorizedError("Authentication required");
  }
  return user;
}
