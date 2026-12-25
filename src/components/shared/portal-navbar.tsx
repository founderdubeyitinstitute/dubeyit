"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";
import { BrandLogo } from "@/components/shared/brand-logo";
import { cn } from "@/lib/utils";

export interface NavItem {
  label: string;
  href: string;
}

interface PortalNavbarProps {
  brandTitle: string;
  brandHref: string;
  accent: "indigo" | "emerald" | "blue" | "royal" | "slate";
  items: NavItem[];
  ctaLabel: string;
  ctaHref: string;
  dark?: boolean;
}

export function PortalNavbar({
  brandTitle,
  brandHref,
  accent,
  items,
  ctaLabel,
  ctaHref,
  dark = false,
}: PortalNavbarProps) {
  const [open, setOpen] = useState(false);

  const ctaClass = {
    indigo: "bg-indigo-600 hover:bg-indigo-700 text-white",
    emerald: "bg-emerald-600 hover:bg-emerald-700 text-white",
    blue: "bg-blue-600 hover:bg-blue-700 text-white",
    royal: "bg-blue-800 hover:bg-blue-900 text-white",
    slate: "bg-slate-900 hover:bg-slate-800 text-white",
  }[accent];

  return (
    <header
      className={cn(
        "sticky top-0 z-40 w-full border-b backdrop-blur-lg transition-colors",
        dark
          ? "border-slate-800/80 bg-navy-950/85 text-white"
          : "border-slate-200/80 bg-white/85 text-slate-900"
      )}
    >
      <div className="container flex h-16 items-center justify-between gap-4">
        <Link href={brandHref} className="shrink-0">
          <BrandLogo subtitle={brandTitle} accent={accent} dark={dark} />
        </Link>

        <nav className="hidden md:flex items-center gap-6" aria-label={`${brandTitle} navigation`}>
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "text-sm font-medium transition-colors",
                dark
                  ? "text-slate-300 hover:text-white"
                  : "text-slate-600 hover:text-slate-950"
              )}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-3">
          <Link
            href={ctaHref}
            className={cn(
              "inline-flex h-9 items-center justify-center rounded-lg px-4 text-sm font-semibold shadow-sm transition-all active:scale-[0.98]",
              ctaClass
            )}
          >
            {ctaLabel}
          </Link>
        </div>

        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-label="Toggle navigation menu"
          className={cn(
            "inline-flex md:hidden h-9 w-9 items-center justify-center rounded-lg border",
            dark
              ? "border-slate-700 text-slate-200 hover:bg-slate-800"
              : "border-slate-200 text-slate-700 hover:bg-slate-100"
          )}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {open ? (
        <div
          className={cn(
            "md:hidden border-t px-4 py-4 space-y-2",
            dark ? "border-slate-800 bg-navy-950" : "border-slate-200 bg-white"
          )}
        >
          {items.map((item) => (
            <Link
              key={item.href}
              href={item.href}
              onClick={() => setOpen(false)}
              className={cn(
                "block rounded-lg px-3 py-2 text-sm font-medium",
                dark
                  ? "text-slate-200 hover:bg-slate-800"
                  : "text-slate-700 hover:bg-slate-100"
              )}
            >
              {item.label}
            </Link>
          ))}
          <Link
            href={ctaHref}
            onClick={() => setOpen(false)}
            className={cn(
              "mt-2 flex h-10 w-full items-center justify-center rounded-lg px-4 text-sm font-semibold",
              ctaClass
            )}
          >
            {ctaLabel}
          </Link>
        </div>
      ) : null}
    </header>
  );
}
