"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  FileLock2,
  Users,
  ShieldCheck,
  ZapOff,
  ArrowRight,
  FileText,
  Clock,
  Lock,
} from "lucide-react";
import { UploadDropzone } from "@/components/vault/UploadDropzone";
import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatBytes, formatUtcTimestamp } from "@/lib/utils";
import type { AuditLogRecord, DocumentWithSharingSummary } from "@/types";

interface DashboardData {
  metrics: {
    documentsOwned: number;
    documentsSharedWithMe: number;
    activeAccessGrants: number;
    revokedPermissions: number;
  };
  recentDocuments: DocumentWithSharingSummary[];
  recentActivity: AuditLogRecord[];
}

export default function VaultOverviewPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/dashboard", { cache: "no-store" });
      if (res.ok) {
        setData(await res.json());
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const metricCards = [
    {
      label: "Documents Owned",
      value: data?.metrics.documentsOwned ?? 0,
      icon: FileLock2,
      iconClass: "text-violet-600 bg-violet-50 border-violet-200",
    },
    {
      label: "Shared With Me",
      value: data?.metrics.documentsSharedWithMe ?? 0,
      icon: Users,
      iconClass: "text-sky-600 bg-sky-50 border-sky-200",
    },
    {
      label: "Active Access Grants",
      value: data?.metrics.activeAccessGrants ?? 0,
      icon: ShieldCheck,
      iconClass: "text-emerald-600 bg-emerald-50 border-emerald-200",
    },
    {
      label: "Revoked Permissions",
      value: data?.metrics.revokedPermissions ?? 0,
      icon: ZapOff,
      iconClass: "text-rose-600 bg-rose-50 border-rose-200",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Vault Overview
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Live document inventory, collaborator grants, and cryptographic audit activity.
        </p>
      </div>

      {/* Metrics */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metricCards.map((m) => (
          <Card key={m.label}>
            <CardContent className="p-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">
                  {m.label}
                </span>
                <div className={`rounded-lg border p-1.5 ${m.iconClass}`}>
                  <m.icon className="h-3.5 w-3.5" />
                </div>
              </div>
              <div className="mt-3 text-2xl font-semibold tracking-tight text-slate-900">
                {loading ? <Skeleton className="h-7 w-12" /> : m.value}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Quick Upload */}
      <UploadDropzone onUploaded={loadDashboard} />

      {/* Recent Documents & Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <h2 className="text-sm font-medium text-slate-900">
              Recent Documents
            </h2>
            <Link
              href="/vault/my-vault"
              className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 transition hover:text-violet-700"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-4">
            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : !data || data.recentDocuments.length === 0 ? (
              <EmptyState
                icon={Lock}
                title="No documents yet"
                description="Upload your first confidential document above to encrypt and store it."
              />
            ) : (
              <div className="space-y-2">
                {data.recentDocuments.map((doc) => (
                  <div
                    key={doc.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 transition hover:border-slate-300"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <FileText className="h-4 w-4 shrink-0 text-violet-600" />
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-slate-900">
                          {doc.display_name}
                        </p>
                        <p className="font-mono text-[11px] text-slate-500">
                          {formatBytes(doc.size_bytes)} •{" "}
                          {doc.active_collaborators ?? 0} collaborators
                        </p>
                      </div>
                    </div>
                    <Badge variant="emerald">Private</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <h2 className="text-sm font-medium text-slate-900">
              Recent Security Activity
            </h2>
            <Link
              href="/vault/ledger"
              className="inline-flex items-center gap-1 text-xs font-medium text-violet-600 transition hover:text-violet-700"
            >
              Open Ledger <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </CardHeader>
          <CardContent className="p-4">
            {loading ? (
              <div className="space-y-2.5">
                {[1, 2, 3].map((i) => (
                  <Skeleton key={i} className="h-14 w-full" />
                ))}
              </div>
            ) : !data || data.recentActivity.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="No activity recorded"
                description="Security events will appear here as actions occur."
              />
            ) : (
              <div className="space-y-2">
                {data.recentActivity.slice(0, 6).map((evt) => (
                  <div
                    key={evt.id}
                    className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs font-medium text-slate-800">
                          {evt.action}
                        </span>
                        <Badge
                          variant={
                            evt.outcome === "SUCCESS" ? "emerald" : "red"
                          }
                        >
                          {evt.outcome}
                        </Badge>
                      </div>
                      <p className="mt-1 flex items-center gap-1 font-mono text-[11px] text-slate-500">
                        <Clock className="h-3 w-3" />
                        {formatUtcTimestamp(evt.created_at)}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      #{evt.sequence_number}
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
