import { PoolClient } from "pg";
import { query } from "@/lib/database/pool";
import type { PermissionLevel, PermissionRecord } from "@/types";

export async function findActivePermission(
  documentId: string,
  userId: string
): Promise<PermissionRecord | null> {
  const res = await query<PermissionRecord>(
    `SELECT id, document_id, granted_to_user_id, granted_by_user_id,
            permission_level, granted_at, revoked_at
     FROM document_permissions
     WHERE document_id = $1
       AND granted_to_user_id = $2
       AND revoked_at IS NULL
     LIMIT 1`,
    [documentId, userId]
  );
  return res.rows[0] ?? null;
}

export async function findPermissionById(
  permissionId: string,
  documentId: string
): Promise<PermissionRecord | null> {
  const res = await query<PermissionRecord>(
    `SELECT id, document_id, granted_to_user_id, granted_by_user_id,
            permission_level, granted_at, revoked_at
     FROM document_permissions
     WHERE id = $1 AND document_id = $2
     LIMIT 1`,
    [permissionId, documentId]
  );
  return res.rows[0] ?? null;
}

export async function listDocumentPermissions(
  documentId: string
): Promise<PermissionRecord[]> {
  const res = await query<PermissionRecord>(
    `SELECT dp.id, dp.document_id, dp.granted_to_user_id, dp.granted_by_user_id,
            dp.permission_level, dp.granted_at, dp.revoked_at,
            u.name AS recipient_name, u.email AS recipient_email,
            gb.name AS granted_by_name
     FROM document_permissions dp
     INNER JOIN users u ON u.id = dp.granted_to_user_id
     INNER JOIN users gb ON gb.id = dp.granted_by_user_id
     WHERE dp.document_id = $1
     ORDER BY dp.revoked_at IS NOT NULL ASC, dp.granted_at DESC`,
    [documentId]
  );
  return res.rows;
}

export async function listOwnerAccessMatrix(
  ownerId: string
): Promise<Array<PermissionRecord & { document_name: string }>> {
  const res = await query<PermissionRecord & { document_name: string }>(
    `SELECT dp.id, dp.document_id, dp.granted_to_user_id, dp.granted_by_user_id,
            dp.permission_level, dp.granted_at, dp.revoked_at,
            u.name AS recipient_name, u.email AS recipient_email,
            d.display_name AS document_name
     FROM document_permissions dp
     INNER JOIN documents d ON d.id = dp.document_id
     INNER JOIN users u ON u.id = dp.granted_to_user_id
     WHERE d.owner_id = $1 AND d.deleted_at IS NULL
     ORDER BY dp.revoked_at IS NOT NULL ASC, dp.granted_at DESC`,
    [ownerId]
  );
  return res.rows;
}

export async function insertPermissionInTx(
  client: PoolClient,
  params: {
    documentId: string;
    grantedToUserId: string;
    grantedByUserId: string;
    permissionLevel: PermissionLevel;
  }
): Promise<PermissionRecord> {
  const res = await client.query<PermissionRecord>(
    `INSERT INTO document_permissions (
       document_id, granted_to_user_id, granted_by_user_id, permission_level
     )
     VALUES ($1, $2, $3, $4)
     RETURNING *`,
    [
      params.documentId,
      params.grantedToUserId,
      params.grantedByUserId,
      params.permissionLevel,
    ]
  );
  return res.rows[0]!;
}

export async function updatePermissionLevelInTx(
  client: PoolClient,
  permissionId: string,
  documentId: string,
  permissionLevel: PermissionLevel
): Promise<PermissionRecord | null> {
  const res = await client.query<PermissionRecord>(
    `UPDATE document_permissions
     SET permission_level = $3
     WHERE id = $1 AND document_id = $2 AND revoked_at IS NULL
     RETURNING *`,
    [permissionId, documentId, permissionLevel]
  );
  return res.rows[0] ?? null;
}

export async function revokePermissionInTx(
  client: PoolClient,
  permissionId: string,
  documentId: string
): Promise<PermissionRecord | null> {
  const res = await client.query<PermissionRecord>(
    `UPDATE document_permissions
     SET revoked_at = (NOW() AT TIME ZONE 'UTC')
     WHERE id = $1 AND document_id = $2 AND revoked_at IS NULL
     RETURNING *`,
    [permissionId, documentId]
  );
  return res.rows[0] ?? null;
}
