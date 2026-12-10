import { withTransaction } from "@/lib/database/pool";
import { appendAuditInTx, recordAuditEvent } from "@/lib/security/audit";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "@/lib/security/errors";
import {
  canRevokeAccess,
  canShareDocument,
} from "@/policies/document.policy";
import {
  findPermissionById,
  insertPermissionInTx,
  listDocumentPermissions,
  revokePermissionInTx,
  updatePermissionLevelInTx,
} from "@/repositories/permission.repository";
import { findUserByEmail } from "@/repositories/user.repository";
import type { PermissionLevel, PermissionRecord, SessionUser } from "@/types";

export async function listAuthorizedPermissions(params: {
  actor: SessionUser;
  documentId: string;
  requestId: string;
}): Promise<PermissionRecord[]> {
  const decision = await canShareDocument(params.actor, params.documentId);
  if (!decision.allowed || !decision.document) {
    await recordAuditEvent({
      actorId: params.actor.id,
      action: "ACCESS_DENIED",
      documentId: decision.document ? decision.document.id : null,
      outcome: "DENIED",
      metadata: { operation: "LIST_PERMISSIONS", reason: decision.reason },
      requestId: params.requestId,
    }).catch(() => {});

    if (!decision.document) throw new NotFoundError("Document not found");
    throw new ForbiddenError("Only the document owner can view sharing permissions");
  }

  return listDocumentPermissions(decision.document.id);
}

export async function shareDocumentWithUser(params: {
  actor: SessionUser;
  documentId: string;
  recipientEmail: string;
  permissionLevel: PermissionLevel;
  requestId: string;
}): Promise<PermissionRecord> {
  const decision = await canShareDocument(params.actor, params.documentId);
  if (!decision.allowed || !decision.document) {
    await recordAuditEvent({
      actorId: params.actor.id,
      action: "ACCESS_DENIED",
      documentId: decision.document ? decision.document.id : null,
      outcome: "DENIED",
      metadata: { operation: "SHARE", reason: decision.reason },
      requestId: params.requestId,
    }).catch(() => {});

    if (!decision.document) throw new NotFoundError("Document not found");
    throw new ForbiddenError("Only the document owner can share this document");
  }

  const recipient = await findUserByEmail(params.recipientEmail);
  if (!recipient) {
    throw new NotFoundError("No registered TrustVault user found with that email");
  }

  if (recipient.id === decision.document.owner_id || recipient.id === params.actor.id) {
    throw new ValidationError("Cannot grant sharing permission to the document owner or yourself");
  }

  try {
    return await withTransaction(async (client) => {
      const perm = await insertPermissionInTx(client, {
        documentId: decision.document!.id,
        grantedToUserId: recipient.id,
        grantedByUserId: params.actor.id,
        permissionLevel: params.permissionLevel,
      });

      await appendAuditInTx(client, {
        actorId: params.actor.id,
        action: "SHARE",
        documentId: decision.document!.id,
        targetUserId: recipient.id,
        outcome: "SUCCESS",
        metadata: {
          permissionId: perm.id,
          permissionLevel: perm.permission_level,
          recipientEmail: recipient.email,
        },
        requestId: params.requestId,
        idempotencyKey: `share:${params.requestId}`,
      });

      return perm;
    });
  } catch (err: unknown) {
    // Handle partial unique index uq_active_document_permission violation cleanly
    if (
      typeof err === "object" &&
      err !== null &&
      "code" in err &&
      (err as { code?: string }).code === "23505"
    ) {
      throw new ConflictError(
        "This user already has an active permission on this document"
      );
    }
    throw err;
  }
}

export async function changeCollaboratorPermission(params: {
  actor: SessionUser;
  documentId: string;
  permissionId: string;
  permissionLevel: PermissionLevel;
  requestId: string;
}): Promise<PermissionRecord> {
  const decision = await canShareDocument(params.actor, params.documentId);
  if (!decision.allowed || !decision.document) {
    await recordAuditEvent({
      actorId: params.actor.id,
      action: "ACCESS_DENIED",
      documentId: decision.document ? decision.document.id : null,
      outcome: "DENIED",
      metadata: { operation: "PERMISSION_CHANGED", reason: decision.reason },
      requestId: params.requestId,
    }).catch(() => {});

    if (!decision.document) throw new NotFoundError("Document not found");
    throw new ForbiddenError("Only the document owner can modify permissions");
  }

  const existing = await findPermissionById(
    params.permissionId,
    decision.document.id
  );
  if (!existing || existing.revoked_at !== null) {
    throw new NotFoundError("Active permission not found");
  }

  return withTransaction(async (client) => {
    const updated = await updatePermissionLevelInTx(
      client,
      existing.id,
      decision.document!.id,
      params.permissionLevel
    );
    if (!updated) {
      throw new NotFoundError("Active permission not found");
    }

    await appendAuditInTx(client, {
      actorId: params.actor.id,
      action: "PERMISSION_CHANGED",
      documentId: decision.document!.id,
      targetUserId: existing.granted_to_user_id,
      outcome: "SUCCESS",
      metadata: {
        permissionId: existing.id,
        previousLevel: existing.permission_level,
        newLevel: params.permissionLevel,
      },
      requestId: params.requestId,
      idempotencyKey: `perm_change:${params.requestId}`,
    });

    return updated;
  });
}

/**
 * Immediate Kill Switch revocation.
 * Revokes permission and commits REVOKE audit event in the same transaction.
 */
export async function revokeCollaboratorAccess(params: {
  actor: SessionUser;
  documentId: string;
  permissionId: string;
  requestId: string;
}): Promise<PermissionRecord> {
  const decision = await canRevokeAccess(params.actor, params.documentId);
  if (!decision.allowed || !decision.document) {
    await recordAuditEvent({
      actorId: params.actor.id,
      action: "ACCESS_DENIED",
      documentId: decision.document ? decision.document.id : null,
      outcome: "DENIED",
      metadata: { operation: "REVOKE", reason: decision.reason },
      requestId: params.requestId,
    }).catch(() => {});

    if (!decision.document) throw new NotFoundError("Document not found");
    throw new ForbiddenError("Only the document owner can revoke access");
  }

  return withTransaction(async (client) => {
    const revoked = await revokePermissionInTx(
      client,
      params.permissionId,
      decision.document!.id
    );
    if (!revoked) {
      throw new NotFoundError("Active permission not found or already revoked");
    }

    await appendAuditInTx(client, {
      actorId: params.actor.id,
      action: "REVOKE",
      documentId: decision.document!.id,
      targetUserId: revoked.granted_to_user_id,
      outcome: "SUCCESS",
      metadata: {
        permissionId: revoked.id,
        revokedLevel: revoked.permission_level,
      },
      requestId: params.requestId,
      idempotencyKey: `revoke:${revoked.id}`,
    });

    return revoked;
  });
}
