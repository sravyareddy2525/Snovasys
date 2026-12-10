"use client";

import React, { useEffect, useState } from "react";
import { ShieldAlert, KeyRound, Ban, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatUtcTimestamp } from "@/lib/utils";

interface SecurityData {
  metrics: {
    documentsOwned: number;
    activeAccessGrants: number;
    revokedPermissions: number;
  };
  recentLogins: Array<{
    id: string;
    action: string;
    outcome: string;
    created_at: string;
    metadata: Record<string, unknown>;
  }>;
  deniedAttempts: Array<{
    id: string;
    action: string;
    document_id: string | null;
    created_at: string;
    metadata: Record<string, unknown>;
  }>;
}

export default function SecurityCentrePage() {
  const [data, setData] = useState<SecurityData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/dashboard", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Security Centre
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Verified authentication events, denied access attempts, and live grant counts.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <ShieldCheck className="h-4 w-4 text-emerald-600" />
            Active Collaborator Grants
          </div>
          <div className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900">
            {loading ? <Skeleton className="h-7 w-10" /> : data?.metrics.activeAccessGrants ?? 0}
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <Ban className="h-4 w-4 text-rose-600" />
            Revoked Collaborators
          </div>
          <div className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900">
            {loading ? <Skeleton className="h-7 w-10" /> : data?.metrics.revokedPermissions ?? 0}
          </div>
        </Card>

        <Card className="p-4">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <ShieldAlert className="h-4 w-4 text-amber-600" />
            Denied Attempts (Your Docs)
          </div>
          <div className="mt-2.5 text-2xl font-semibold tracking-tight text-slate-900">
            {loading ? <Skeleton className="h-7 w-10" /> : data?.deniedAttempts.length ?? 0}
          </div>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="flex items-center gap-2 text-sm font-medium text-slate-900">
              <KeyRound className="h-4 w-4 text-violet-600" />
              Recent Login Activity
            </h2>
          </CardHeader>
          <CardContent className="p-4">
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-11 w-full" />
                ))}
              </div>
            ) : !data || data.recentLogins.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No login events recorded.
              </p>
            ) : (
              <div className="space-y-2">
                {data.recentLogins.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-2.5 text-xs"
                  >
                    <Badge variant={evt.outcome === "SUCCESS" ? "emerald" : "red"}>
                      {evt.action} ({String(evt.metadata?.method ?? "credentials")})
                    </Badge>
                    <span className="font-mono text-[11px] text-slate-500">
                      {formatUtcTimestamp(evt.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="flex items-center gap-2 text-sm font-medium text-slate-900">
              <ShieldAlert className="h-4 w-4 text-rose-600" />
              Denied Access Attempts on Your Documents
            </h2>
          </CardHeader>
          <CardContent className="p-4">
            {loading ? (
              <div className="space-y-2">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-12 w-full" />
                ))}
              </div>
            ) : !data || data.deniedAttempts.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-500">
                No unauthorised access attempts recorded.
              </p>
            ) : (
              <div className="space-y-2">
                {data.deniedAttempts.map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-mono font-medium text-rose-700">
                        ACCESS_DENIED • {String(evt.metadata?.operation ?? "")}
                      </p>
                      <p className="mt-0.5 text-[11px] text-rose-600">
                        {String(evt.metadata?.reason ?? "Unauthorised")}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">
                      {formatUtcTimestamp(evt.created_at)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
