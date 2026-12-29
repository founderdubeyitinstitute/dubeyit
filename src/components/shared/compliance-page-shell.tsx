import React from "react";
import Link from "next/link";
import { ArrowLeft, ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { GroupFooter } from "@/components/shared/group-footer";
import { BUSINESS, COMPLIANCE_LINKS } from "@/config/business";

interface CompliancePageShellProps {
  currentPath: string;
  eyebrow: string;
  title: string;
  subtitle: string;
  lastUpdated?: string;
  children: React.ReactNode;
}

export function CompliancePageShell({
  currentPath,
  eyebrow,
  title,
  subtitle,
  lastUpdated = "December 2026",
  children,
}: CompliancePageShellProps) {
  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Link href="/" className="shrink-0">
            <BrandLogo subtitle="Dubey IT Group" accent="slate" />
          </Link>

          <div className="flex items-center gap-3 text-xs">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-100 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" /> Home
            </Link>
            <Link
              href="/institute"
              className="hidden sm:inline-flex items-center rounded-lg px-2.5 py-1.5 font-medium text-slate-600 hover:text-slate-900"
            >
              Courses
            </Link>
            <Link
              href="/portal"
              className="inline-flex items-center rounded-lg bg-slate-900 px-3 py-1.5 font-semibold text-white hover:bg-slate-800 transition-colors"
            >
              Portal
            </Link>
          </div>
        </div>
      </header>

      <section className="bg-navy-950 text-white py-12 border-b border-slate-800">
        <div className="container max-w-4xl space-y-3">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-semibold text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5" />
            {eyebrow}
          </div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight">{title}</h1>
          <p className="text-sm text-slate-300 leading-relaxed max-w-2xl">{subtitle}</p>
          <p className="text-[11px] text-slate-400 pt-1">
            Last Updated: <strong className="text-slate-200">{lastUpdated}</strong> · Legal Entities:{" "}
            <strong className="text-slate-200">
              {BUSINESS.entities.solutions} / {BUSINESS.entities.institute}
            </strong>
          </p>
        </div>
      </section>

      <nav className="border-b border-slate-200 bg-white">
        <div className="container max-w-4xl flex flex-wrap gap-2 py-3 text-xs">
          {COMPLIANCE_LINKS.map((link) => {
            const active = link.href === currentPath;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={
                  active
                    ? "rounded-full bg-indigo-600 px-3.5 py-1.5 font-semibold text-white"
                    : "rounded-full border border-slate-200 bg-slate-50 px-3.5 py-1.5 font-medium text-slate-700 hover:bg-slate-100"
                }
              >
                {link.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <main className="container max-w-4xl py-10 flex-1">
        <article className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm space-y-7 text-sm leading-relaxed text-slate-700">
          {children}
        </article>
      </main>

      <GroupFooter portalName={BUSINESS.parentBrand} currentPath={currentPath} />
    </div>
  );
}
