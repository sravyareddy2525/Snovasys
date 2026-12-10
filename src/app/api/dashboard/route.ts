import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { query } from "@/lib/database/pool";
import { handleApiError } from "@/lib/security/errors";
import { listOwnedDocuments } from "@/repositories/document.repository";
import { listUserRelevantAuditLogs } from "@/repositories/audit.repository";

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();

    const [
      ownedCountRes,
      sharedWithMeRes,
      activeGrantsRes,
      revokedGrantsRes,
      recentDocuments,
      recentActivity,
      recentLoginsRes,
      deniedAttemptsRes,
    ] = await Promise.all([
      query<{ count: string }>(
        `SELECT COUNT(*)::text AS count FROM documents WHERE owner_id = $1 AND deleted_at IS NULL`,
        [user.id]
      ),
      query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM document_permissions dp
         INNER JOIN documents d ON d.id = dp.document_id
         WHERE dp.granted_to_user_id = $1 AND dp.revoked_at IS NULL AND d.deleted_at IS NULL`,
        [user.id]
      ),
      query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM document_permissions dp
         INNER JOIN documents d ON d.id = dp.document_id
         WHERE d.owner_id = $1 AND dp.revoked_at IS NULL AND d.deleted_at IS NULL`,
        [user.id]
      ),
      query<{ count: string }>(
        `SELECT COUNT(*)::text AS count
         FROM document_permissions dp
         INNER JOIN documents d ON d.id = dp.document_id
         WHERE d.owner_id = $1 AND dp.revoked_at IS NOT NULL`,
        [user.id]
      ),
      listOwnedDocuments(user.id, { sort: "newest" }),
      listUserRelevantAuditLogs(user.id, 15),
      query<{ id: string; action: string; outcome: string; created_at: Date; metadata: Record<string, unknown> }>(
        `SELECT id, action, outcome, created_at, metadata
         FROM audit_logs
         WHERE actor_id = $1 AND action IN ('LOGIN', 'LOGIN_FAILED')
         ORDER BY sequence_number DESC
         LIMIT 10`,
        [user.id]
      ),
      query<{ id: string; action: string; document_id: string | null; created_at: Date; metadata: Record<string, unknown> }>(
        `SELECT a.id, a.action, a.document_id, a.created_at, a.metadata
         FROM audit_logs a
         INNER JOIN documents d ON d.id = a.document_id
         WHERE d.owner_id = $1 AND a.action = 'ACCESS_DENIED'
         ORDER BY a.sequence_number DESC
         LIMIT 10`,
        [user.id]
      ),
    ]);

    return NextResponse.json(
      {
        metrics: {
          documentsOwned: Number(ownedCountRes.rows[0]?.count ?? 0),
          documentsSharedWithMe: Number(sharedWithMeRes.rows[0]?.count ?? 0),
          activeAccessGrants: Number(activeGrantsRes.rows[0]?.count ?? 0),
          revokedPermissions: Number(revokedGrantsRes.rows[0]?.count ?? 0),
        },
        recentDocuments: recentDocuments.slice(0, 5),
        recentActivity,
        recentLogins: recentLoginsRes.rows,
        deniedAttempts: deniedAttemptsRes.rows,
      },
      { headers: { "Cache-Control": "no-store, private" } }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
