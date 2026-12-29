import type { Metadata } from "next";
import { MapPin, Mail, Phone, Clock, ShieldCheck, Building2, ExternalLink } from "lucide-react";
import { CompliancePageShell } from "@/components/shared/compliance-page-shell";
import { BUSINESS } from "@/config/business";

export const metadata: Metadata = {
  title: "Contact Us",
  description:
    "Official contact details, Patlipada Thane West address, MSME/Udyam and Maharashtra Gumasta registration notice, email, phone, and support hours for Dubey IT Solutions / Dubey IT Institute.",
};

export default function ContactPage() {
  return (
    <CompliancePageShell
      currentPath="/contact"
      eyebrow="Official Business Contact"
      title="Contact Us"
      subtitle="Reach Dubey IT Solutions / Dubey IT Institute for admissions, corporate training, IT development projects, hardware kits, billing verification, or compliance inquiries."
    >
      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 space-y-2">
          <div className="flex items-center gap-2 text-slate-900 font-bold text-base">
            <Building2 className="h-5 w-5 text-indigo-600" />
            Registered Business Name
          </div>
          <p className="text-slate-900 font-semibold">
            Dubey IT Solutions / Dubey IT Institute
          </p>
          <p className="text-xs text-slate-600">
            Parent Brand: {BUSINESS.parentBrand}
            <br />
            Proprietor &amp; Founder: <strong>{BUSINESS.founder}</strong>
          </p>
        </div>

        <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-5 space-y-2">
          <div className="flex items-center gap-2 text-emerald-950 font-bold text-base">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            Government Registrations
          </div>
          <p className="text-xs text-slate-700 leading-relaxed">
            <strong>MSME / Udyam Registration:</strong>{" "}
            <span className="font-mono text-emerald-800">{BUSINESS.registrations.udyam}</span>
            <br />
            <span className="text-slate-500">{BUSINESS.registrations.udyamNic}</span>
          </p>
          <p className="text-xs text-slate-700 leading-relaxed">
            <strong>Maharashtra Gumasta (Shops &amp; Establishments):</strong>{" "}
            <span className="font-mono text-slate-900">{BUSINESS.registrations.gumasta}</span>
          </p>
          <p className="text-[11px] text-slate-500">
            GST Status: {BUSINESS.registrations.gstStatus}
          </p>
        </div>
      </section>

      <section className="grid gap-5 md:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-5 space-y-2.5">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <MapPin className="h-5 w-5 text-indigo-600" />
            Registered Operating Address
          </div>
          <p className="text-sm text-slate-700 leading-relaxed">
            {BUSINESS.address.line1}
            <br />
            {BUSINESS.address.line2}
            <br />
            {BUSINESS.address.city}, {BUSINESS.address.state} – {BUSINESS.address.postalCode}
            <br />
            {BUSINESS.address.country}
          </p>
          <p className="text-xs text-slate-500">
            Serving Thane, Navi Mumbai, Mumbai, Panvel &amp; Pan-India (Live Online).
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 p-5 space-y-3">
          <div className="flex items-center gap-2 font-bold text-slate-900">
            <Mail className="h-5 w-5 text-sky-600" />
            Official Communication Channels
          </div>
          <p className="text-sm flex flex-wrap items-center gap-2">
            <span className="font-semibold text-slate-600">Email:</span>
            <a
              href={`mailto:${BUSINESS.email}`}
              className="font-semibold text-indigo-600 hover:underline break-all"
            >
              {BUSINESS.email}
            </a>
          </p>
          <p className="text-sm flex flex-wrap items-center gap-2">
            <Phone className="h-4 w-4 text-emerald-600" />
            <a href={BUSINESS.phoneHref} className="font-semibold text-slate-900 hover:underline">
              {BUSINESS.phone}
            </a>
            <span className="text-slate-300">|</span>
            <a
              href={BUSINESS.whatsappUrl(
                "Hello Dubey IT Solutions / Institute, I have an inquiry."
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
            >
              Chat on WhatsApp <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </p>
          <p className="text-sm flex items-center gap-2 text-slate-700">
            <Clock className="h-4 w-4 text-amber-600" />
            <span>
              <strong>Support Hours:</strong> {BUSINESS.hours}
            </span>
          </p>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-xs text-slate-600 space-y-1.5">
        <h2 className="text-sm font-bold text-slate-900">Response &amp; Billing Support</h2>
        <p>
          For payment verification, receipt reprints, refund/cancellation requests, or course
          onboarding help, please include your registered email address and payment UTR / receipt
          number when emailing{" "}
          <a href={`mailto:${BUSINESS.email}`} className="text-indigo-600 font-semibold underline">
            {BUSINESS.email}
          </a>
          . Standard response time is within 1 business day (usually within a few hours during
          support hours).
        </p>
      </section>
    </CompliancePageShell>
  );
}
