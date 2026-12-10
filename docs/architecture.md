# TrustVault Architecture

## 1. Layered Modular Architecture

TrustVault separates presentation, HTTP transport, authentication, authorisation policy, domain services, data repositories, encrypted object storage, and tamper-evident auditing into distinct layers.

```mermaid
flowchart TD
    Client["Browser / API Client (Untrusted)"] -->|HTTPS + HttpOnly Cookie| Edge["Next.js App Router & Security Headers"]
    Edge --> API["API Route Handlers (Zod Validation + CSRF)"]
    API --> Auth["Authentication Layer (Auth.js + Argon2id + Rate Limiter)"]
    API --> Policy["Centralised Authorisation Policy (Default Deny)"]
    API --> Service["Domain Service Layer (Transactions + Business Rules)"]
    Policy --> Repo["Repository Layer (Raw Parameterised SQL via pg)"]
    Service --> Repo
    Service --> Storage["Private Object Storage (R2 / S3 + AES-256-GCM)"]
    Service --> Audit["Audit Integrity Layer (HMAC-SHA256 Hash Chain)"]
    Repo --> DB[("Neon PostgreSQL (trustvault_app role)")]
    Audit --> DB
```

### Layer Responsibilities

1. **Presentation Layer (`src/app/`, `src/components/`)**: UI rendering, loading skeletons, confirmation dialogs, and Vault Lens preview viewer. Contains zero security enforcement or business logic.
2. **API Route Handlers (`src/app/api/`)**: Parses requests, validates input with Zod schemas, enforces CSRF/origin checks, invokes authentication and centralised authorisation, delegates to services, and maps errors via a centralised error handler.
3. **Authentication Layer (`src/lib/auth/`)**: Auth.js with custom PostgreSQL adapter (no Prisma), Argon2id password hashing, Google OAuth 2.0 with strict account-linking policy, and persistent PostgreSQL-backed rate limiting.
4. **Authorisation Policy Layer (`src/policies/`)**: Single source of truth answering:
   - `canViewDocument(actor, documentId)`
   - `canDownloadDocument(actor, documentId)`
   - `canShareDocument(actor, documentId)`
   - `canRevokeAccess(actor, documentId)`
   - `canDeleteDocument(actor, documentId)`
   - `canReadAuditHistory(actor, documentId)`
   - Default-deny on all operations; always queries live database state.
5. **Service Layer (`src/services/`)**: Coordinates atomic PostgreSQL transactions pairing state mutations with audit log appends, orchestrates file encryption/decryption, PDF rasterisation, and cleanup of orphaned storage objects on failure.
6. **Repository Layer (`src/repositories/`)**: Pure data-access functions using `pg` with parameterised `$1, $2, ...` queries. Zero string interpolation of untrusted values.
7. **Private Storage Layer (`src/lib/storage/`)**: S3/R2 client with random internal storage keys and AES-256-GCM authenticated encryption (unique 96-bit IV per object). Never exposes bucket URLs or permanent signed URLs.
8. **Audit Integrity Layer (`src/lib/security/audit.ts`)**: Serialises concurrent writes with `pg_advisory_xact_lock`, computes deterministic HMAC-SHA256 `entry_hash` chained to `previous_hash`, and maintains signed chain-head checkpoints.

---

## 2. Trust Boundaries

| Boundary | Untrusted Side | Trusted Side | Controls Enforced |
|---|---|---|---|
| **TB1: Client ↔ Next.js Server** | Browser DOM, URLs, query params, JSON bodies, headers | Next.js API Route Handlers & Server Components | TLS, HttpOnly/SameSite/Secure session cookies, Zod validation, CSRF Origin check, CSP headers |
| **TB2: Auth ↔ OAuth Provider** | Google OAuth callback & ID token | Auth.js callback & User Identity Service | State/PKCE validation, verified email check, explicit account-linking policy (no silent email takeover) |
| **TB3: Application ↔ PostgreSQL** | `trustvault_app` runtime role | Neon PostgreSQL (`audit_logs`, `audit_checkpoints`) | Parameterised queries, DB constraints, `BEFORE UPDATE/DELETE` triggers, `REVOKE UPDATE/DELETE/TRUNCATE` on audit tables |
| **TB4: Application ↔ Object Storage** | Private R2/S3 bucket | Server-side Storage Service | Random UUID storage keys, AES-256-GCM encryption at rest, server-proxied streaming only |
| **TB5: Viewer ↔ Document Content** | Authenticated VIEW recipient's browser | Server-side Vault Lens renderer | Server-side PDF rasterisation & derived image previews; original file never sent to VIEW users |

---

## 3. Centralised Authorisation Strategy

1. **Identity Resolution**: Every protected route resolves the caller exclusively from the server-side `sessions` table via Auth.js HttpOnly session cookies. Client-supplied `userId`, `role`, or `email` fields are ignored.
2. **Default Deny**: If the session is missing, expired, or the user/document does not exist (or `deleted_at IS NOT NULL`), access is denied.
3. **Live DB Consultation**: Every `view`, `preview/:page`, `download`, `share`, `revoke`, `delete`, and `audit` request queries `documents` and `document_permissions` (`WHERE revoked_at IS NULL`) inside PostgreSQL. Permissions are never cached in JWT claims or client state.
4. **Non-Leaky Responses**: Unauthorised access to a document returns `403` or `404` consistently without leaking whether a UUID exists to strangers, and logs an `ACCESS_DENIED` audit event.
5. **Kill Switch Semantics**: Revoking a permission sets `revoked_at = NOW()` and appends a `REVOKE` audit entry in the same transaction. Any request authorised after commit immediately sees `revoked_at IS NOT NULL` and is denied.

---

## 4. Key Security Risks & Design Mitigations

- **Immediate Revocation vs. In-Flight Streams**: Once a download stream has started, previously transmitted TCP bytes cannot be recalled, though new range/download/preview requests are blocked immediately upon `REVOKE` commit.
- **Browser Screenshot Limitation**: No web application can prevent OS-level screenshots or screen recording of rendered pixels. Vault Lens guarantees that `VIEW` recipients never receive the original file bytes or raw PDF.
- **Audit Hash-Chain Trust Boundary**: HMAC-SHA256 chaining + `trustvault_app` role restrictions + triggers prevent application-level tampering and detect database-level edits, intermediate deletions, and tail truncation (via `audit_checkpoints`). However, a rogue database superuser who also compromises the external `AUDIT_HMAC_SECRET` and `AUDIT_CHECKPOINT_SECRET` could forge a new chain.
- **Serverless Cold Starts & Rate Limiting**: In-memory rate limiters reset across Vercel serverless instances; therefore, rate limiting is persisted in PostgreSQL (`rate_limits` table).
