import React from "react";

export function TrustVaultLogo({
  className = "h-8 w-8",
  showWordmark = false,
}: {
  className?: string;
  showWordmark?: boolean;
}) {
  return (
    <div className="inline-flex items-center gap-2.5">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <path
          d="M20 3L6 9V19C6 28.1 11.97 36.45 20 39C28.03 36.45 34 28.1 34 19V9L20 3Z"
          fill="#F5F3FF"
          stroke="#6D28D9"
          strokeWidth="2.2"
        />
        <circle
          cx="20"
          cy="19"
          r="6.5"
          stroke="#7C3AED"
          strokeWidth="1.8"
          fill="#FFFFFF"
        />
        <path
          d="M20 15.5V19L22.5 20.5"
          stroke="#059669"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="20" cy="19" r="1.4" fill="#6D28D9" />
      </svg>
      {showWordmark && (
        <span className="text-lg font-semibold tracking-tight text-slate-900">
          Trust<span className="text-violet-600">Vault</span>
        </span>
      )}
    </div>
  );
}
