import crypto from "node:crypto";
import { PoolClient } from "pg";
import { getEnv } from "@/lib/env";
import { withTransaction, query } from "@/lib/database/pool";
import type {
  AuditAction,
  AuditLogRecord,
  AuditOutcome,
  AuditVerificationResult,
} from "@/types";

const AUDIT_LOCK_ID = 72819401;
export const GENESIS_HASH = "0".repeat(64);

export interface AppendAuditInput {
  actorId?: string | null;
  action: AuditAction;
  documentId?: string | null;
  targetUserId?: string | null;
  outcome: AuditOutcome;
  metadata?: Record<string, unknown>;
  requestId: string;
  idempotencyKey?: string | null;
}

function canonicalizeValue(value: unknown): unknown {
  if (value === null || typeof value !== "object") {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map(canonicalizeValue);
  }
  const obj = value as Record<string, unknown>;
  const sorted: Record<string, unknown> = {};
  for (const key of Object.keys(obj).sort()) {
    const v = obj[key];
    if (v !== undefined) {
      sorted[key] = canonicalizeValue(v);
    }
  }
  return sorted;
}

export function computeEntryHash(params: {
  sequenceNumber: number;
  actorId: string | null;
  action: AuditAction;
  documentId: string | null;
  targetUserId: string | null;
  outcome: AuditOutcome;
  metadata: Record<string, unknown>;
  requestId: string;
  createdAtIso: string;
  previousHash: string;
}): string {
  const { AUDIT_HMAC_SECRET } = getEnv();
  const canonicalPayload = JSON.stringify({
    sequenceNumber: params.sequenceNumber,
    actorId: params.actorId,
    action: params.action,
    documentId: params.documentId,
    targetUserId: params.targetUserId,
    outcome: params.outcome,
    metadata: canonicalizeValue(params.metadata),
    requestId: params.requestId,
    createdAt: params.createdAtIso,
    previousHash: params.previousHash,
  });

  return crypto
    .createHmac("sha256", AUDIT_HMAC_SECRET)
    .update(canonicalPayload)
    .digest("hex");
}

export function computeCheckpointHmac(
  sequenceNumber: number,
  entryHash: string
): string {
  const { AUDIT_CHECKPOINT_SECRET } = getEnv();
  return crypto
    .createHmac("sha256", AUDIT_CHECKPOINT_SECRET)
    .update(`${sequenceNumber}:${entryHash}`)
    .digest("hex");
}

/**
 * Appends a tamper-evident audit record inside an existing transaction.
 * Uses pg_advisory_xact_lock to serialise concurrent appends and prevent hash-chain forks.
 */
export async function appendAuditInTx(
  client: PoolClient,
  input: AppendAuditInput
): Promise<AuditLogRecord> {
  if (input.idempotencyKey) {
    const existing = await client.query<AuditLogRecord>(
      `SELECT * FROM audit_logs WHERE idempotency_key = $1 LIMIT 1`,
      [input.idempotencyKey]
    );
    if (existing.rows[0]) {
      return existing.rows[0];
    }
  }

  // Serialise all audit chain appends across concurrent transactions
  await client.query("SELECT pg_advisory_xact_lock($1)", [AUDIT_LOCK_ID]);

  const headRes = await client.query<{
    sequence_number: string;
    entry_hash: string;
  }>(
    `SELECT sequence_number, entry_hash
     FROM audit_logs
     ORDER BY sequence_number DESC
     LIMIT 1`
  );

  const prevRow = headRes.rows[0];
  const sequenceNumber = prevRow ? Number(prevRow.sequence_number) + 1 : 1;
  const previousHash = prevRow ? prevRow.entry_hash : GENESIS_HASH;

  // Use database UTC timestamp so DB and HMAC agree on exact created_at
  const tsRes = await client.query<{ ts: Date }>(
    "SELECT (NOW() AT TIME ZONE 'UTC') AS ts"
  );
  const createdAt = tsRes.rows[0]!.ts;
  const createdAtIso = new Date(createdAt).toISOString();

  const metadata = input.metadata ?? {};
  const entryHash = computeEntryHash({
    sequenceNumber,
    actorId: input.actorId ?? null,
    action: input.action,
    documentId: input.documentId ?? null,
    targetUserId: input.targetUserId ?? null,
    outcome: input.outcome,
    metadata,
    requestId: input.requestId,
    createdAtIso,
    previousHash,
  });

  const insertRes = await client.query<AuditLogRecord>(
    `
    INSERT INTO audit_logs (
      sequence_number,
      actor_id,
      action,
      document_id,
      target_user_id,
      outcome,
      metadata,
      request_id,
      idempotency_key,
      created_at,
      previous_hash,
      entry_hash
    )
    VALUES ($1, $2, $3, $4, $5, $6, $7::jsonb, $8, $9, $10, $11, $12)
    RETURNING *
    `,
    [
      sequenceNumber,
      input.actorId ?? null,
      input.action,
      input.documentId ?? null,
      input.targetUserId ?? null,
      input.outcome,
      JSON.stringify(canonicalizeValue(metadata)),
      input.requestId,
      input.idempotencyKey ?? null,
      createdAt,
      previousHash,
      entryHash,
    ]
  );

  // Periodically record a signed chain-head checkpoint (every 5 entries, or on seq 1)
  if (sequenceNumber === 1 || sequenceNumber % 5 === 0) {
    const checkpointHmac = computeCheckpointHmac(sequenceNumber, entryHash);
    await client.query(
      `INSERT INTO audit_checkpoints (sequence_number, entry_hash, checkpoint_hmac)
       VALUES ($1, $2, $3)`,
      [sequenceNumber, entryHash, checkpointHmac]
    );
  }

  return insertRes.rows[0]!;
}

/**
 * Standalone transactional audit append for events without another DB mutation
 * (e.g. LOGIN, LOGIN_FAILED, ACCESS_DENIED, VIEW, DOWNLOAD).
 */
export async function recordAuditEvent(
  input: AppendAuditInput
): Promise<AuditLogRecord> {
  return withTransaction((client) => appendAuditInTx(client, input));
}

/**
 * Creates an explicit signed checkpoint at the current chain head.
 */
export async function createAuditCheckpoint(): Promise<{
  sequenceNumber: number;
  entryHash: string;
} | null> {
  return withTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock($1)", [AUDIT_LOCK_ID]);
    const headRes = await client.query<{
      sequence_number: string;
      entry_hash: string;
    }>(
      `SELECT sequence_number, entry_hash
       FROM audit_logs
       ORDER BY sequence_number DESC
       LIMIT 1`
    );
    const head = headRes.rows[0];
    if (!head) return null;

    const seq = Number(head.sequence_number);
    const checkpointHmac = computeCheckpointHmac(seq, head.entry_hash);
    await client.query(
      `INSERT INTO audit_checkpoints (sequence_number, entry_hash, checkpoint_hmac)
       VALUES ($1, $2, $3)`,
      [seq, head.entry_hash, checkpointHmac]
    );
    return { sequenceNumber: seq, entryHash: head.entry_hash };
  });
}

/**
 * Verifies the entire audit_logs hash chain and checks against the latest
 * signed audit_checkpoints entry to detect modification, gaps, or tail truncation.
 */
export async function verifyAuditIntegrity(): Promise<AuditVerificationResult> {
  const rowsRes = await query<AuditLogRecord>(
    `SELECT * FROM audit_logs ORDER BY sequence_number ASC`
  );
  const rows = rowsRes.rows;

  const cpRes = await query<{
    sequence_number: string;
    entry_hash: string;
    checkpoint_hmac: string;
  }>(
    `SELECT sequence_number, entry_hash, checkpoint_hmac
     FROM audit_checkpoints
     ORDER BY sequence_number DESC, created_at DESC
     LIMIT 1`
  );
  const latestCheckpoint = cpRes.rows[0] ?? null;
  return verifyChainRows(rows, latestCheckpoint);
}

export function verifyChainRows(
  rows: AuditLogRecord[],
  latestCheckpoint: {
    sequence_number: string;
    entry_hash: string;
    checkpoint_hmac: string;
  } | null
): AuditVerificationResult {

  if (rows.length === 0) {
    if (latestCheckpoint) {
      return {
        valid: false,
        totalEntries: 0,
        lastSequenceNumber: 0,
        brokenAtSequence: Number(latestCheckpoint.sequence_number),
        reason: `Tail truncation detected: ledger is empty but checkpoint exists at sequence ${latestCheckpoint.sequence_number}`,
        checkpointVerified: false,
        checkpointSequence: Number(latestCheckpoint.sequence_number),
      };
    }
    return {
      valid: true,
      totalEntries: 0,
      lastSequenceNumber: 0,
      brokenAtSequence: null,
      reason: null,
      checkpointVerified: true,
      checkpointSequence: null,
    };
  }

  let expectedPreviousHash = GENESIS_HASH;
  let expectedSequence = 1;

  for (const row of rows) {
    const seq = Number(row.sequence_number);
    if (seq !== expectedSequence) {
      return {
        valid: false,
        totalEntries: rows.length,
        lastSequenceNumber: Number(rows[rows.length - 1]!.sequence_number),
        brokenAtSequence: expectedSequence,
        reason: `Sequence gap or invalid sequence number: expected ${expectedSequence}, found ${seq}`,
        checkpointVerified: false,
        checkpointSequence: latestCheckpoint
          ? Number(latestCheckpoint.sequence_number)
          : null,
      };
    }

    if (row.previous_hash !== expectedPreviousHash) {
      return {
        valid: false,
        totalEntries: rows.length,
        lastSequenceNumber: Number(rows[rows.length - 1]!.sequence_number),
        brokenAtSequence: seq,
        reason: `Broken hash link at sequence ${seq}: previous_hash mismatch`,
        checkpointVerified: false,
        checkpointSequence: latestCheckpoint
          ? Number(latestCheckpoint.sequence_number)
          : null,
      };
    }

    const expectedHash = computeEntryHash({
      sequenceNumber: seq,
      actorId: row.actor_id,
      action: row.action,
      documentId: row.document_id,
      targetUserId: row.target_user_id,
      outcome: row.outcome,
      metadata: row.metadata ?? {},
      requestId: row.request_id,
      createdAtIso: new Date(row.created_at).toISOString(),
      previousHash: row.previous_hash,
    });

    const a = Buffer.from(row.entry_hash, "hex");
    const b = Buffer.from(expectedHash, "hex");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return {
        valid: false,
        totalEntries: rows.length,
        lastSequenceNumber: Number(rows[rows.length - 1]!.sequence_number),
        brokenAtSequence: seq,
        reason: `Tampered record detected at sequence ${seq}: entry_hash verification failed`,
        checkpointVerified: false,
        checkpointSequence: latestCheckpoint
          ? Number(latestCheckpoint.sequence_number)
          : null,
      };
    }

    expectedPreviousHash = row.entry_hash;
    expectedSequence += 1;
  }

  const lastSeq = Number(rows[rows.length - 1]!.sequence_number);

  // Check tail truncation against latest signed checkpoint
  if (latestCheckpoint) {
    const cpSeq = Number(latestCheckpoint.sequence_number);
    const expectedCpHmac = computeCheckpointHmac(
      cpSeq,
      latestCheckpoint.entry_hash
    );
    const hmacA = Buffer.from(latestCheckpoint.checkpoint_hmac, "hex");
    const hmacB = Buffer.from(expectedCpHmac, "hex");
    if (hmacA.length !== hmacB.length || !crypto.timingSafeEqual(hmacA, hmacB)) {
      return {
        valid: false,
        totalEntries: rows.length,
        lastSequenceNumber: lastSeq,
        brokenAtSequence: cpSeq,
        reason: `Checkpoint HMAC verification failed at sequence ${cpSeq}`,
        checkpointVerified: false,
        checkpointSequence: cpSeq,
      };
    }

    if (lastSeq < cpSeq) {
      return {
        valid: false,
        totalEntries: rows.length,
        lastSequenceNumber: lastSeq,
        brokenAtSequence: cpSeq,
        reason: `Tail truncation detected: ledger ends at sequence ${lastSeq}, but checkpoint exists at ${cpSeq}`,
        checkpointVerified: false,
        checkpointSequence: cpSeq,
      };
    }

    const entryAtCp = rows[cpSeq - 1];
    if (!entryAtCp || entryAtCp.entry_hash !== latestCheckpoint.entry_hash) {
      return {
        valid: false,
        totalEntries: rows.length,
        lastSequenceNumber: lastSeq,
        brokenAtSequence: cpSeq,
        reason: `Checkpoint hash mismatch at sequence ${cpSeq}`,
        checkpointVerified: false,
        checkpointSequence: cpSeq,
      };
    }
  }

  return {
    valid: true,
    totalEntries: rows.length,
    lastSequenceNumber: lastSeq,
    brokenAtSequence: null,
    reason: null,
    checkpointVerified: true,
    checkpointSequence: latestCheckpoint
      ? Number(latestCheckpoint.sequence_number)
      : null,
  };
}
