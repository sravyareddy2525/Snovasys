import { redirect } from "next/navigation";
import { getAuthenticatedUser } from "@/lib/auth/session";
import { listAllAuditLogsForAdmin } from "@/repositories/audit.repository";
import { formatUtcTimestamp } from "@/lib/utils";
import { Shield } from "lucide-react";
import { Card } from "@/components/ui/Card";

export default async function AdminConsolePage() {
  const user = await getAuthenticatedUser();
  if (!user) redirect("/login");
  if (user.role !== "ADMIN") {
    redirect("/vault");
  }

  const logs = await listAllAuditLogsForAdmin(50);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-violet-200 bg-violet-50 text-violet-600">
          <Shield className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Admin Console
          </h1>
          <p className="text-xs text-slate-500">
            Authorised administrative audit view. Note: ADMIN role does not grant automatic access to confidential document contents.
          </p>
        </div>
      </div>

      <div className="space-y-2">
        {logs.map((log) => (
          <Card
            key={log.id}
            className="flex flex-wrap items-center justify-between gap-2 p-3 text-xs"
          >
            <div>
              <span className="font-mono font-medium text-violet-700">
                #{log.sequence_number} {log.action}
              </span>
              <span className="ml-2 text-slate-600">
                {log.actor_email ?? "anonymous"} • {log.outcome}
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              {formatUtcTimestamp(log.created_at)}
            </span>
          </Card>
        ))}
      </div>
    </div>
  );
}
