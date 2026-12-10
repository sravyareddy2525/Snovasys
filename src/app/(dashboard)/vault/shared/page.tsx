"use client";

import React, { useEffect, useState } from "react";
import { Eye, Download, Shield, FileText, Users } from "lucide-react";
import { VaultLensModal } from "@/components/vault/VaultLensModal";
import { Card } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { Skeleton } from "@/components/ui/Skeleton";
import { formatBytes } from "@/lib/utils";
import type { DocumentWithSharingSummary } from "@/types";

export default function SharedWithMePage() {
  const [docs, setDocs] = useState<DocumentWithSharingSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [lensDocId, setLensDocId] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/documents/shared", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setDocs(d.documents ?? []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">
          Shared With Me
        </h1>
        <p className="mt-1 text-xs text-slate-500">
          Documents where you hold an active VIEW or DOWNLOAD permission.
        </p>
      </div>

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2].map((i) => (
            <Skeleton key={i} className="h-36 w-full rounded-xl" />
          ))}
        </div>
      ) : docs.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No documents shared with you"
          description="When a collaborator grants you VIEW or DOWNLOAD access, their documents will appear here."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {docs.map((doc) => {
            const canDownload = doc.my_permission === "DOWNLOAD";
            return (
              <Card
                key={doc.id}
                className="flex flex-col justify-between p-5 hover:border-slate-300"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-violet-600">
                        <FileText className="h-4 w-4" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="truncate text-sm font-medium text-slate-900">
                          {doc.display_name}
                        </h3>
                        <p className="truncate text-xs text-slate-500">
                          Shared by {doc.owner_name} ({doc.owner_email})
                        </p>
                      </div>
                    </div>

                    <Badge variant={canDownload ? "emerald" : "violet"}>
                      {canDownload ? (
                        <Download className="h-3 w-3" />
                      ) : (
                        <Shield className="h-3 w-3" />
                      )}
                      {doc.my_permission}
                    </Badge>
                  </div>
                  <p className="mt-3 font-mono text-[11px] text-slate-500">
                    {doc.mime_type} • {formatBytes(doc.size_bytes)}
                  </p>
                </div>

                <div className="mt-4 flex items-center gap-2 border-t border-slate-100 pt-3">
                  <Button size="sm" onClick={() => setLensDocId(doc.id)}>
                    <Eye className="h-3.5 w-3.5" /> Open in Vault Lens
                  </Button>

                  {canDownload && (
                    <a
                      href={`/api/documents/${doc.id}/download`}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 text-xs font-medium text-emerald-700 transition hover:bg-emerald-100"
                    >
                      <Download className="h-3.5 w-3.5" /> Download Original
                    </a>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {lensDocId && (
        <VaultLensModal
          documentId={lensDocId}
          viewerEmail="Verified Recipient"
          onClose={() => setLensDocId(null)}
        />
      )}
    </div>
  );
}
