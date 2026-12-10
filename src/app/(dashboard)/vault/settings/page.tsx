import { getAuthenticatedUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import { Lock, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";

export default async function SettingsPage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Settings
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Identity profile and active cryptographic protections.
        </p>
      </div>

      <Card>
        <CardHeader>
          <h2 className="text-sm font-medium text-slate-900">Account Identity</h2>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <dt className="text-[11px] font-medium text-slate-500">Name</dt>
              <dd className="mt-1 text-sm font-medium text-slate-900">
                {user.name}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <dt className="text-[11px] font-medium text-slate-500">Email</dt>
              <dd className="mt-1 font-mono text-xs text-slate-700">
                {user.email}
              </dd>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <dt className="text-[11px] font-medium text-slate-500">Role</dt>
              <dd className="mt-1.5">
                <Badge variant="violet">{user.role}</Badge>
              </dd>
            </div>
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
              <dt className="text-[11px] font-medium text-slate-500">
                Session Validation
              </dt>
              <dd className="mt-1.5">
                <Badge variant="emerald">
                  <ShieldCheck className="h-3 w-3" /> PostgreSQL Server-Verified
                </Badge>
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
            <Lock className="h-4 w-4 text-violet-600" />
            Active Security Guarantees
          </div>
        </CardHeader>
        <CardContent>
          <ul className="list-disc space-y-2 pl-5 text-xs leading-relaxed text-slate-600">
            <li>Passwords hashed with Argon2id (64 MiB memory cost).</li>
            <li>Documents encrypted at rest with AES-256-GCM and unique 96-bit nonces.</li>
            <li>Sessions validated against PostgreSQL on every protected API request.</li>
            <li>Audit ledger protected by HMAC-SHA256 hash chaining and DB triggers.</li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
