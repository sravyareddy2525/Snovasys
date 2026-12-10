import { PoolClient } from "pg";
import { query } from "@/lib/database/pool";
import type { DocumentRecord, DocumentWithSharingSummary } from "@/types";

export async function findActiveDocumentById(
  id: string
): Promise<DocumentRecord | null> {
  const res = await query<DocumentRecord>(
    `SELECT id, owner_id, original_filename, display_name, description, storage_key,
            mime_type, size_bytes, checksum, encryption_iv, encryption_tag,
            created_at, updated_at, deleted_at
     FROM documents
     WHERE id = $1 AND deleted_at IS NULL
     LIMIT 1`,
    [id]
  );
  return res.rows[0] ?? null;
}

export async function listOwnedDocuments(
  ownerId: string,
  options?: { search?: string; mimeType?: string; sort?: "newest" | "oldest" | "name" | "size" }
): Promise<DocumentWithSharingSummary[]> {
  const params: unknown[] = [ownerId];
  const conditions: string[] = ["d.owner_id = $1", "d.deleted_at IS NULL"];

  if (options?.search && options.search.trim()) {
    params.push(`%${options.search.trim()}%`);
    conditions.push(`(d.display_name ILIKE $${params.length} OR d.original_filename ILIKE $${params.length})`);
  }

  if (options?.mimeType && options.mimeType !== "ALL") {
    params.push(options.mimeType);
    conditions.push(`d.mime_type = $${params.length}`);
  }

  let orderBy = "d.created_at DESC";
  if (options?.sort === "oldest") orderBy = "d.created_at ASC";
  else if (options?.sort === "name") orderBy = "d.display_name ASC";
  else if (options?.sort === "size") orderBy = "d.size_bytes DESC";

  const res = await query<DocumentWithSharingSummary>(
    `SELECT
       d.id, d.owner_id, d.original_filename, d.display_name, d.description,
       d.mime_type, d.size_bytes, d.checksum, d.created_at, d.updated_at, d.deleted_at,
       COUNT(dp.id)::int AS active_collaborators
     FROM documents d
     LEFT JOIN document_permissions dp
       ON dp.document_id = d.id AND dp.revoked_at IS NULL
     WHERE ${conditions.join(" AND ")}
     GROUP BY d.id
     ORDER BY ${orderBy}`,
    params
  );

  return res.rows;
}

export async function listSharedWithUserDocuments(
  userId: string
): Promise<DocumentWithSharingSummary[]> {
  const res = await query<DocumentWithSharingSummary>(
    `SELECT
       d.id, d.owner_id, d.original_filename, d.display_name, d.description,
       d.mime_type, d.size_bytes, d.checksum, d.created_at, d.updated_at, d.deleted_at,
       u.name AS owner_name,
       u.email AS owner_email,
       dp.permission_level AS my_permission
     FROM document_permissions dp
     INNER JOIN documents d ON d.id = dp.document_id
     INNER JOIN users u ON u.id = d.owner_id
     WHERE dp.granted_to_user_id = $1
       AND dp.revoked_at IS NULL
       AND d.deleted_at IS NULL
     ORDER BY dp.granted_at DESC`,
    [userId]
  );

  return res.rows;
}

export async function insertDocumentInTx(
  client: PoolClient,
  params: {
    id: string;
    ownerId: string;
    originalFilename: string;
    displayName: string;
    description: string | null;
    storageKey: string;
    mimeType: string;
    sizeBytes: number;
    checksum: string;
    encryptionIv: string;
    encryptionTag: string;
  }
): Promise<DocumentRecord> {
  const res = await client.query<DocumentRecord>(
    `INSERT INTO documents (
       id, owner_id, original_filename, display_name, description,
       storage_key, mime_type, size_bytes, checksum, encryption_iv, encryption_tag
     )
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
     RETURNING *`,
    [
      params.id,
      params.ownerId,
      params.originalFilename,
      params.displayName,
      params.description,
      params.storageKey,
      params.mimeType,
      params.sizeBytes,
      params.checksum,
      params.encryptionIv,
      params.encryptionTag,
    ]
  );
  return res.rows[0]!;
}

export async function softDeleteDocumentInTx(
  client: PoolClient,
  documentId: string
): Promise<DocumentRecord | null> {
  const res = await client.query<DocumentRecord>(
    `UPDATE documents
     SET deleted_at = (NOW() AT TIME ZONE 'UTC'),
         updated_at = (NOW() AT TIME ZONE 'UTC')
     WHERE id = $1 AND deleted_at IS NULL
     RETURNING *`,
    [documentId]
  );
  return res.rows[0] ?? null;
}
