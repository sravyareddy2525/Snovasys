-- TrustVault Migration 002: Database-Level Audit Immutability
-- Blocks UPDATE and DELETE on audit_logs and audit_checkpoints at the trigger level.
-- Combined with least-privilege runtime role permissions (see database/scripts/setup_runtime_role.sql).

BEGIN;

CREATE OR REPLACE FUNCTION prevent_audit_modification()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit records are append-only: % on % is prohibited', TG_OP, TG_TABLE_NAME
    USING ERRCODE = '42501';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_no_update ON audit_logs;
CREATE TRIGGER trg_audit_logs_no_update
  BEFORE UPDATE ON audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_modification();

DROP TRIGGER IF EXISTS trg_audit_logs_no_delete ON audit_logs;
CREATE TRIGGER trg_audit_logs_no_delete
  BEFORE DELETE ON audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_modification();

DROP TRIGGER IF EXISTS trg_audit_checkpoints_no_update ON audit_checkpoints;
CREATE TRIGGER trg_audit_checkpoints_no_update
  BEFORE UPDATE ON audit_checkpoints
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_modification();

DROP TRIGGER IF EXISTS trg_audit_checkpoints_no_delete ON audit_checkpoints;
CREATE TRIGGER trg_audit_checkpoints_no_delete
  BEFORE DELETE ON audit_checkpoints
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_modification();

INSERT INTO schema_migrations (version)
VALUES ('002_audit_immutability')
ON CONFLICT (version) DO NOTHING;

COMMIT;
