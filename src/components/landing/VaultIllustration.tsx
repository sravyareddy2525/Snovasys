"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Shield, Download, Lock, ZapOff, CheckCircle2, FileText } from "lucide-react";

export function VaultIllustration() {
  const [revoked, setRevoked] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => {
      setRevoked((prev) => !prev);
    }, 3500);
    return () => clearInterval(timer);
  }, []);

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xl shadow-slate-200/60">
      <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-emerald-600" />
          <span className="font-mono text-xs font-medium text-slate-600">
            AES-256-GCM • PRIVATE BUCKET
          </span>
        </div>
        <span className="rounded-full border border-violet-200 bg-violet-50 px-2.5 py-0.5 font-mono text-[11px] font-medium text-violet-700">
          LIVE POLICY CHECK
        </span>
      </div>

      <div className="space-y-3">
        {/* Document card */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-3.5">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-lg border border-violet-200 bg-violet-50 text-violet-600">
              <FileText className="h-5 w-5" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-900">
                Q4_Board_Financials.pdf
              </p>
              <p className="font-mono text-xs text-slate-500">
                Owner: alice@company.com
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-xs font-medium text-emerald-700">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Private
          </span>
        </div>

        {/* Collaborator 1: VIEW with Kill Switch animation */}
        <motion.div
          animate={{
            borderColor: revoked ? "#FECDD3" : "#E2E8F0",
            backgroundColor: revoked ? "#FFF1F2" : "#FFFFFF",
          }}
          transition={{ duration: 0.35 }}
          className="flex items-center justify-between rounded-xl border p-3"
        >
          <div className="flex items-center gap-3">
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                revoked
                  ? "bg-rose-100 text-rose-600"
                  : "bg-violet-50 text-violet-600"
              }`}
            >
              {revoked ? (
                <ZapOff className="h-4 w-4" />
              ) : (
                <Shield className="h-4 w-4" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-slate-900">
                bob@partner.io
              </p>
              <p className="font-mono text-[11px] text-slate-500">
                {revoked ? "REVOKED • Kill Switch active" : "VIEW ONLY • Vault Lens"}
              </p>
            </div>
          </div>

          <span
            className={`rounded-md border px-2 py-1 font-mono text-[11px] font-medium ${
              revoked
                ? "border-rose-200 bg-rose-50 text-rose-700"
                : "border-emerald-200 bg-emerald-50 text-emerald-700"
            }`}
          >
            {revoked ? "403 DENIED" : "ACTIVE"}
          </span>
        </motion.div>

        {/* Collaborator 2: DOWNLOAD */}
        <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-3">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-50 text-emerald-600">
              <Download className="h-4 w-4" />
            </div>
            <div>
              <p className="text-xs font-medium text-slate-900">
                charlie@audit.org
              </p>
              <p className="font-mono text-[11px] text-slate-500">
                DOWNLOAD • Original + Preview
              </p>
            </div>
          </div>
          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 font-mono text-[11px] font-medium text-emerald-700">
            ACTIVE
          </span>
        </div>
      </div>

      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 font-mono text-[11px] text-slate-500">
        <span>LEDGER: HMAC-SHA256 CHAINED</span>
        <span className="font-medium text-emerald-700">
          {revoked ? "SEQ #42 REVOKE COMMITTED" : "SEQ #41 VIEW AUDITED"}
        </span>
      </div>
    </div>
  );
}
