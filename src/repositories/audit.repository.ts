import { query } from "@/lib/database/pool";
import type { AuditLogRecord } from "@/types";

export async function listDocumentAuditLogs(
  documentId: string,
  limit = 100
): Promise<AuditLogRecord[]> {
  const res = await query<AuditLogRecord>(
    `SELECT a.id, a.sequence_number, a.actor_id, u.name AS actor_name, u.email AS actor_email,
            a.action, a.document_id, d.display_name AS document_name,
            a.target_user_id, tu.email AS target_user_email,
            a.outcome, a.metadata, a.request_id, a.idempotency_key,
            a.created_at, a.previous_hash, a.entry_hash
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     LEFT JOIN users tu ON tu.id = a.target_user_id
     LEFT JOIN documents d ON d.id = a.document_id
     WHERE a.document_id = $1
     ORDER BY a.sequence_number DESC
     LIMIT $2`,
    [documentId, limit]
  );
  return res.rows;
}

export async function listUserRelevantAuditLogs(
  userId: string,
  limit = 100,
  offset = 0
): Promise<AuditLogRecord[]> {
  const res = await query<AuditLogRecord>(
    `SELECT a.id, a.sequence_number, a.actor_id, u.name AS actor_name, u.email AS actor_email,
            a.action, a.document_id, d.display_name AS document_name,
            a.target_user_id, tu.email AS target_user_email,
            a.outcome, a.metadata, a.request_id, a.idempotency_key,
            a.created_at, a.previous_hash, a.entry_hash
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     LEFT JOIN users tu ON tu.id = a.target_user_id
     LEFT JOIN documents d ON d.id = a.document_id
     WHERE a.actor_id = $1
        OR a.target_user_id = $1
        OR d.owner_id = $1
     ORDER BY a.sequence_number DESC
     LIMIT $2 OFFSET $3`,
    [userId, limit, offset]
  );
  return res.rows;
}

export async function countUserRelevantAuditLogs(
  userId: string
): Promise<number> {
  const res = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count
     FROM audit_logs a
     LEFT JOIN documents d ON d.id = a.document_id
     WHERE a.actor_id = $1
        OR a.target_user_id = $1
        OR d.owner_id = $1`,
    [userId]
  );
  return Number(res.rows[0]?.count ?? 0);
}

export async function listAllAuditLogsForAdmin(
  limit = 200,
  offset = 0
): Promise<AuditLogRecord[]> {
  const res = await query<AuditLogRecord>(
    `SELECT a.id, a.sequence_number, a.actor_id, u.name AS actor_name, u.email AS actor_email,
            a.action, a.document_id, d.display_name AS document_name,
            a.target_user_id, tu.email AS target_user_email,
            a.outcome, a.metadata, a.request_id, a.idempotency_key,
            a.created_at, a.previous_hash, a.entry_hash
     FROM audit_logs a
     LEFT JOIN users u ON u.id = a.actor_id
     LEFT JOIN users tu ON tu.id = a.target_user_id
     LEFT JOIN documents d ON d.id = a.document_id
     ORDER BY a.sequence_number DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );
  return res.rows;
}

export async function countAllAuditLogsForAdmin(): Promise<number> {
  const res = await query<{ count: string }>(
    `SELECT COUNT(*)::text AS count FROM audit_logs`
  );
  return Number(res.rows[0]?.count ?? 0);
}
