import Link from "next/link";
import {
  Lock,
  ShieldCheck,
  Zap,
  FileCheck2,
  ArrowRight,
  Eye,
  Database,
  HelpCircle,
} from "lucide-react";
import { TrustVaultLogo } from "@/components/ui/TrustVaultLogo";
import { VaultIllustration } from "@/components/landing/VaultIllustration";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

const features = [
  {
    icon: Lock,
    title: "Private by default",
    description:
      "Every uploaded document is encrypted with AES-256-GCM using a unique 96-bit nonce and stored in a private object bucket with random internal keys.",
  },
  {
    icon: ShieldCheck,
    title: "Granular access control",
    description:
      "Assign explicit VIEW or DOWNLOAD permissions per collaborator. VIEW recipients inspect watermarked previews in Vault Lens without receiving the original file.",
  },
  {
    icon: Zap,
    title: "Instant revocation",
    description:
      "The Kill Switch revokes database permissions and logs an audit entry in one atomic transaction. Every subsequent request checks live database state.",
  },
  {
    icon: FileCheck2,
    title: "Verifiable audit history",
    description:
      "The Trust Ledger appends every login, upload, view, download, share, and denial to an HMAC-SHA256 hash chain protected by database triggers and checkpoints.",
  },
];

const steps = [
  {
    step: "01",
    title: "Upload & Encrypt",
    text: "Files are validated by magic bytes, encrypted with AES-256-GCM, and assigned a random storage key.",
  },
  {
    step: "02",
    title: "Grant Exact Access",
    text: "Share with registered users using VIEW (Vault Lens only) or DOWNLOAD (original file access).",
  },
  {
    step: "03",
    title: "Revoke & Verify",
    text: "Trigger the Kill Switch at any time and verify the tamper-evident Trust Ledger hash chain.",
  },
];

const faqs = [
  {
    q: "Can a VIEW-only recipient download the original file?",
    a: "No. The download endpoint enforces DOWNLOAD or OWNER authority on the server. VIEW users only receive derived, watermarked previews via Vault Lens.",
  },
  {
    q: "How fast does Kill Switch revocation take effect?",
    a: "Immediately upon database commit. TrustVault never caches permissions in JWT claims or client state—every request queries PostgreSQL directly. Bytes already delivered on an active TCP download stream cannot be recalled.",
  },
  {
    q: "Can browser previews prevent screenshots?",
    a: "No browser-based viewer can prevent OS-level screenshots or physical cameras. Vault Lens guarantees that VIEW users cannot obtain the original file through application download endpoints.",
  },
  {
    q: "How is the audit log protected against tampering?",
    a: "Audit records are append-only via database triggers, restricted runtime DB privileges, transaction-level locking, and an HMAC-SHA256 hash chain with signed checkpoints.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-6">
          <Link href="/" className="focus-visible:outline-none">
            <TrustVaultLogo className="h-7 w-7" showWordmark />
          </Link>
          <nav
            className="hidden items-center gap-8 text-[13px] font-medium text-slate-600 md:flex"
            aria-label="Primary"
          >
            <a href="#capabilities" className="transition hover:text-slate-900">
              Capabilities
            </a>
            <a href="#how-it-works" className="transition hover:text-slate-900">
              How It Works
            </a>
            <a href="#faq" className="transition hover:text-slate-900">
              FAQ
            </a>
          </nav>
          <div className="flex items-center gap-2.5">
            <Link
              href="/login"
              className="rounded-lg px-3 py-1.5 text-[13px] font-medium text-slate-600 transition hover:bg-slate-100 hover:text-slate-900"
            >
              Sign In
            </Link>
            <Link
              href="/vault"
              className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-3.5 py-1.5 text-[13px] font-medium text-white shadow-sm transition hover:bg-violet-700"
            >
              Enter Your Vault
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="vault-grid-bg border-b border-slate-200 bg-white">
        <div className="mx-auto grid max-w-6xl items-center gap-12 px-6 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <Badge variant="violet" className="mb-5">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Your documents. Your rules. Your trust.
            </Badge>
            <h1 className="text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl lg:text-[42px] lg:leading-[1.15]">
              Confidential by nature.{" "}
              <span className="text-violet-600">Protected by design.</span>
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-slate-600">
              Share sensitive documents without losing control over who can
              access them. Enforce server-side VIEW and DOWNLOAD policies,
              revoke access instantaneously, and verify every event in a
              tamper-evident audit ledger.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link
                href="/vault"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-violet-600 px-5 text-sm font-medium text-white shadow-sm transition hover:bg-violet-700"
              >
                Enter Your Vault
                <ArrowRight className="h-4 w-4" />
              </Link>
              <a
                href="#how-it-works"
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-5 text-sm font-medium text-slate-700 shadow-xs transition hover:border-slate-300 hover:bg-slate-50"
              >
                Explore How It Works
              </a>
            </div>
          </div>

          <VaultIllustration />
        </div>
      </section>

      {/* Capabilities */}
      <section id="capabilities" className="mx-auto max-w-6xl px-6 py-20">
        <div className="mb-10 max-w-xl">
          <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
            Enforced at every layer, never on the client alone
          </h2>
          <p className="mt-2 text-sm text-slate-600">
            Every permission check, encryption operation, and audit append is
            executed server-side against authoritative PostgreSQL state.
          </p>
        </div>

        <div className="grid gap-5 md:grid-cols-2">
          {features.map((item) => (
            <Card key={item.title} className="p-6 hover:border-slate-300">
              <div className="mb-4 flex h-9 w-9 items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-violet-600">
                <item.icon className="h-4 w-4" />
              </div>
              <h3 className="text-base font-medium text-slate-900">
                {item.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">
                {item.description}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* How It Works */}
      <section
        id="how-it-works"
        className="border-y border-slate-200 bg-white py-20"
      >
        <div className="mx-auto max-w-6xl px-6">
          <div className="mb-10 flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <h2 className="text-2xl font-semibold tracking-tight text-slate-900">
                How TrustVault works
              </h2>
              <p className="mt-2 text-sm text-slate-600">
                Three verifiable steps from encrypted upload to instant
                revocation.
              </p>
            </div>
            <div className="flex items-center gap-4 font-mono text-xs text-slate-500">
              <span className="inline-flex items-center gap-1.5">
                <Eye className="h-3.5 w-3.5 text-violet-600" /> Vault Lens
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Database className="h-3.5 w-3.5 text-emerald-600" /> Raw SQL +
                Triggers
              </span>
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-3">
            {steps.map((s) => (
              <Card key={s.step} className="bg-slate-50/70 p-6">
                <span className="font-mono text-xs font-medium text-violet-600">
                  STEP {s.step}
                </span>
                <h3 className="mt-2 text-base font-medium text-slate-900">
                  {s.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-600">
                  {s.text}
                </p>
              </Card>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section id="faq" className="mx-auto max-w-4xl px-6 py-20">
        <div className="mb-8 flex items-center gap-2.5">
          <HelpCircle className="h-5 w-5 text-violet-600" />
          <h2 className="text-xl font-semibold tracking-tight text-slate-900">
            Frequently asked questions
          </h2>
        </div>
        <div className="space-y-3">
          {faqs.map((faq) => (
            <Card key={faq.q} className="p-5">
              <h3 className="text-sm font-medium text-slate-900">{faq.q}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                {faq.a}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-200 bg-white py-8">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 text-xs text-slate-500 sm:flex-row">
          <TrustVaultLogo className="h-6 w-6" showWordmark />
          <p>TrustVault — Confidential by Design. All access server-verified.</p>
        </div>
      </footer>
    </div>
  );
}
