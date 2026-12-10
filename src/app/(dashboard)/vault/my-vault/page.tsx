"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Search,
  LayoutGrid,
  List,
  Eye,
  Download,
  Share2,
  Trash2,
  History,
  FileText,
  Lock,
  Users,
} from "lucide-react";
import { UploadDropzone } from "@/components/vault/UploadDropzone";
import { ShareDialog } from "@/components/vault/ShareDialog";
import { VaultLensModal } from "@/components/vault/VaultLensModal";
import { useToast } from "@/components/ui/ToastProvider";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatBytes, formatUtcTimestamp } from "@/lib/utils";
import type { AuditLogRecord, DocumentWithSharingSummary } from "@/types";

export default function MyVaultPage() {
  const { notify } = useToast();
  const [docs, setDocs] = useState<DocumentWithSharingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
  const [search, setSearch] = useState("");
  const [mimeFilter, setMimeFilter] = useState("ALL");
  const [sort, setSort] = useState<"newest" | "oldest" | "name" | "size">("newest");

  const [shareTarget, setShareTarget] = useState<DocumentWithSharingSummary | null>(null);
  const [lensDocId, setLensDocId] = useState<string | null>(null);
  const [auditModalDoc, setAuditModalDoc] = useState<{
    name: string;
    logs: AuditLogRecord[];
  } | null>(null);

  const loadDocs = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ search, mimeType: mimeFilter, sort });
      const res = await fetch(`/api/documents?${qs.toString()}`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (res.ok) {
        setDocs(data.documents ?? []);
      }
    } finally {
      setLoading(false);
    }
  }, [search, mimeFilter, sort]);

  useEffect(() => {
    loadDocs();
  }, [loadDocs]);

  async function handleDelete(doc: DocumentWithSharingSummary) {
    if (!confirm(`Delete "${doc.display_name}"? Historical audit records will be preserved.`)) {
      return;
    }
    const res = await fetch(`/api/documents/${doc.id}`, { method: "DELETE" });
    if (res.ok) {
      notify({
        type: "success",
        title: "Document deleted",
        description: "Audit trail preserved in The Trust Ledger.",
      });
      loadDocs();
    } else {
      notify({ type: "error", title: "Failed to delete document" });
    }
  }

  async function handleOpenAudit(doc: DocumentWithSharingSummary) {
    const res = await fetch(`/api/documents/${doc.id}/audit`);
    const data = await res.json();
    if (res.ok) {
      setAuditModalDoc({ name: doc.display_name, logs: data.logs ?? [] });
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            My Vault
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Encrypted documents owned by you. Private by default.
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white p-1 shadow-xs">
          <button
            onClick={() => setViewMode("grid")}
            className={`rounded-md p-1.5 transition ${
              viewMode === "grid"
                ? "bg-violet-50 text-violet-700"
                : "text-slate-400 hover:text-slate-700"
            }`}
            aria-label="Grid view"
          >
            <LayoutGrid className="h-4 w-4" />
          </button>
          <button
            onClick={() => setViewMode("list")}
            className={`rounded-md p-1.5 transition ${
              viewMode === "list"
                ? "bg-violet-50 text-violet-700"
                : "text-slate-400 hover:text-slate-700"
            }`}
            aria-label="List view"
          >
            <List className="h-4 w-4" />
          </button>
        </div>
      </div>

      <UploadDropzone onUploaded={loadDocs} />

      {/* Search & Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search owned documents..."
            className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
          />
        </div>

        <select
          value={mimeFilter}
          onChange={(e) => setMimeFilter(e.target.value)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-violet-500 focus:outline-none"
        >
          <option value="ALL">All Formats</option>
          <option value="application/pdf">PDF</option>
          <option value="image/png">PNG</option>
          <option value="image/jpeg">JPEG</option>
          <option value="text/plain">Plain Text</option>
        </select>

        <select
          value={sort}
          onChange={(e) => setSort(e.target.value as typeof sort)}
          className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700 focus:border-violet-500 focus:outline-none"
        >
          <option value="newest">Newest First</option>
          <option value="oldest">Oldest First</option>
          <option value="name">Name (A–Z)</option>
          <option value="size">Largest First</option>
        </select>
      </div>

      {/* Document Grid / List */}
      {loading ? (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-44 w-full rounded-xl" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <EmptyState
          icon={Lock}
          title="No documents found"
          description="Upload a document or adjust your search filters."
        />
      ) : (
        <div
          className={
            viewMode === "grid"
              ? "grid gap-4 md:grid-cols-2 lg:grid-cols-3"
              : "space-y-3"
          }
        >
          {docs.map((doc) => {
            const collabs = doc.active_collaborators ?? 0;
            return (
              <Card
                key={doc.id}
                className="flex flex-col justify-between p-4 hover:border-slate-300"
              >
                <div>
                  <div className="flex items-start gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-violet-600">
                      <FileText className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="truncate text-sm font-medium text-slate-900">
                        {doc.display_name}
                      </h3>
                      <p className="mt-0.5 font-mono text-[11px] text-slate-500">
                        {doc.mime_type} • {formatBytes(doc.size_bytes)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap items-center gap-2">
                    <Badge variant={collabs > 0 ? "violet" : "emerald"}>
                      <Users className="h-3 w-3" />
                      {collabs > 0 ? `Shared (${collabs})` : "Private"}
                    </Badge>
                    <span className="font-mono text-[11px] text-slate-400">
                      {formatUtcTimestamp(doc.created_at)}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center gap-1.5 border-t border-slate-100 pt-3">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setLensDocId(doc.id)}
                  >
                    <Eye className="h-3.5 w-3.5" /> Preview
                  </Button>
                  <a
                    href={`/api/documents/${doc.id}/download`}
                    className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 transition hover:border-emerald-300 hover:bg-emerald-50 hover:text-emerald-700"
                  >
                    <Download className="h-3.5 w-3.5" /> Download
                  </a>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setShareTarget(doc)}
                  >
                    <Share2 className="h-3.5 w-3.5" /> Share
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleOpenAudit(doc)}
                    title="Audit History"
                  >
                    <History className="h-3.5 w-3.5" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(doc)}
                    className="ml-auto text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    title="Delete Document"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {shareTarget && (
        <ShareDialog
          documentId={shareTarget.id}
          documentName={shareTarget.display_name}
          onClose={() => setShareTarget(null)}
          onUpdated={loadDocs}
        />
      )}

      {lensDocId && (
        <VaultLensModal
          documentId={lensDocId}
          viewerEmail="Owner Session"
          onClose={() => setLensDocId(null)}
        />
      )}

      {auditModalDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <Card className="w-full max-w-2xl p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-semibold text-slate-900">
                Audit History — {auditModalDoc.name}
              </h3>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setAuditModalDoc(null)}
              >
                Close
              </Button>
            </div>
            <div className="max-h-96 space-y-2 overflow-y-auto">
              {auditModalDoc.logs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs"
                >
                  <div>
                    <span className="font-mono font-medium text-violet-700">
                      #{log.sequence_number} {log.action}
                    </span>
                    <span className="ml-2 text-slate-600">
                      by {log.actor_email ?? "system"}
                    </span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-500">
                    {formatUtcTimestamp(log.created_at)}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}
