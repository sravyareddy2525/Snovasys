import crypto from "node:crypto";
import { withTransaction } from "@/lib/database/pool";
import { appendAuditInTx, recordAuditEvent } from "@/lib/security/audit";
import { ForbiddenError, NotFoundError } from "@/lib/security/errors";
import {
  canDeleteDocument,
  canDownloadDocument,
  canViewDocument,
} from "@/policies/document.policy";
import {
  insertDocumentInTx,
  softDeleteDocumentInTx,
} from "@/repositories/document.repository";
import { decryptFileBuffer, encryptFileBuffer } from "@/lib/storage/crypto";
import {
  deleteEncryptedObject,
  generateRandomStorageKey,
  getEncryptedObject,
  putEncryptedObject,
} from "@/lib/storage/object-store";
import { validateUploadedFile } from "@/lib/validation/file";
import {
  getDocumentPageCount,
  renderSafePreview,
  type PreviewResult,
} from "./preview.service";
import type { DocumentRecord, SessionUser } from "@/types";

export async function uploadDocument(params: {
  actor: SessionUser;
  filename: string;
  claimedMimeType: string;
  buffer: Buffer;
  displayName?: string;
  description?: string;
  requestId: string;
}): Promise<DocumentRecord> {
  const validated = validateUploadedFile(
    params.filename,
    params.claimedMimeType,
    params.buffer
  );

  const encrypted = encryptFileBuffer(validated.buffer);
  const storageKey = generateRandomStorageKey();
  const documentId = crypto.randomUUID();
  const displayName =
    params.displayName?.trim() || validated.safeOriginalFilename;

  // 1. Store encrypted blob in private object storage
  await putEncryptedObject(storageKey, encrypted.ciphertext);

  // 2. Commit document record + UPLOAD audit log atomically; clean up orphaned object on failure
  try {
    return await withTransaction(async (client) => {
      const doc = await insertDocumentInTx(client, {
        id: documentId,
        ownerId: params.actor.id,
        originalFilename: validated.safeOriginalFilename,
        displayName,
        description: params.description?.trim() || null,
        storageKey,
        mimeType: validated.mimeType,
        sizeBytes: validated.sizeBytes,
        checksum: encrypted.plaintextSha256,
        encryptionIv: encrypted.ivHex,
        encryptionTag: encrypted.tagHex,
      });

      await appendAuditInTx(client, {
        actorId: params.actor.id,
        action: "UPLOAD",
        documentId: doc.id,
        outcome: "SUCCESS",
        metadata: {
          mimeType: doc.mime_type,
          sizeBytes: Number(doc.size_bytes),
          checksum: doc.checksum,
        },
        requestId: params.requestId,
        idempotencyKey: `upload:${doc.id}`,
      });

      return doc;
    });
  } catch (err) {
    await deleteEncryptedObject(storageKey);
    throw err;
  }
}

export async function getAuthorizedDocumentMetadata(params: {
  actor: SessionUser;
  documentId: string;
  requestId: string;
}) {
  const decision = await canViewDocument(params.actor, params.documentId);
  if (!decision.allowed || !decision.document) {
    await recordAuditEvent({
      actorId: params.actor.id,
      action: "ACCESS_DENIED",
      documentId: decision.document ? decision.document.id : null,
      outcome: "DENIED",
      metadata: { operation: "READ_METADATA", reason: decision.reason },
      requestId: params.requestId,
    }).catch(() => {});

    if (!decision.document) {
      throw new NotFoundError("Document not found");
    }
    throw new ForbiddenError("You do not have permission to access this document");
  }

  return {
    document: decision.document,
    effectiveAccess: decision.effectiveAccess,
  };
}

export async function initiateAuthorizedView(params: {
  actor: SessionUser;
  documentId: string;
  requestId: string;
}) {
  const decision = await canViewDocument(params.actor, params.documentId);
  if (!decision.allowed || !decision.document) {
    await recordAuditEvent({
      actorId: params.actor.id,
      action: "ACCESS_DENIED",
      documentId: decision.document ? decision.document.id : null,
      outcome: "DENIED",
      metadata: { operation: "VIEW", reason: decision.reason },
      requestId: params.requestId,
    }).catch(() => {});

    if (!decision.document) throw new NotFoundError("Document not found");
    throw new ForbiddenError("You do not have permission to view this document");
  }

  // Record exactly one VIEW audit event before granting view access (fail-closed)
  const viewSessionId = crypto.randomUUID();
  await recordAuditEvent({
    actorId: params.actor.id,
    action: "VIEW",
    documentId: decision.document.id,
    outcome: "SUCCESS",
    metadata: { effectiveAccess: decision.effectiveAccess, viewSessionId },
    requestId: params.requestId,
    idempotencyKey: `view:${params.requestId}`,
  });

  const encryptedBytes = await getEncryptedObject(decision.document.storage_key);
  const plaintext = decryptFileBuffer(
    encryptedBytes,
    decision.document.encryption_iv,
    decision.document.encryption_tag
  );

  const totalPages = await getDocumentPageCount(decision.document, plaintext);

  return {
    viewSessionId,
    document: {
      id: decision.document.id,
      displayName: decision.document.display_name,
      mimeType: decision.document.mime_type,
      sizeBytes: Number(decision.document.size_bytes),
      createdAt: decision.document.created_at,
    },
    effectiveAccess: decision.effectiveAccess,
    totalPages,
  };
}

export async function getAuthorizedPreviewPage(params: {
  actor: SessionUser;
  documentId: string;
  page: number;
  requestId: string;
}): Promise<PreviewResult> {
  // Re-check live database permission on EVERY page preview request (Kill Switch guarantee)
  const decision = await canViewDocument(params.actor, params.documentId);
  if (!decision.allowed || !decision.document) {
    await recordAuditEvent({
      actorId: params.actor.id,
      action: "ACCESS_DENIED",
      documentId: decision.document ? decision.document.id : null,
      outcome: "DENIED",
      metadata: { operation: "PREVIEW_PAGE", page: params.page, reason: decision.reason },
      requestId: params.requestId,
    }).catch(() => {});

    if (!decision.document) throw new NotFoundError("Document not found");
    throw new ForbiddenError("Access revoked or unauthorised");
  }

  const encryptedBytes = await getEncryptedObject(decision.document.storage_key);
  const plaintext = decryptFileBuffer(
    encryptedBytes,
    decision.document.encryption_iv,
    decision.document.encryption_tag
  );

  return renderSafePreview({
    doc: decision.document,
    plaintext,
    page: params.page,
    viewerEmail: params.actor.email,
  });
}

export async function downloadAuthorizedDocument(params: {
  actor: SessionUser;
  documentId: string;
  requestId: string;
}): Promise<{
  document: DocumentRecord;
  plaintext: Buffer;
}> {
  const decision = await canDownloadDocument(params.actor, params.documentId);
  if (!decision.allowed || !decision.document) {
    await recordAuditEvent({
      actorId: params.actor.id,
      action: "ACCESS_DENIED",
      documentId: decision.document ? decision.document.id : null,
      outcome: "DENIED",
      metadata: { operation: "DOWNLOAD", reason: decision.reason },
      requestId: params.requestId,
    }).catch(() => {});

    if (!decision.document) throw new NotFoundError("Document not found");
    throw new ForbiddenError("Download permission required");
  }

  // Fail-closed: record DOWNLOAD initiation audit event BEFORE streaming file bytes
  await recordAuditEvent({
    actorId: params.actor.id,
    action: "DOWNLOAD",
    documentId: decision.document.id,
    outcome: "SUCCESS",
    metadata: { effectiveAccess: decision.effectiveAccess },
    requestId: params.requestId,
    idempotencyKey: `download:${params.requestId}`,
  });

  const encryptedBytes = await getEncryptedObject(decision.document.storage_key);
  const plaintext = decryptFileBuffer(
    encryptedBytes,
    decision.document.encryption_iv,
    decision.document.encryption_tag
  );

  return {
    document: decision.document,
    plaintext,
  };
}

export async function deleteAuthorizedDocument(params: {
  actor: SessionUser;
  documentId: string;
  requestId: string;
}): Promise<void> {
  const decision = await canDeleteDocument(params.actor, params.documentId);
  if (!decision.allowed || !decision.document) {
    await recordAuditEvent({
      actorId: params.actor.id,
      action: "ACCESS_DENIED",
      documentId: decision.document ? decision.document.id : null,
      outcome: "DENIED",
      metadata: { operation: "DELETE", reason: decision.reason },
      requestId: params.requestId,
    }).catch(() => {});

    if (!decision.document) throw new NotFoundError("Document not found");
    throw new ForbiddenError("Only the owner or an administrator can delete this document");
  }

  await withTransaction(async (client) => {
    const deleted = await softDeleteDocumentInTx(client, decision.document!.id);
    if (!deleted) {
      throw new NotFoundError("Document not found");
    }

    await appendAuditInTx(client, {
      actorId: params.actor.id,
      action: "DELETE",
      documentId: decision.document!.id,
      outcome: "SUCCESS",
      metadata: { displayName: decision.document!.display_name },
      requestId: params.requestId,
      idempotencyKey: `delete:${decision.document!.id}`,
    });
  });
}
