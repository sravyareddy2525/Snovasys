# TrustVault AI Development Journal (`PROMPTS.md`)

This journal records real AI-assisted engineering decisions, issues encountered, and corrections made throughout the development of TrustVault.

---

## Phase 1: Architecture, Threat Model & Database Migrations

- **Date**: 2026-12-05
- **Task**: Initial system architecture, threat model (`THREATS.md`), environment configuration (`.env.example`), and raw SQL migrations (`001_initial_schema.sql`, `002_audit_immutability.sql`, `003_indexes.sql`, `setup_runtime_role.sql`).
- **Issues / Risks Identified**:
  - *Audit preservation on document deletion*: Using `ON DELETE CASCADE` or `ON DELETE SET NULL` on `audit_logs.document_id` would lose audit linkage if a document were deleted. Resolved by using soft-deletion (`documents.deleted_at`) and `ON DELETE RESTRICT` on `audit_logs.document_id`.
  - *Managed PostgreSQL role creation*: Separated `CREATE ROLE trustvault_app` into `database/scripts/setup_runtime_role.sql` so core migrations (`001`–`003`) run cleanly on Neon without requiring `CREATEROLE` in the migration runner.

---

## Phases 2–8: Full-Stack Implementation, Neon Migrations & Adversarial Testing

- **Date**: 2026-12-05
- **Task**: Implemented Next.js 15 App Router application, Auth.js v5 custom PG adapter + Argon2id + Google OAuth, centralised authorisation policies, AES-256-GCM storage, Vault Lens previews, Kill Switch revocation, The Trust Ledger, and Vitest unit + adversarial security tests.
- **Issues Identified & Fixed During Verification**:
  1. **TypeScript `TS2688` implicit `@types` resolution**: `npm run typecheck` initially failed looking for transitive type definitions (`bcryptjs`, `jsonwebtoken`, `ms`, etc.). Fixed by adding `"types": ["node"]` in `tsconfig.json`.
  2. **Vitest picking up Playwright E2E spec**: `npm test` initially attempted to run `tests/e2e/smoke.spec.ts` under Vitest. Fixed by excluding `tests/e2e/**` in `vitest.config.ts`.
  3. **Vitest worker thread / timeout on Neon WAN latency**: `tests/security/adversarial.test.ts` initially timed out on `G4` (`30016ms > 30000ms`) due to 12 sequential WAN round-trips to Neon PostgreSQL. Fixed by switching Vitest to `pool: "forks"`, parallelising the 3 non-owner checks in `G4` via `Promise.all`, and setting `testTimeout: 60000`.
  4. **Result**: `npm run db:migrate` applied all 3 migrations to Neon PostgreSQL; `npm run typecheck` passed with 0 errors; `npm test` passed 12/12 tests (7 unit + 5 adversarial G1–G5 security tests).
