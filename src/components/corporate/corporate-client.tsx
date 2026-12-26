"use client";

import React from "react";
import {
  Building2,
  GraduationCap,
  Microscope,
  CheckCircle2,
  FileText,
  ShieldCheck,
  Award,
} from "lucide-react";
import { PortalNavbar } from "@/components/shared/portal-navbar";
import { GroupFooter } from "@/components/shared/group-footer";
import { FaqSection } from "@/components/shared/faq-section";
import { FeedbackShowcase } from "@/components/shared/feedback-showcase";
import { InquiryForm } from "@/components/shared/inquiry-form";
import { Badge } from "@/components/ui/badge";
import { BUSINESS } from "@/config/business";
import type { CorporateProgram, FAQItem, FeedbackItem } from "@/types";

const PROGRAM_ICONS = {
  workshop: GraduationCap,
  fdp: Award,
  "lab-setup": Microscope,
};

export function CorporateClient({
  programs: rawPrograms,
  faqs: rawFaqs,
  feedbackItems = [],
}: {
  programs: CorporateProgram[];
  faqs: FAQItem[];
  feedbackItems?: FeedbackItem[];
}) {
  const programs = rawPrograms.filter((p) => p.isVisible !== false);
  const faqs = rawFaqs.filter((f) => f.isVisible !== false);
  return (
    <div className="min-h-screen flex flex-col bg-white">
      <PortalNavbar
        brandTitle="Academic & Corporate"
        brandHref="/corporate"
        accent="royal"
        items={[
          { label: "Workshops", href: "#campus-workshop" },
          { label: "Faculty Development", href: "#faculty-fdp" },
          { label: "Lab Setup", href: "#turnkey-lab-setup" },
          { label: "Credentials", href: "#credentials" },
        ]}
        ctaLabel="Request Proposal"
        ctaHref="#proposal"
      />

      {/* Formal Institutional Hero */}
      <section className="border-b border-slate-200 bg-gradient-to-b from-blue-50/70 via-white to-white py-16 sm:py-20">
        <div className="container grid gap-10 lg:grid-cols-12 items-center">
          <div className="lg:col-span-8 space-y-5">
            <Badge variant="blue" className="border-blue-300 bg-blue-100/70 text-blue-900">
              <Building2 className="h-3.5 w-3.5" />
              Institutional Partnerships · MoU Ready
            </Badge>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-slate-950 leading-[1.12]">
              Industry-Aligned Workshops, FDPs &amp;{" "}
              <span className="text-blue-800">Turnkey Engineering Labs</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
              Designed for Principals, HODs, Training &amp; Placement Officers, and L&amp;D Leads
              across Thane, Navi Mumbai, Mumbai, Panvel, and Maharashtra. Formal syllabi, verified
              vendor documentation, and outcome-driven hands-on execution.
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#proposal"
                className="inline-flex h-11 items-center gap-2 rounded-lg bg-blue-800 px-6 text-sm font-semibold text-white hover:bg-blue-900 transition-colors"
              >
                <FileText className="h-4 w-4" />
                Request Official Proposal
              </a>
              <a
                href={BUSINESS.emailHref}
                className="inline-flex h-11 items-center rounded-lg border border-slate-300 bg-white px-5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
              >
                Email Procurement Desk
              </a>
            </div>
          </div>

          <div
            id="credentials"
            className="lg:col-span-4 rounded-2xl border border-blue-200 bg-white p-6 shadow-sm space-y-3"
          >
            <div className="flex items-center gap-2 text-blue-900 font-bold text-sm">
              <ShieldCheck className="h-5 w-5 text-blue-700" />
              Verified Procurement Credentials
            </div>
            <div className="space-y-2 text-xs text-slate-700 border-t border-slate-100 pt-3">
              <div>
                <p className="text-slate-400 uppercase text-[10px]">Registered Entity</p>
                <p className="font-semibold text-slate-900">{BUSINESS.registeredLine}</p>
              </div>
              <div>
                <p className="text-slate-400 uppercase text-[10px]">Udyam MSME</p>
                <p className="font-mono font-semibold text-blue-900">
                  {BUSINESS.registrations.udyam}
                </p>
                <p className="text-[11px] text-slate-500">{BUSINESS.registrations.udyamNic}</p>
              </div>
              <div>
                <p className="text-slate-400 uppercase text-[10px]">Shops &amp; Establishments</p>
                <p className="font-mono font-semibold text-slate-900">
                  {BUSINESS.registrations.gumasta}
                </p>
              </div>
              <div>
                <p className="text-slate-400 uppercase text-[10px]">Tax Documentation</p>
                <p className="text-slate-700">Non-GST Institutional Invoice Format</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Programs Grid */}
      <section className="py-16 bg-slate-50">
        <div className="container space-y-6">
          <div className="max-w-2xl mb-4">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Live Technical Capabilities &amp; Institutional Blueprints
            </h2>
            <p className="text-sm text-slate-600 mt-1.5">
              Ready-to-deliver workshop curricula, FDP blueprints, and turnkey lab designs tailored
              to your semester calendar, lab capacity, and batch size.
            </p>
          </div>

          <div className="grid gap-6 lg:grid-cols-3">
            {programs.map((prog) => {
              const Icon = PROGRAM_ICONS[prog.type];
              return (
                <div
                  key={prog.id}
                  id={prog.id}
                  className="flex flex-col rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-blue-50 text-blue-800">
                    <Icon className="h-6 w-6" />
                  </div>
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-blue-700">
                      {prog.duration}
                    </p>
                    <h3 className="text-lg font-bold text-slate-900 mt-1">{prog.title}</h3>
                    <p className="text-xs text-slate-500 mt-1">{prog.audience}</p>
                  </div>
                  <p className="text-sm text-slate-600 leading-relaxed flex-1">{prog.summary}</p>
                  <ul className="space-y-1.5 text-xs text-slate-700 border-t border-slate-100 pt-3">
                    {prog.outcomes.map((o) => (
                      <li key={o} className="flex items-start gap-2">
                        <CheckCircle2 className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" />
                        <span>{o}</span>
                      </li>
                    ))}
                  </ul>
                  <p className="text-[11px] text-slate-500 pt-1">
                    <strong>Delivery:</strong> {prog.format}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Formal Proposal Request */}
      <section id="proposal" className="py-16 bg-white border-t border-slate-200">
        <div className="container max-w-2xl">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-slate-900">Request a Formal Proposal / Quotation</h2>
            <p className="text-sm text-slate-600 mt-1.5">
              For college HODs, T&amp;P cells, and corporate L&amp;D teams. Expect a PDF proposal with
              syllabus &amp; itemized commercials within 24 hours.
            </p>
          </div>
          <div className="rounded-2xl border border-blue-200 bg-blue-50/30 p-6 sm:p-8 shadow-sm">
            <InquiryForm
              source="corporate"
              defaultSubject="Institutional Proposal: Workshop / FDP / Lab Setup"
              submitLabel="Submit Institutional Proposal Request"
              showOrganization
            />
          </div>
        </div>
      </section>

      <FeedbackShowcase
        items={feedbackItems}
        verticalFilter="Corporate"
        title="Verified Institutional Feedback"
        subtitle="Genuine feedback submitted by HODs and department leads after partnering with us."
      />
      <FaqSection faqs={faqs} />
      <GroupFooter portalName={BUSINESS.entities.corporate} currentPath="/corporate" />
    </div>
  );
}
