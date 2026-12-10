-- TrustVault Runtime Role Hardening Script
-- Run as the database owner/admin (MIGRATION_DATABASE_URL) after initial migrations.
-- Replace 'CHANGE_ME_STRONG_PASSWORD' before executing in production.

-- 1. Create restricted runtime role if it does not exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'trustvault_app') THEN
    CREATE ROLE trustvault_app LOGIN PASSWORD 'CHANGE_ME_STRONG_PASSWORD' NOSUPERUSER NOCREATEDB NOCREATEROLE;
  END IF;
END
$$;

-- 2. Grant schema usage
GRANT USAGE ON SCHEMA public TO trustvault_app;

-- 3. Grant standard CRUD on mutable application tables
GRANT SELECT, INSERT, UPDATE, DELETE ON users, accounts, sessions, verification_tokens, documents, document_permissions, rate_limits TO trustvault_app;

-- 4. Grant read-only on schema_migrations
GRANT SELECT ON schema_migrations TO trustvault_app;

-- 5. Grant STRICT APPEND-ONLY (SELECT, INSERT only) on audit tables
-- Explicitly revoke UPDATE, DELETE, TRUNCATE so runtime credentials cannot alter or truncate the Trust Ledger.
REVOKE ALL ON audit_logs, audit_checkpoints FROM trustvault_app;
GRANT SELECT, INSERT ON audit_logs, audit_checkpoints TO trustvault_app;
