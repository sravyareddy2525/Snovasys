"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  LayoutDashboard,
  FolderLock,
  Users,
  Grid3X3,
  History,
  ShieldAlert,
  Settings,
  Shield,
  LogOut,
  Menu,
  X,
  Lock,
} from "lucide-react";
import { TrustVaultLogo } from "@/components/ui/TrustVaultLogo";
import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";
import type { SessionUser } from "@/types";

const ROUTE_TITLES: Record<string, string> = {
  "/vault": "Overview",
  "/vault/my-vault": "My Vault",
  "/vault/shared": "Shared With Me",
  "/vault/access-control": "Access Control Matrix",
  "/vault/ledger": "The Trust Ledger",
  "/vault/security": "Security Centre",
  "/vault/settings": "Settings",
  "/vault/admin": "Admin Console",
};

export function VaultShell({
  user,
  children,
}: {
  user: SessionUser;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    { href: "/vault", label: "Overview", icon: LayoutDashboard },
    { href: "/vault/my-vault", label: "My Vault", icon: FolderLock },
    { href: "/vault/shared", label: "Shared With Me", icon: Users },
    { href: "/vault/access-control", label: "Access Control", icon: Grid3X3 },
    { href: "/vault/ledger", label: "Activity Timeline", icon: History },
    { href: "/vault/security", label: "Security Centre", icon: ShieldAlert },
    { href: "/vault/settings", label: "Settings", icon: Settings },
  ];

  if (user.role === "ADMIN") {
    navItems.push({
      href: "/vault/admin",
      label: "Admin Console",
      icon: Shield,
    });
  }

  const pageTitle = ROUTE_TITLES[pathname] ?? "The Vault";

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between border-r border-slate-200 bg-white px-3 py-4">
      <div>
        <div className="mb-6 flex items-center justify-between px-2.5">
          <Link href="/vault" className="focus-visible:outline-none">
            <TrustVaultLogo className="h-7 w-7" showWordmark />
          </Link>
          <button
            onClick={() => setMobileOpen(false)}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:hidden"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-2 px-2.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
          Workspace
        </p>

        <nav className="space-y-0.5" aria-label="Vault navigation">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className={cn(
                  "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium transition-all duration-150",
                  active
                    ? "bg-violet-50 text-violet-700 ring-1 ring-violet-200"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                )}
              >
                <item.icon
                  className={cn(
                    "h-4 w-4 shrink-0 transition-colors",
                    active ? "text-violet-600" : "text-slate-400"
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="border-t border-slate-200 pt-3">
        <div className="mb-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-xs font-medium text-slate-900">
              {user.name}
            </p>
            <Badge variant="violet">{user.role}</Badge>
          </div>
          <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
            {user.email}
          </p>
        </div>

        <button
          onClick={() => signOut({ callbackUrl: "/login" })}
          className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="w-60">{sidebarContent}</div>
          <div
            className="flex-1 bg-slate-900/30 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
          />
        </div>
      )}

      {/* Desktop fixed sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:block lg:w-60">
        {sidebarContent}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-slate-200 bg-white/85 px-4 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-50 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-sm">
              <span className="hidden text-slate-400 sm:inline">The Vault</span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <span className="font-medium text-slate-900">{pageTitle}</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Badge variant="emerald">
              <Lock className="h-3 w-3" />
              Session Verified
            </Badge>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto px-4 py-6 sm:px-8 lg:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
}
