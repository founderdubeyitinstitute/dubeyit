"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  LogOut,
  ShieldCheck,
  GraduationCap,
  Briefcase,
  UserCog,
  Users,
  Home,
  Handshake,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { BrandLogo } from "@/components/shared/brand-logo";
import type { UserRole } from "@/types";

const ROLE_META: Record<UserRole, { label: string; icon: typeof GraduationCap; badge: "default" | "emerald" | "blue" | "amber" }> = {
  student: { label: "Student Workspace", icon: GraduationCap, badge: "default" },
  employee: { label: "Faculty / Employee", icon: Users, badge: "amber" },
  client: { label: "Client Tracker", icon: Briefcase, badge: "blue" },
  admin: { label: "Founder / Admin", icon: UserCog, badge: "emerald" },
  partner: { label: "Referral Partner", icon: Handshake, badge: "emerald" },
};

export function PortalShell({
  role,
  title,
  subtitle,
  children,
}: {
  role: UserRole;
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { user, signOut, firebaseReady } = useAuth();
  const meta = ROLE_META[role];
  const RoleIcon = meta.icon;

  async function handleLogout() {
    await signOut();
    router.push("/portal");
  }

  return (
    <div className="min-h-screen bg-slate-100/80 flex flex-col">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="container flex h-16 items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Link href="/" className="shrink-0">
              <BrandLogo subtitle="Dubey IT Portal" accent="slate" />
            </Link>
            <span className="hidden sm:inline text-slate-300">/</span>
            <Badge variant={meta.badge} className="hidden sm:inline-flex">
              <RoleIcon className="h-3.5 w-3.5" />
              {meta.label}
            </Badge>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            {!firebaseReady ? (
              <span className="hidden md:inline-flex items-center gap-1 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-[11px] font-medium text-amber-800">
                <ShieldCheck className="h-3 w-3" />
                Demo Preview Mode
              </span>
            ) : null}

            <div className="hidden sm:block text-right leading-tight">
              <p className="text-xs font-semibold text-slate-900 truncate max-w-[160px]">
                {user?.displayName || meta.label}
              </p>
              <p className="text-[10px] text-slate-500 uppercase">{role}</p>
            </div>

            <Link
              href="/"
              title="Back to Gateway"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              <Home className="h-4 w-4" />
            </Link>

            <Button variant="outline" size="sm" onClick={handleLogout}>
              <LogOut className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Sign Out</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="container py-8 flex-1 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-slate-900">{title}</h1>
            <p className="text-sm text-slate-600 mt-1">{subtitle}</p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            {role === "admin" ? (
              <>
                <Link href="/portal/student" className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 hover:bg-slate-50">
                  Student View
                </Link>
                <Link href="/portal/employee" className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 hover:bg-slate-50">
                  Faculty View
                </Link>
                <Link href="/portal/client" className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 hover:bg-slate-50">
                  Client View
                </Link>
              </>
            ) : null}
          </div>
        </div>

        {children}
      </main>
    </div>
  );
}
