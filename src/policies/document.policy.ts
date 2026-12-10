import { findActiveDocumentById } from "@/repositories/document.repository";
import { findActivePermission } from "@/repositories/permission.repository";
import type { DocumentRecord, PermissionLevel, SessionUser } from "@/types";

export interface AuthorisationDecision {
  allowed: boolean;
  document: DocumentRecord | null;
  effectiveAccess: "OWNER" | "ADMIN" | PermissionLevel | "NONE";
  reason: string;
}

async function resolveDocumentAndPermission(
  actor: SessionUser,
  documentId: string
): Promise<{
  document: DocumentRecord | null;
  isOwner: boolean;
  permission: PermissionLevel | null;
}> {
  const document = await findActiveDocumentById(documentId);
  if (!document) {
    return { document: null, isOwner: false, permission: null };
  }

  if (document.owner_id === actor.id) {
    return { document, isOwner: true, permission: null };
  }

  const activePerm = await findActivePermission(document.id, actor.id);
  return {
    document,
    isOwner: false,
    permission: activePerm ? activePerm.permission_level : null,
  };
}

/**
 * Can this user view metadata and preview this document?
 * Allowed: Owner, active VIEW, active DOWNLOAD.
 * Denied: Stranger, revoked user, ADMIN without explicit grant.
 */
export async function canViewDocument(
  actor: SessionUser,
  documentId: string
): Promise<AuthorisationDecision> {
  const { document, isOwner, permission } = await resolveDocumentAndPermission(
    actor,
    documentId
  );

  if (!document) {
    return { allowed: false, document: null, effectiveAccess: "NONE", reason: "Document not found" };
  }
  if (isOwner) {
    return { allowed: true, document, effectiveAccess: "OWNER", reason: "Owner" };
  }
  if (permission === "VIEW" || permission === "DOWNLOAD") {
    return { allowed: true, document, effectiveAccess: permission, reason: `Active ${permission} grant` };
  }
  return { allowed: false, document, effectiveAccess: "NONE", reason: "No active permission" };
}

/**
 * Can this user download the original unencrypted file?
 * Allowed: Owner, active DOWNLOAD.
 * Denied: VIEW user, Stranger, revoked user, ADMIN without explicit grant.
 */
export async function canDownloadDocument(
  actor: SessionUser,
  documentId: string
): Promise<AuthorisationDecision> {
  const { document, isOwner, permission } = await resolveDocumentAndPermission(
    actor,
    documentId
  );

  if (!document) {
    return { allowed: false, document: null, effectiveAccess: "NONE", reason: "Document not found" };
  }
  if (isOwner) {
    return { allowed: true, document, effectiveAccess: "OWNER", reason: "Owner" };
  }
  if (permission === "DOWNLOAD") {
    return { allowed: true, document, effectiveAccess: "DOWNLOAD", reason: "Active DOWNLOAD grant" };
  }
  return {
    allowed: false,
    document,
    effectiveAccess: permission ?? "NONE",
    reason: permission === "VIEW" ? "VIEW permission does not permit download" : "No active DOWNLOAD permission",
  };
}

/**
 * Can this user share or modify permissions for this document?
 * Allowed: Owner, ADMIN.
 */
export async function canShareDocument(
  actor: SessionUser,
  documentId: string
): Promise<AuthorisationDecision> {
  const document = await findActiveDocumentById(documentId);
  if (!document) {
    return { allowed: false, document: null, effectiveAccess: "NONE", reason: "Document not found" };
  }
  if (document.owner_id === actor.id) {
    return { allowed: true, document, effectiveAccess: "OWNER", reason: "Owner" };
  }
  if (actor.role === "ADMIN") {
    return { allowed: true, document, effectiveAccess: "ADMIN", reason: "Administrator" };
  }
  return { allowed: false, document, effectiveAccess: "NONE", reason: "Owner or ADMIN required" };
}

/**
 * Can this user revoke collaborator access?
 * Allowed: Owner, ADMIN.
 */
export async function canRevokeAccess(
  actor: SessionUser,
  documentId: string
): Promise<AuthorisationDecision> {
  return canShareDocument(actor, documentId);
}

/**
 * Can this user delete this document?
 * Allowed: Owner, ADMIN.
 */
export async function canDeleteDocument(
  actor: SessionUser,
  documentId: string
): Promise<AuthorisationDecision> {
  return canShareDocument(actor, documentId);
}

/**
 * Can this user read this document's audit history?
 * Allowed: Owner, ADMIN.
 */
export async function canReadAuditHistory(
  actor: SessionUser,
  documentId: string
): Promise<AuthorisationDecision> {
  return canShareDocument(actor, documentId);
}
