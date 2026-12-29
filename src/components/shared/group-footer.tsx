import React from "react";
import Link from "next/link";
import { MapPin, Mail, Phone, ShieldCheck, ExternalLink } from "lucide-react";
import { BUSINESS, COMPLIANCE_LINKS, GROUP_PORTAL_LINKS } from "@/config/business";

interface GroupFooterProps {
  portalName: string;
  currentPath: string;
  dark?: boolean;
}

/**
 * Shared footer keeping cross-portal links strictly subtle under
 * "Part of Dubey IT Group" so visitors stay focused on the active portal.
 */
export function GroupFooter({ portalName, currentPath, dark = false }: GroupFooterProps) {
  const otherPortals = GROUP_PORTAL_LINKS.filter((p) => p.href !== currentPath);

  return (
    <footer
      className={
        dark
          ? "border-t border-slate-800 bg-navy-950 text-slate-300"
          : "border-t border-slate-200 bg-slate-950 text-slate-300"
      }
    >
      <div className="container py-12">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-5 space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-gradient-to-br from-indigo-500 to-cyan-400 text-xs font-bold text-white">
                D
              </div>
              <div>
                <p className="font-display text-sm font-bold text-white">{portalName}</p>
                <p className="text-[11px] text-slate-400">Part of {BUSINESS.parentBrand}</p>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-slate-400 max-w-md">
              Founded by <span className="text-slate-200 font-medium">{BUSINESS.founder}</span>.
              Registered Entities: {BUSINESS.registeredLine}. Serving Thane, Navi Mumbai, Mumbai,
              Panvel &amp; Pan-India online.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-[11px] font-mono text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Udyam: {BUSINESS.registrations.udyam}
              </span>
              <span className="inline-flex items-center gap-1 rounded-md border border-slate-700/80 bg-slate-900 px-2.5 py-1 text-[11px] font-mono text-slate-300">
                Gumasta: {BUSINESS.registrations.gumasta}
              </span>
            </div>
          </div>

          <div className="md:col-span-4 space-y-2.5 text-xs">
            <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-200">
              Official Contact &amp; Address
            </h4>
            <p className="flex items-start gap-2 text-slate-400 leading-relaxed">
              <MapPin className="h-4 w-4 shrink-0 text-indigo-400 mt-0.5" />
              <span>{BUSINESS.address.full}</span>
            </p>
            <p className="flex items-center gap-2 text-slate-300">
              <Phone className="h-4 w-4 shrink-0 text-emerald-400" />
              <a href={BUSINESS.phoneHref} className="hover:text-white transition-colors">
                {BUSINESS.phone}
              </a>
              <span className="text-slate-600">|</span>
              <a
                href={BUSINESS.whatsappUrl(`Hello Dubey IT Group, I have a query regarding ${portalName}.`)}
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1"
              >
                WhatsApp <ExternalLink className="h-3 w-3" />
              </a>
            </p>
            <p className="flex items-center gap-2 text-slate-300">
              <Mail className="h-4 w-4 shrink-0 text-sky-400" />
              <a href={BUSINESS.emailHref} className="hover:text-white transition-colors">
                {BUSINESS.email}
              </a>
            </p>
            <p className="text-[11px] text-slate-500 pt-1">
              GSTIN: {BUSINESS.registrations.gstStatus}
            </p>
          </div>

          <div className="md:col-span-3 space-y-2.5 text-xs">
            <h4 className="font-display text-xs font-semibold uppercase tracking-wider text-slate-200">
              Part of {BUSINESS.parentBrand}
            </h4>
            <ul className="space-y-1.5">
              {otherPortals.map((link) => (
                <li key={link.href}>
                  <Link
                    href={link.href}
                    className="text-slate-400 hover:text-white transition-colors inline-flex items-center gap-1.5"
                  >
                    <span className="h-1 w-1 rounded-full bg-slate-600" />
                    {link.label}
                  </Link>
                </li>
              ))}
            </ul>
            <p className="text-[11px] text-slate-500 pt-2">
              <Link href="/llms.txt" className="hover:text-slate-300 underline underline-offset-2">
                llms.txt
              </Link>{" "}
              ·{" "}
              <Link href="/sitemap.xml" className="hover:text-slate-300 underline underline-offset-2">
                sitemap.xml
              </Link>
            </p>
          </div>
        </div>

        <div className="mt-10 border-t border-slate-800/80 pt-5 flex flex-wrap items-center justify-center sm:justify-start gap-x-5 gap-y-2 text-[11px]">
          <span className="uppercase tracking-wider text-slate-500 font-semibold">
            Legal &amp; Compliance:
          </span>
          {COMPLIANCE_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-slate-300 hover:text-white underline underline-offset-4 decoration-slate-600 hover:decoration-white transition-colors"
            >
              {link.label}
            </Link>
          ))}
        </div>

        <div className="mt-5 flex flex-col sm:flex-row items-center justify-between gap-2 border-t border-slate-800/60 pt-5 text-[11px] text-slate-500">
          <p>
            © {new Date().getFullYear()} {BUSINESS.parentBrand} ({BUSINESS.registeredLine}). All
            rights reserved.
          </p>
          <p>{BUSINESS.registrations.udyamNic}</p>
        </div>
      </div>
    </footer>
  );
}
