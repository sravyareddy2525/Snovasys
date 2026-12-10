# TrustVault — Confidential by Design

**Your documents. Your rules. Your trust.**

TrustVault is a security-critical document-sharing SaaS application built with **Next.js App Router**, **TypeScript (strict mode)**, **Neon PostgreSQL (`pg` raw parameterised SQL, no ORM)**, **Auth.js**, **Argon2id**, **AES-256-GCM encrypted private object storage**, and an **append-only, HMAC-SHA256 hash-chained audit ledger**.

---

## Architecture Overview

```
Browser / API Client (Untrusted)
  │  HTTPS + HttpOnly SameSite=Lax Cookie
  ▼
Next.js App Router & Security Headers (CSP, HSTS, X-Frame-Options: DENY)
  │
  ├──► Auth Layer (Auth.js v5 + Custom PG Adapter + Argon2id + PG Rate Limiter)
  ├──► Centralised Authorisation Policy (Default Deny, Live DB Consultation)
  ├──► Domain Services (Atomic Transactions + Orphan Cleanup)
  │       ├──► Private Object Storage (R2 / S3 + AES-256-GCM 96-bit Nonce)
  │       └──► Audit Integrity Layer (pg_advisory_xact_lock + HMAC-SHA256 Chain)
  └──► Repository Layer (Raw Parameterised SQL via pg)
          ▼
     Neon PostgreSQL (trustvault_app least-privilege role + immutability triggers)
```

---

## Technology Stack

- **Framework**: Next.js 15 (App Router), React 19, TypeScript (`strict: true`)
- **Styling & UI**: Tailwind CSS, Framer Motion, Lucide React
- **Database**: Neon PostgreSQL via `pg` (raw parameterised SQL, zero ORM/Prisma)
- **Authentication**: Auth.js v5 (`next-auth`), Credentials (Argon2id) + Google OAuth 2.0
- **Storage**: Private Cloudflare R2 / AWS S3 (`@aws-sdk/client-s3`) with AES-256-GCM encryption at rest
- **Validation**: Zod + magic-byte file signature verification
- **Testing**: Vitest (unit + PostgreSQL security/integration tests), Playwright (E2E)

---

## Key Security Guarantees

1. **Private by Default**: Uploaded documents are encrypted with AES-256-GCM (unique 96-bit IV per object) and stored under random UUID keys in private storage.
2. **Centralised Authorisation**: Every request resolves identity from the PostgreSQL `sessions` table and checks live `documents` and `document_permissions` (`WHERE revoked_at IS NULL`).
3. **VIEW vs DOWNLOAD Enforcement**: `VIEW` recipients receive derived, watermarked previews via **Vault Lens** and are blocked from `/api/documents/:id/download`.
4. **Immediate Revocation (Kill Switch)**: Revoking a collaborator sets `revoked_at` and appends a `REVOKE` audit event in one atomic transaction. Subsequent requests are denied immediately.
5. **Tamper-Evident Audit Ledger (The Trust Ledger)**: `audit_logs` is protected by `BEFORE UPDATE/DELETE` triggers, least-privilege `trustvault_app` grants, `pg_advisory_xact_lock` serialisation, HMAC-SHA256 hash chaining, and signed `audit_checkpoints`.

---

## Known Limitations

- **In-flight download streams**: Bytes already transmitted over an active TCP connection cannot be recalled after Kill Switch revocation, though all new requests are denied immediately.
- **Browser screen capture**: Vault Lens prevents `VIEW` recipients from downloading original files or raw PDFs, but cannot prevent OS-level screenshots.
- **Infrastructure compromise**: A database superuser who also compromises external `AUDIT_HMAC_SECRET` and `AUDIT_CHECKPOINT_SECRET` could rewrite the audit chain.

---

## Local Setup & Installation

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your values:
```bash
cp .env.example .env
```

Required variables:
- `DATABASE_URL` / `MIGRATION_DATABASE_URL`: Neon PostgreSQL connection string
- `AUTH_SECRET`: 32+ byte random hex string
- `FILE_ENCRYPTION_KEY`: 64-character hex string (32 bytes for AES-256-GCM)
- `AUDIT_HMAC_SECRET`: 32+ byte random secret for audit hash chain
- `AUDIT_CHECKPOINT_SECRET`: 32+ byte random secret for chain checkpoints
- `AUTH_GOOGLE_ID` / `AUTH_GOOGLE_SECRET`: Google OAuth 2.0 credentials (optional for local credentials-only testing)
- `STORAGE_ENDPOINT` / `STORAGE_ACCESS_KEY_ID` / `STORAGE_SECRET_ACCESS_KEY` / `STORAGE_BUCKET`: Cloudflare R2 or AWS S3 private bucket (required on Vercel; local dev falls back to `.vault_blobs/` outside `public/`)

### 3. Run Database Migrations
```bash
npm run db:migrate
```
*(Optional production hardening)* Run `database/scripts/setup_runtime_role.sql` as database owner to create the least-privilege `trustvault_app` role.

### 4. Seed Demo Accounts (Optional)
```bash
npm run db:seed
```

### 5. Run Development Server
```bash
npm run dev
```

### 6. Run Tests
```bash
npm run typecheck
npm test
npm run test:security
```

---

## Deployment on Vercel

1. Push the repository to a **private** GitHub repository.
2. Import the project in Vercel and configure all environment variables from `.env.example`.
3. Set `AUTH_URL` to your production `https://...` URL and add `<AUTH_URL>/api/auth/callback/google` to Google Cloud Console OAuth redirect URIs.
4. Ensure `STORAGE_*` variables point to your private R2/S3 bucket (Vercel serverless filesystem is ephemeral).
5. Deploy!
