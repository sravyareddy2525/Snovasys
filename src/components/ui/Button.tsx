"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  loading?: boolean;
}

export function Button({
  variant = "primary",
  size = "md",
  loading = false,
  disabled,
  className,
  children,
  ...props
}: ButtonProps) {
  const variants = {
    primary:
      "bg-violet-600 text-white hover:bg-violet-700 shadow-sm border border-violet-700/20",
    secondary:
      "bg-white text-slate-700 border border-slate-200 hover:border-slate-300 hover:bg-slate-50 shadow-xs",
    ghost:
      "bg-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-100 border border-transparent",
    danger:
      "bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 hover:text-rose-800",
  };

  const sizes = {
    sm: "h-8 px-2.5 text-xs rounded-lg gap-1.5",
    md: "h-9 px-3.5 text-[13px] rounded-lg gap-2",
    lg: "h-10 px-5 text-sm rounded-lg gap-2",
  };

  return (
    <button
      disabled={disabled || loading}
      className={cn(
        "inline-flex items-center justify-center font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/40 disabled:pointer-events-none disabled:opacity-50",
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    >
      {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
      {children}
    </button>
  );
}
