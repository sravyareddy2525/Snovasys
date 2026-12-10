import crypto from "node:crypto";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { query, closePool } from "@/lib/database/pool";
import { createUser } from "@/repositories/user.repository";
import {
  uploadDocument,
  getAuthorizedDocumentMetadata,
  initiateAuthorizedView,
  getAuthorizedPreviewPage,
  downloadAuthorizedDocument,
  deleteAuthorizedDocument,
} from "@/services/document.service";
import {
  shareDocumentWithUser,
  revokeCollaboratorAccess,
  changeCollaboratorPermission,
} from "@/services/sharing.service";
import {
  recordAuditEvent,
  verifyAuditIntegrity,
  verifyChainRows,
  computeEntryHash,
  computeCheckpointHmac,
  GENESIS_HASH,
} from "@/lib/security/audit";
import type { AuditLogRecord, SessionUser } from "@/types";

let alice: SessionUser;
let bob: SessionUser;
let charlie: SessionUser;
let eve: SessionUser;
let aliceDocId: string;
let bobPermissionId: string;
let charliePermissionId: string;

const ORIGINAL_SECRET_TEXT = "TOP SECRET: Project Obsidian Q4 Acquisition Offer $42M";

beforeAll(async () => {
  const runId = crypto.randomUUID().slice(0, 8);

  const [uAlice, uBob, uCharlie, uEve] = await Promise.all([
    createUser({ name: "Alice Owner", email: `alice-${runId}@test.trustvault.local` }),
    createUser({ name: "Bob Viewer", email: `bob-${runId}@test.trustvault.local` }),
    createUser({ name: "Charlie Downloader", email: `charlie-${runId}@test.trustvault.local` }),
    createUser({ name: "Eve Stranger", email: `eve-${runId}@test.trustvault.local` }),
  ]);

  alice = { id: uAlice.id, name: uAlice.name, email: uAlice.email, role: uAlice.role, avatarUrl: null };
  bob = { id: uBob.id, name: uBob.name, email: uBob.email, role: uBob.role, avatarUrl: null };
  charlie = { id: uCharlie.id, name: uCharlie.name, email: uCharlie.email, role: uCharlie.role, avatarUrl: null };
  eve = { id: uEve.id, name: uEve.name, email: uEve.email, role: uEve.role, avatarUrl: null };

  const doc = await uploadDocument({
    actor: alice,
    filename: "acquisition-memo.txt",
    claimedMimeType: "text/plain",
    buffer: Buffer.from(ORIGINAL_SECRET_TEXT, "utf8"),
    displayName: "Q4 Acquisition Memo",
    requestId: crypto.randomUUID(),
  });
  aliceDocId = doc.id;

  const bobPerm = await shareDocumentWithUser({
    actor: alice,
    documentId: aliceDocId,
    recipientEmail: bob.email,
    permissionLevel: "VIEW",
    requestId: crypto.randomUUID(),
  });
  bobPermissionId = bobPerm.id;

  const charliePerm = await shareDocumentWithUser({
    actor: alice,
    documentId: aliceDocId,
    recipientEmail: charlie.email,
    permissionLevel: "DOWNLOAD",
    requestId: crypto.randomUUID(),
  });
  charliePermissionId = charliePerm.id;
});

afterAll(async () => {
  await closePool();
});

describe("TrustVault Adversarial Security Guarantees (G1–G5)", () => {
  it("G1: Unauthorised user (Eve) cannot access Alice's document metadata, view, preview, or download", async () => {
    await expect(
      getAuthorizedDocumentMetadata({
        actor: eve,
        documentId: aliceDocId,
        requestId: crypto.randomUUID(),
      })
    ).rejects.toThrow(/permission/i);

    await expect(
      initiateAuthorizedView({
        actor: eve,
        documentId: aliceDocId,
        requestId: crypto.randomUUID(),
      })
    ).rejects.toThrow(/permission/i);

    await expect(
      getAuthorizedPreviewPage({
        actor: eve,
        documentId: aliceDocId,
        page: 1,
        requestId: crypto.randomUUID(),
      })
    ).rejects.toThrow(/revoked or unauthorised/i);

    await expect(
      downloadAuthorizedDocument({
        actor: eve,
        documentId: aliceDocId,
        requestId: crypto.randomUUID(),
      })
    ).rejects.toThrow(/Download permission required/i);
  });

  it("G3: Permission enforcement — Bob (VIEW) can preview but cannot download; Charlie (DOWNLOAD) can preview and download", async () => {
    // Bob can initiate view & fetch preview
    const bobView = await initiateAuthorizedView({
      actor: bob,
      documentId: aliceDocId,
      requestId: crypto.randomUUID(),
    });
    expect(bobView.effectiveAccess).toBe("VIEW");

    const bobPreview = await getAuthorizedPreviewPage({
      actor: bob,
      documentId: aliceDocId,
      page: 1,
      requestId: crypto.randomUUID(),
    });
    expect(bobPreview.kind).toBe("text");
    if (bobPreview.kind === "text") {
      expect(bobPreview.watermark).toContain(bob.email);
    }

    // Bob CANNOT download original
    await expect(
      downloadAuthorizedDocument({
        actor: bob,
        documentId: aliceDocId,
        requestId: crypto.randomUUID(),
      })
    ).rejects.toThrow(/Download permission required/i);

    // Charlie CAN preview and download original
    const charlieDownload = await downloadAuthorizedDocument({
      actor: charlie,
      documentId: aliceDocId,
      requestId: crypto.randomUUID(),
    });
    expect(charlieDownload.plaintext.toString("utf8")).toBe(ORIGINAL_SECRET_TEXT);
  });

  it("G4: Owner-only operations — Eve, Bob, and Charlie cannot share, modify, revoke, or delete", async () => {
    await Promise.all(
      [eve, bob, charlie].map(async (nonOwner) => {
        await expect(
          shareDocumentWithUser({
            actor: nonOwner,
            documentId: aliceDocId,
            recipientEmail: eve.email,
            permissionLevel: "DOWNLOAD",
            requestId: crypto.randomUUID(),
          })
        ).rejects.toThrow(/owner/i);

        await expect(
          changeCollaboratorPermission({
            actor: nonOwner,
            documentId: aliceDocId,
            permissionId: bobPermissionId,
            permissionLevel: "DOWNLOAD",
            requestId: crypto.randomUUID(),
          })
        ).rejects.toThrow(/owner/i);

        await expect(
          revokeCollaboratorAccess({
            actor: nonOwner,
            documentId: aliceDocId,
            permissionId: charliePermissionId,
            requestId: crypto.randomUUID(),
          })
        ).rejects.toThrow(/owner/i);

        await expect(
          deleteAuthorizedDocument({
            actor: nonOwner,
            documentId: aliceDocId,
            requestId: crypto.randomUUID(),
          })
        ).rejects.toThrow(/owner/i);
      })
    );
  });

  it("G2: Immediate revocation (Kill Switch) blocks Bob's preview and Charlie's download immediately", async () => {
    // Revoke Bob
    await revokeCollaboratorAccess({
      actor: alice,
      documentId: aliceDocId,
      permissionId: bobPermissionId,
      requestId: crypto.randomUUID(),
    });

    // Bob's subsequent preview request must be denied immediately
    await expect(
      getAuthorizedPreviewPage({
        actor: bob,
        documentId: aliceDocId,
        page: 1,
        requestId: crypto.randomUUID(),
      })
    ).rejects.toThrow(/revoked or unauthorised/i);

    // Revoke Charlie
    await revokeCollaboratorAccess({
      actor: alice,
      documentId: aliceDocId,
      permissionId: charliePermissionId,
      requestId: crypto.randomUUID(),
    });

    // Charlie's subsequent download request must be denied immediately
    await expect(
      downloadAuthorizedDocument({
        actor: charlie,
        documentId: aliceDocId,
        requestId: crypto.randomUUID(),
      })
    ).rejects.toThrow(/Download permission required/i);
  });

  it("G5: Audit integrity — append-only triggers, concurrency safety, tamper/gap/truncation detection, and preservation after delete", async () => {
    // 1. Database triggers block UPDATE and DELETE on audit_logs
    await expect(
      query(`UPDATE audit_logs SET outcome = 'FAILURE' WHERE document_id = $1`, [aliceDocId])
    ).rejects.toThrow(/append-only/i);

    await expect(
      query(`DELETE FROM audit_logs WHERE document_id = $1`, [aliceDocId])
    ).rejects.toThrow(/append-only/i);

    // 2. Concurrent audit events do not fork the hash chain
    await Promise.all(
      Array.from({ length: 5 }).map((_, i) =>
        recordAuditEvent({
          actorId: alice.id,
          action: "VIEW",
          documentId: aliceDocId,
          outcome: "SUCCESS",
          metadata: { concurrentIndex: i },
          requestId: crypto.randomUUID(),
        })
      )
    );

    const liveVerification = await verifyAuditIntegrity();
    expect(liveVerification.valid).toBe(true);
    expect(liveVerification.checkpointVerified).toBe(true);

    // 3. Soft-deleting document preserves its historical audit records
    await deleteAuthorizedDocument({
      actor: alice,
      documentId: aliceDocId,
      requestId: crypto.randomUUID(),
    });

    const auditCountRes = await query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM audit_logs WHERE document_id = $1`,
      [aliceDocId]
    );
    expect(Number(auditCountRes.rows[0]?.count ?? 0)).toBeGreaterThanOrEqual(5);

    // 4. Verify synthetic tamper, intermediate gap, and tail truncation detection
    const ts1 = new Date("2026-12-05T10:00:00.000Z");
    const ts2 = new Date("2026-12-05T10:01:00.000Z");
    const h1 = computeEntryHash({
      sequenceNumber: 1,
      actorId: alice.id,
      action: "UPLOAD",
      documentId: aliceDocId,
      targetUserId: null,
      outcome: "SUCCESS",
      metadata: {},
      requestId: "req-1",
      createdAtIso: ts1.toISOString(),
      previousHash: GENESIS_HASH,
    });
    const h2 = computeEntryHash({
      sequenceNumber: 2,
      actorId: alice.id,
      action: "SHARE",
      documentId: aliceDocId,
      targetUserId: bob.id,
      outcome: "SUCCESS",
      metadata: {},
      requestId: "req-2",
      createdAtIso: ts2.toISOString(),
      previousHash: h1,
    });

    const row1: AuditLogRecord = {
      id: "1",
      sequence_number: "1",
      actor_id: alice.id,
      action: "UPLOAD",
      document_id: aliceDocId,
      target_user_id: null,
      outcome: "SUCCESS",
      metadata: {},
      request_id: "req-1",
      idempotency_key: null,
      created_at: ts1,
      previous_hash: GENESIS_HASH,
      entry_hash: h1,
    };
    const row2: AuditLogRecord = {
      id: "2",
      sequence_number: "2",
      actor_id: alice.id,
      action: "SHARE",
      document_id: aliceDocId,
      target_user_id: bob.id,
      outcome: "SUCCESS",
      metadata: {},
      request_id: "req-2",
      idempotency_key: null,
      created_at: ts2,
      previous_hash: h1,
      entry_hash: h2,
    };

    const cp2 = {
      sequence_number: "2",
      entry_hash: h2,
      checkpoint_hmac: computeCheckpointHmac(2, h2),
    };

    // Valid chain passes
    expect(verifyChainRows([row1, row2], cp2).valid).toBe(true);

    // Tampered record detected
    const tamperedRow2 = { ...row2, outcome: "DENIED" as const };
    const tamperRes = verifyChainRows([row1, tamperedRow2], cp2);
    expect(tamperRes.valid).toBe(false);
    expect(tamperRes.reason).toMatch(/Tampered record/i);

    // Missing intermediate record detected
    const gapRes = verifyChainRows([row2], cp2);
    expect(gapRes.valid).toBe(false);
    expect(gapRes.reason).toMatch(/Sequence gap/i);

    // Tail truncation detected against checkpoint
    const truncRes = verifyChainRows([row1], cp2);
    expect(truncRes.valid).toBe(false);
    expect(truncRes.reason).toMatch(/Tail truncation/i);
  });
});
