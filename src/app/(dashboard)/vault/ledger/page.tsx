"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  RefreshCw,
  Lock,
  History,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatUtcTimestamp } from "@/lib/utils";
import type { AuditLogRecord, AuditVerificationResult } from "@/types";

export default function TrustLedgerPage() {
  const { notify } = useToast();
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalEntries, setTotalEntries] = useState(0);
  const pageSize = 15;
  const [verifying, setVerifying] = useState(false);
  const [verification, setVerification] =
    useState<AuditVerificationResult | null>(null);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/audit?page=${page}&pageSize=${pageSize}`,
        { cache: "no-store" }
      );
      const data = await res.json();
      if (res.ok) {
        setLogs(data.logs ?? []);
        if (data.pagination) {
          setTotalPages(data.pagination.totalPages);
          setTotalEntries(data.pagination.total);
        }
      }
    } finally {
      setLoading(false);
    }
  }, [page]);

  useEffect(() => {
    loadLogs();
  }, [loadLogs]);

  async function handleVerify() {
    setVerifying(true);
    try {
      const res = await fetch("/api/audit/verify", { method: "POST" });
      const data = await res.json();
      if (res.ok && data.verification) {
        setVerification(data.verification);
        notify({
          type: data.verification.valid ? "success" : "error",
          title: data.verification.valid
            ? "Ledger integrity verified"
            : "Ledger tampering detected",
          description: data.verification.valid
            ? `${data.verification.totalEntries} entries verified against HMAC-SHA256 chain & checkpoint.`
            : data.verification.reason || "Hash chain verification failed.",
        });
      }
    } finally {
      setVerifying(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            The Trust Ledger
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Append-only, HMAC-SHA256 hash-chained audit history.
          </p>
        </div>

        <Button onClick={handleVerify} loading={verifying}>
          <RefreshCw className={`h-3.5 w-3.5 ${verifying ? "animate-spin" : ""}`} />
          Verify Ledger Integrity
        </Button>
      </div>

      {verification && (
        <div
          className={`flex items-start gap-3 rounded-xl border p-4 ${
            verification.valid
              ? "border-emerald-200 bg-emerald-50 text-emerald-900"
              : "border-rose-200 bg-rose-50 text-rose-900"
          }`}
        >
          {verification.valid ? (
            <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
          ) : (
            <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
          )}
          <div className="text-xs">
            <p className="font-medium">
              {verification.valid
                ? "Integrity Verified: Hash chain & checkpoint intact"
                : "Integrity Failure Detected"}
            </p>
            <p className="mt-1 font-mono opacity-85">
              Entries: {verification.totalEntries} • Last Seq: #
              {verification.lastSequenceNumber} • Checkpoint:{" "}
              {verification.checkpointVerified ? "Verified" : "Failed"}
              {verification.reason ? ` • ${verification.reason}` : ""}
            </p>
          </div>
        </div>
      )}

      <div className="space-y-2.5">
        {loading ? (
          <div className="space-y-2.5">
            {[1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-20 w-full rounded-xl" />
            ))}
          </div>
        ) : logs.length === 0 ? (
          <EmptyState
            icon={History}
            title="No audit entries found"
            description="Security events will appear here in chronological order."
          />
        ) : (
          logs.map((log) => (
            <Card key={log.id} className="p-4 hover:border-slate-300">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-600">
                    #{log.sequence_number}
                  </span>
                  <span className="font-mono text-xs font-medium text-violet-700">
                    {log.action}
                  </span>
                  <Badge variant={log.outcome === "SUCCESS" ? "emerald" : "red"}>
                    {log.outcome}
                  </Badge>
                </div>
                <span className="font-mono text-[11px] text-slate-500">
                  {formatUtcTimestamp(log.created_at)}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600">
                <span>
                  Actor:{" "}
                  <span className="font-medium text-slate-900">
                    {log.actor_email ?? "anonymous"}
                  </span>
                </span>
                {log.document_name && (
                  <span>
                    Document:{" "}
                    <span className="font-medium text-slate-900">
                      {log.document_name}
                    </span>
                  </span>
                )}
                {log.target_user_email && (
                  <span>
                    Target:{" "}
                    <span className="font-medium text-slate-900">
                      {log.target_user_email}
                    </span>
                  </span>
                )}
              </div>

              <div className="mt-2 flex items-center gap-1.5 font-mono text-[10px] text-slate-400">
                <Lock className="h-3 w-3 text-emerald-600" />
                <span className="truncate">
                  HASH: {log.entry_hash} (PREV: {log.previous_hash.slice(0, 16)}…)
                </span>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Pagination Controls */}
      {!loading && totalEntries > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <p className="font-mono text-xs text-slate-500">
            Showing {(page - 1) * pageSize + 1}–
            {Math.min(page * pageSize, totalEntries)} of {totalEntries} events
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Previous
            </Button>
            <span className="px-2 font-mono text-xs text-slate-600">
              Page {page} of {totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
