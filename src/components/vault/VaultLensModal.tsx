"use client";

import React, { useEffect, useState } from "react";
import {
  X,
  ZoomIn,
  ZoomOut,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Lock,
  AlertTriangle,
  Loader2,
} from "lucide-react";

interface TextPreviewPayload {
  kind: "text";
  lines: string[];
  page: number;
  totalPages: number;
  watermark: string;
}

export function VaultLensModal({
  documentId,
  viewerEmail,
  onClose,
}: {
  documentId: string;
  viewerEmail: string;
  onClose: () => void;
}) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("Document Preview");
  const [mimeType, setMimeType] = useState("");
  const [effectiveAccess, setEffectiveAccess] = useState("VIEW");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [zoom, setZoom] = useState(100);
  const [textPreview, setTextPreview] = useState<TextPreviewPayload | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [obscured, setObscured] = useState(false);

  // Deterrent: blur/obscure content on focus loss, tab switch, PrintScreen, or print/save shortcuts
  useEffect(() => {
    const handleBlur = () => setObscured(true);
    const handleFocus = () => setObscured(false);
    const handleVisibility = () => {
      if (document.hidden) setObscured(true);
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      if (
        e.key === "PrintScreen" ||
        ((e.ctrlKey || e.metaKey) && (key === "p" || key === "s" || key === "c")) ||
        ((e.ctrlKey || e.metaKey) && e.shiftKey && (key === "s" || key === "3" || key === "4" || key === "5"))
      ) {
        e.preventDefault();
        setObscured(true);
        setTimeout(() => {
          if (document.hasFocus()) setObscured(false);
        }, 2000);
      }
    };

    window.addEventListener("blur", handleBlur);
    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("blur", handleBlur);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function initView() {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch(`/api/documents/${documentId}/view`, {
          method: "POST",
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data?.error?.message || "Access denied");
        }
        if (!cancelled) {
          setTitle(data.document.displayName);
          setMimeType(data.document.mimeType);
          setEffectiveAccess(data.effectiveAccess);
          setTotalPages(data.totalPages);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to open Vault Lens");
          setLoading(false);
        }
      }
    }
    initView();
    return () => {
      cancelled = true;
    };
  }, [documentId]);

  useEffect(() => {
    if (error || !mimeType) return;
    let cancelled = false;
    let objectUrl: string | null = null;

    async function fetchPage() {
      setLoading(true);
      try {
        const res = await fetch(`/api/documents/${documentId}/preview/${page}`, {
          cache: "no-store",
        });
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          throw new Error(errData?.error?.message || "Preview access denied");
        }

        const contentType = res.headers.get("content-type") || "";
        if (contentType.includes("application/json")) {
          const json = (await res.json()) as TextPreviewPayload;
          if (!cancelled) {
            setTextPreview(json);
            setImageUrl(null);
          }
        } else {
          const blob = await res.blob();
          objectUrl = URL.createObjectURL(blob);
          if (!cancelled) {
            setImageUrl(objectUrl);
            setTextPreview(null);
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Preview failed");
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchPage();
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [documentId, page, mimeType, error]);

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-slate-100/95 backdrop-blur-md">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3 shadow-xs">
        <div className="flex items-center gap-3">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-violet-600">
            <Lock className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
            <p className="font-mono text-[11px] text-slate-500">
              VAULT LENS • {effectiveAccess} ACCESS • SESSION VERIFIED
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono text-slate-700">
              {page} / {totalPages}
            </span>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="p-1 text-slate-500 hover:text-slate-900 disabled:opacity-30"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>

          <div className="flex items-center rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs">
            <button
              onClick={() => setZoom((z) => Math.max(60, z - 20))}
              className="p-1 text-slate-500 hover:text-slate-900"
            >
              <ZoomOut className="h-4 w-4" />
            </button>
            <span className="px-2 font-mono text-slate-700">{zoom}%</span>
            <button
              onClick={() => setZoom((z) => Math.min(180, z + 20))}
              className="p-1 text-slate-500 hover:text-slate-900"
            >
              <ZoomIn className="h-4 w-4" />
            </button>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-500 hover:bg-slate-50 hover:text-slate-900"
            aria-label="Close Vault Lens"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Transparent Security Limitation Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-5 py-2 text-[11px] text-slate-600">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          Watermarked for <strong className="text-slate-900">{viewerEmail}</strong>
        </span>
        <span>
          VIEW access renders derived previews only (original file withheld). Browser previews cannot prevent OS screenshots.
        </span>
      </div>

      {/* Content Area */}
      <div
        className="vault-lens-protected relative flex-1 overflow-auto p-6"
        onContextMenu={(e) => e.preventDefault()}
        onCopy={(e) => e.preventDefault()}
      >
        {obscured && (
          <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-50/95 backdrop-blur-xl">
            <Lock className="h-8 w-8 text-violet-600" />
            <p className="mt-3 text-sm font-medium text-slate-900">
              Protected Content Hidden
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Return focus to this window to resume viewing.
            </p>
          </div>
        )}
        {loading ? (
          <div className="flex h-full items-center justify-center gap-2 text-sm text-slate-600">
            <Loader2 className="h-5 w-5 animate-spin text-violet-600" />
            Decrypting & rendering protected preview...
          </div>
        ) : error ? (
          <div className="mx-auto mt-16 max-w-md rounded-2xl border border-rose-200 bg-rose-50 p-6 text-center">
            <AlertTriangle className="mx-auto h-8 w-8 text-rose-600" />
            <p className="mt-3 text-sm font-semibold text-rose-800">{error}</p>
          </div>
        ) : textPreview ? (
          <div
            style={{ transform: `scale(${zoom / 100})`, transformOrigin: "top center" }}
            className="mx-auto max-w-3xl rounded-xl border border-slate-200 bg-white p-6 font-mono text-xs leading-relaxed text-slate-800 shadow-lg select-none"
          >
            <div className="mb-3 border-b border-slate-200 pb-2 text-[10px] text-violet-600">
              {textPreview.watermark}
            </div>
            <pre className="whitespace-pre-wrap break-words">
              {textPreview.lines.join("\n")}
            </pre>
          </div>
        ) : imageUrl ? (
          <div className="flex justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imageUrl}
              alt={title}
              draggable={false}
              style={{ width: `${zoom}%`, maxWidth: "1000px" }}
              className="rounded-xl border border-slate-200 bg-white shadow-xl select-none"
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}
