"use client";

import React, { useCallback, useEffect, useState } from "react";
import { X, Shield, Download, ZapOff, UserPlus, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import type { PermissionLevel, PermissionRecord } from "@/types";

export function ShareDialog({
  documentId,
  documentName,
  onClose,
  onUpdated,
}: {
  documentId: string;
  documentName: string;
  onClose: () => void;
  onUpdated?: () => void;
}) {
  const { notify } = useToast();
  const [email, setEmail] = useState("");
  const [level, setLevel] = useState<PermissionLevel>("VIEW");
  const [permissions, setPermissions] = useState<PermissionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const loadPermissions = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/permissions`);
      const data = await res.json();
      if (res.ok) {
        setPermissions(data.permissions ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [documentId]);

  useEffect(() => {
    loadPermissions();
  }, [loadPermissions]);

  async function handleShare(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch(`/api/documents/${documentId}/share`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, permissionLevel: level }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify({
          type: "error",
          title: "Share failed",
          description: data?.error?.message || "Unable to grant access.",
        });
        return;
      }
      notify({
        type: "success",
        title: "Access granted",
        description: `${email} granted ${level} permission.`,
      });
      setEmail("");
      await loadPermissions();
      onUpdated?.();
    } finally {
      setSubmitting(false);
    }
  }

  async function handleChangeLevel(
    permissionId: string,
    newLevel: PermissionLevel
  ) {
    const res = await fetch(
      `/api/documents/${documentId}/permissions/${permissionId}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ permissionLevel: newLevel }),
      }
    );
    if (res.ok) {
      notify({
        type: "success",
        title: "Permission updated",
        description: `Access updated to ${newLevel}.`,
      });
      await loadPermissions();
      onUpdated?.();
    }
  }

  async function handleKillSwitch(permissionId: string, recipientEmail?: string) {
    const res = await fetch(
      `/api/documents/${documentId}/permissions/${permissionId}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      notify({
        type: "warning",
        title: "Kill Switch triggered",
        description: `Immediate revocation committed for ${recipientEmail ?? "collaborator"}.`,
      });
      await loadPermissions();
      onUpdated?.();
    } else {
      notify({
        type: "error",
        title: "Revocation failed",
      });
    }
  }

  const activePermissions = permissions.filter((p) => !p.revoked_at);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
      <Card className="w-full max-w-lg p-6 shadow-xl">
        <div className="flex items-start justify-between border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Share & Access Control
            </h2>
            <p className="mt-0.5 truncate text-xs text-slate-500">
              {documentName}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleShare} className="mt-5 space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700">
              Collaborator Email (Registered User)
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="collaborator@company.com"
              className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setLevel("VIEW")}
              className={`rounded-xl border p-3 text-left transition ${
                level === "VIEW"
                  ? "border-violet-500 bg-violet-50/70 ring-1 ring-violet-500/20"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Shield className="h-4 w-4 text-violet-600" />
                VIEW Only
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Vault Lens preview only. Original file download blocked.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setLevel("DOWNLOAD")}
              className={`rounded-xl border p-3 text-left transition ${
                level === "DOWNLOAD"
                  ? "border-emerald-500 bg-emerald-50/70 ring-1 ring-emerald-500/20"
                  : "border-slate-200 bg-white hover:bg-slate-50"
              }`}
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-900">
                <Download className="h-4 w-4 text-emerald-600" />
                DOWNLOAD
              </div>
              <p className="mt-1 text-[11px] text-slate-500">
                Can preview and download original encrypted document.
              </p>
            </button>
          </div>

          <Button type="submit" loading={submitting} className="w-full">
            <UserPlus className="h-4 w-4" />
            Grant Access
          </Button>
        </form>

        <div className="mt-6 border-t border-slate-200 pt-4">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active Collaborators ({activePermissions.length})
          </h3>

          {loading ? (
            <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading collaborators...
            </div>
          ) : activePermissions.length === 0 ? (
            <p className="mt-3 text-xs text-slate-500">
              Private — no active collaborators.
            </p>
          ) : (
            <div className="mt-3 max-h-52 space-y-2 overflow-y-auto">
              {activePermissions.map((perm) => (
                <div
                  key={perm.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-900">
                      {perm.recipient_name}
                    </p>
                    <p className="truncate font-mono text-[11px] text-slate-500">
                      {perm.recipient_email}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={perm.permission_level}
                      onChange={(e) =>
                        handleChangeLevel(
                          perm.id,
                          e.target.value as PermissionLevel
                        )
                      }
                      className="h-8 rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-700"
                    >
                      <option value="VIEW">VIEW</option>
                      <option value="DOWNLOAD">DOWNLOAD</option>
                    </select>

                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() =>
                        handleKillSwitch(perm.id, perm.recipient_email)
                      }
                      title="Kill Switch — Immediate Revocation"
                    >
                      <ZapOff className="h-3.5 w-3.5" />
                      Kill Switch
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
