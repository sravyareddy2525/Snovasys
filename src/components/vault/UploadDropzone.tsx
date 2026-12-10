"use client";

import React, { useRef, useState } from "react";
import { UploadCloud, Lock, Loader2 } from "lucide-react";
import { useToast } from "@/components/ui/ToastProvider";
import { cn } from "@/lib/utils";

export function UploadDropzone({
  onUploaded,
}: {
  onUploaded?: () => void;
}) {
  const { notify } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("displayName", file.name);

      const res = await fetch("/api/documents", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        notify({
          type: "error",
          title: "Upload rejected",
          description: data?.error?.message || "Could not upload document.",
        });
        return;
      }

      notify({
        type: "success",
        title: "Encrypted & stored in Vault",
        description: `${file.name} is private by default.`,
      });
      onUploaded?.();
    } catch {
      notify({
        type: "error",
        title: "Upload failed",
        description: "Network error while uploading document.",
      });
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        const file = e.dataTransfer.files[0];
        if (file) handleFile(file);
      }}
      onClick={() => !uploading && inputRef.current?.click()}
      className={cn(
        "cursor-pointer rounded-xl border-2 border-dashed p-6 text-center transition-colors",
        dragging
          ? "border-violet-500 bg-violet-50"
          : "border-slate-200 bg-white hover:border-violet-300 hover:bg-slate-50/70"
      )}
    >
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.png,.jpg,.jpeg,.txt"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) handleFile(file);
        }}
      />
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-violet-600">
        {uploading ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <UploadCloud className="h-5 w-5" />
        )}
      </div>
      <p className="mt-3 text-sm font-medium text-slate-900">
        {uploading
          ? "Encrypting with AES-256-GCM..."
          : "Drop a confidential file here, or click to browse"}
      </p>
      <p className="mt-1 inline-flex items-center gap-1.5 text-xs text-slate-500">
        <Lock className="h-3 w-3 text-emerald-600" />
        PDF, PNG, JPEG, TXT up to 10 MB • Private by default
      </p>
    </div>
  );
}
