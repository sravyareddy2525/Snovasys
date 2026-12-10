-- TrustVault Migration 003: Performance & Security Query Indexes

BEGIN;

-- Document ownership and listing (active documents only)
CREATE INDEX IF NOT EXISTS idx_documents_owner_active
  ON documents (owner_id, created_at DESC)
  WHERE deleted_at IS NULL;

-- Active permissions lookup by recipient ("Shared With Me" and authz checks)
CREATE INDEX IF NOT EXISTS idx_permissions_recipient_active
  ON document_permissions (granted_to_user_id, document_id)
  WHERE revoked_at IS NULL;

-- Active permissions lookup by document (Access Control Matrix)
CREATE INDEX IF NOT EXISTS idx_permissions_document_active
  ON document_permissions (document_id, granted_at DESC)
  WHERE revoked_at IS NULL;

-- Recently revoked permissions lookup
CREATE INDEX IF NOT EXISTS idx_permissions_revoked
  ON document_permissions (document_id, revoked_at DESC)
  WHERE revoked_at IS NOT NULL;

-- Audit history per document (chronological)
CREATE INDEX IF NOT EXISTS idx_audit_logs_document_seq
  ON audit_logs (document_id, sequence_number DESC)
  WHERE document_id IS NOT NULL;

-- Audit history per actor
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created
  ON audit_logs (actor_id, created_at DESC)
  WHERE actor_id IS NOT NULL;

-- Audit history global timeline & security centre
CREATE INDEX IF NOT EXISTS idx_audit_logs_action_created
  ON audit_logs (action, created_at DESC);

-- Auth.js session and account lookups
CREATE INDEX IF NOT EXISTS idx_accounts_user_id ON accounts (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions (expires);

-- Rate limit cleanup index
CREATE INDEX IF NOT EXISTS idx_rate_limits_expires ON rate_limits (expires_at);

INSERT INTO schema_migrations (version)
VALUES ('003_indexes')
ON CONFLICT (version) DO NOTHING;

COMMIT;
