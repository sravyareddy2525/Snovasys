"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Shield, Download, ZapOff, CheckCircle2, XCircle, Grid3X3 } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatUtcTimestamp } from "@/lib/utils";
import type { PermissionLevel, PermissionRecord } from "@/types";

interface MatrixRow extends PermissionRecord {
  document_name: string;
}

export default function AccessControlMatrixPage() {
  const { notify } = useToast();
  const [rows, setRows] = useState<MatrixRow[]>([]);
  const [loading, setLoading] = useState(true);

  const loadMatrix = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/access-matrix", { cache: "no-store" });
      const data = await res.json();
      if (res.ok) setRows(data.grants ?? []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadMatrix();
  }, [loadMatrix]);

  async function handleUpdate(row: MatrixRow, permissionLevel: PermissionLevel) {
    const res = await fetch(
      `/api/documents/${row.document_id}/permissions/${row.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissionLevel }),
      }
    );
    if (res.ok) {
      notify({
        type: "success",
        title: "Permission updated",
        description: `${row.recipient_email} set to ${permissionLevel}.`,
      });
      loadMatrix();
    }
  }

  async function handleKillSwitch(row: MatrixRow) {
    const res = await fetch(
      `/api/documents/${row.document_id}/permissions/${row.id}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      notify({
        type: "warning",
        title: "Kill Switch executed",
        description: `Access revoked for ${row.recipient_email}.`,
      });
      loadMatrix();
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Access Control Matrix
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Authoritative overview of all collaborators and instant Kill Switch controls.
        </p>
      </div>

      {!loading && rows.length === 0 ? (
        <EmptyState
          icon={Grid3X3}
          title="No active or historical grants"
          description="Share a document from My Vault to manage collaborator permissions here."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-[11px] font-medium uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3">Document</th>
                  <th className="px-4 py-3">Collaborator</th>
                  <th className="px-4 py-3">Permission</th>
                  <th className="px-4 py-3">Granted</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-4 py-8 text-center text-xs text-slate-500"
                    >
                      Loading access matrix...
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => {
                    const active = !row.revoked_at;
                    return (
                      <tr
                        key={row.id}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td className="px-4 py-3 text-xs font-medium text-slate-900">
                          {row.document_name}
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-xs font-medium text-slate-800">
                            {row.recipient_name}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {row.recipient_email}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge
                            variant={
                              row.permission_level === "DOWNLOAD"
                                ? "emerald"
                                : "violet"
                            }
                          >
                            {row.permission_level === "DOWNLOAD" ? (
                              <Download className="h-3 w-3" />
                            ) : (
                              <Shield className="h-3 w-3" />
                            )}
                            {row.permission_level}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                          {formatUtcTimestamp(row.granted_at)}
                        </td>
                        <td className="px-4 py-3">
                          {active ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" /> Active
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-600">
                              <XCircle className="h-3.5 w-3.5" /> Revoked
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {active ? (
                            <div className="inline-flex items-center gap-2">
                              <select
                                value={row.permission_level}
                                onChange={(e) =>
                                  handleUpdate(
                                    row,
                                    e.target.value as PermissionLevel
                                  )
                                }
                                className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700 focus:border-violet-500 focus:outline-none"
                              >
                                <option value="VIEW">VIEW</option>
                                <option value="DOWNLOAD">DOWNLOAD</option>
                              </select>
                              <Button
                                variant="danger"
                                size="sm"
                                onClick={() => handleKillSwitch(row)}
                              >
                                <ZapOff className="h-3.5 w-3.5" /> Kill Switch
                              </Button>
                            </div>
                          ) : (
                            <span className="font-mono text-[11px] text-slate-400">
                              {row.revoked_at
                                ? formatUtcTimestamp(row.revoked_at)
                                : ""}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
