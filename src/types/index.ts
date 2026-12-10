export type UserRole = "USER" | "ADMIN";

export type PermissionLevel = "VIEW" | "DOWNLOAD";

export type AuditAction =
  | "LOGIN"
  | "LOGIN_FAILED"
  | "LOGOUT"
  | "UPLOAD"
  | "SHARE"
  | "REVOKE"
  | "VIEW"
  | "DOWNLOAD"
  | "DELETE"
  | "ACCESS_DENIED"
  | "PERMISSION_CHANGED";

export type AuditOutcome = "SUCCESS" | "DENIED" | "FAILURE";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  avatarUrl: string | null;
}

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  email_verified: Date | null;
  password_hash: string | null;
  avatar_url: string | null;
  role: UserRole;
  created_at: Date;
  updated_at: Date;
}

export interface DocumentRecord {
  id: string;
  owner_id: string;
  original_filename: string;
  display_name: string;
  description: string | null;
  storage_key: string;
  mime_type: string;
  size_bytes: string; // pg returns BIGINT as string
  checksum: string;
  encryption_iv: string;
  encryption_tag: string;
  created_at: Date;
  updated_at: Date;
  deleted_at: Date | null;
}

export interface DocumentWithSharingSummary extends DocumentRecord {
  owner_name?: string;
  owner_email?: string;
  active_collaborators?: number;
  my_permission?: PermissionLevel;
}

export interface PermissionRecord {
  id: string;
  document_id: string;
  granted_to_user_id: string;
  granted_by_user_id: string;
  permission_level: PermissionLevel;
  granted_at: Date;
  revoked_at: Date | null;
  recipient_name?: string;
  recipient_email?: string;
  granted_by_name?: string;
}

export interface AuditLogRecord {
  id: string;
  sequence_number: string;
  actor_id: string | null;
  actor_name?: string | null;
  actor_email?: string | null;
  action: AuditAction;
  document_id: string | null;
  document_name?: string | null;
  target_user_id: string | null;
  target_user_email?: string | null;
  outcome: AuditOutcome;
  metadata: Record<string, unknown>;
  request_id: string;
  idempotency_key: string | null;
  created_at: Date;
  previous_hash: string;
  entry_hash: string;
}

export interface AuditVerificationResult {
  valid: boolean;
  totalEntries: number;
  lastSequenceNumber: number;
  brokenAtSequence: number | null;
  reason: string | null;
  checkpointVerified: boolean;
  checkpointSequence: number | null;
}
