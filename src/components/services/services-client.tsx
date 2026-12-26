"use client";

import React from "react";
import Link from "next/link";
import {
  Code2,
  Bot,
  Cpu,
  CheckCircle2,
  ArrowRight,
  Clock,
  ShieldCheck,
  Briefcase,
} from "lucide-react";
import { PortalNavbar } from "@/components/shared/portal-navbar";
import { GroupFooter } from "@/components/shared/group-footer";
import { FaqSection } from "@/components/shared/faq-section";
import { FeedbackShowcase } from "@/components/shared/feedback-showcase";
import { InquiryForm } from "@/components/shared/inquiry-form";
import { Badge } from "@/components/ui/badge";
import { BUSINESS } from "@/config/business";
import type { FAQItem, FeedbackItem, PortfolioItem, ServiceOffering } from "@/types";

const ICONS = {
  "web-apps": Code2,
  "ai-automation": Bot,
  "iot-prototyping": Cpu,
};

export function ServicesClient({
  services: rawServices,
  portfolio: rawPortfolio,
  faqs: rawFaqs,
  feedbackItems = [],
}: {
  services: ServiceOffering[];
  portfolio: PortfolioItem[];
  faqs: FAQItem[];
  feedbackItems?: FeedbackItem[];
}) {
  const services = rawServices.filter((s) => s.isVisible !== false);
  const portfolio = rawPortfolio.filter((p) => p.isVisible !== false);
  const faqs = rawFaqs.filter((f) => f.isVisible !== false);
  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PortalNavbar
        brandTitle="Dubey IT Solutions"
        brandHref="/services"
        accent="blue"
        items={[
          { label: "Web & Apps", href: "#web-apps" },
          { label: "AI Automation", href: "#ai-automation" },
          { label: "IoT Prototyping", href: "#iot-prototyping" },
          { label: "Portfolio", href: "#portfolio" },
        ]}
        ctaLabel="Client Login"
        ctaHref="/portal"
      />

      {/* Services Hero */}
      <section className="relative bg-navy-950 text-white py-16 sm:py-22 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 bg-grid-dark opacity-70" />
        <div className="pointer-events-none absolute -top-24 left-1/3 h-80 w-80 rounded-full bg-blue-600/30 blur-[110px]" />

        <div className="container relative z-10 max-w-4xl space-y-5">
          <Badge variant="dark" className="border-blue-400/40 text-blue-200">
            Software Engineering · AI Agents · Embedded Hardware
          </Badge>
          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.1]">
            We Engineer Reliable Software,{" "}
            <span className="text-sky-400">AI Automation &amp; IoT Systems</span>
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
            Partner directly with founder-engineer {BUSINESS.founder} and our engineering team in
            Thane West. Every engagement includes a live Client Tracker portal, milestone billing,
            and clean Non-GST invoicing.
          </p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href="#quote"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-6 text-sm font-semibold text-white hover:bg-blue-500 transition-colors"
            >
              Request Project Quote <ArrowRight className="h-4 w-4" />
            </a>
            <Link
              href="/portal/client"
              className="inline-flex h-11 items-center rounded-xl border border-slate-700 bg-slate-900 px-5 text-sm font-semibold text-slate-100 hover:bg-slate-800"
            >
              Track Active Project
            </Link>
          </div>
          <div className="flex flex-wrap items-center gap-6 pt-3 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              MSME Registered Delivery Partner
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Briefcase className="h-4 w-4 text-sky-400" />
              Thane · Navi Mumbai · Mumbai · Pan-India
            </span>
          </div>
        </div>
      </section>

      {/* Core Service Pillars */}
      <section className="py-16">
        <div className="container space-y-6">
          {services.map((service) => {
            const Icon = ICONS[service.category];
            return (
              <div
                key={service.id}
                id={service.slug}
                className="grid gap-6 lg:grid-cols-12 rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm"
              >
                <div className="lg:col-span-5 space-y-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-600 text-white shadow-sm">
                    <Icon className="h-6 w-6" />
                  </div>
                  <h2 className="text-2xl font-bold text-slate-900">{service.title}</h2>
                  <p className="text-sm font-medium text-blue-700">{service.tagline}</p>
                  <p className="text-sm text-slate-600 leading-relaxed">{service.description}</p>
                  <div className="flex flex-wrap gap-3 pt-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 font-semibold text-slate-900">
                      Starting {service.startingPrice}
                    </span>
                    <span className="inline-flex items-center gap-1.5 rounded-lg bg-blue-50 px-3 py-1.5 font-medium text-blue-800">
                      <Clock className="h-3.5 w-3.5" />
                      {service.timeline}
                    </span>
                  </div>
                </div>

                <div className="lg:col-span-7 flex flex-col justify-between space-y-5 lg:border-l lg:border-slate-100 lg:pl-8">
                  <div>
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500 mb-3">
                      Key Deliverables
                    </h3>
                    <ul className="space-y-2 text-sm text-slate-700">
                      {service.deliverables.map((d) => (
                        <li key={d} className="flex items-start gap-2">
                          <CheckCircle2 className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-slate-100">
                    <div className="flex flex-wrap gap-1.5">
                      {service.techStack.map((tech) => (
                        <span
                          key={tech}
                          className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-mono text-slate-700"
                        >
                          {tech}
                        </span>
                      ))}
                    </div>
                    <a
                      href="#quote"
                      className="text-sm font-semibold text-blue-600 hover:underline inline-flex items-center gap-1"
                    >
                      Get Quote <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Portfolio */}
      <section id="portfolio" className="py-16 bg-white border-y border-slate-200">
        <div className="container">
          <div className="mb-10">
            <Badge variant="blue" className="mb-2">
              Live Technical Capabilities &amp; Reference Architectures
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              Production Architectures We Design &amp; Deploy
            </h2>
            <p className="text-sm text-slate-600 mt-1.5 max-w-2xl">
              Explore live systems and reference blueprints showcasing our engineering stack across
              Next.js platforms, Applied GenAI/RAG, and STM32/ESP32 IoT hardware.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {portfolio.map((item) => (
              <div
                key={item.id}
                className="flex flex-col rounded-2xl border border-slate-200 bg-slate-50/70 p-6 space-y-3"
              >
                <Badge variant="blue" className="w-fit">
                  {item.category}
                </Badge>
                <h3 className="text-lg font-bold text-slate-900">{item.title}</h3>
                <p className="text-xs font-medium text-slate-500">{item.client}</p>
                <p className="text-sm text-slate-700 leading-relaxed flex-1">{item.summary}</p>
                <p className="rounded-lg bg-emerald-50 border border-emerald-200/70 px-3 py-2 text-xs font-medium text-emerald-800">
                  Capability: {item.impact}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {item.stack.map((s) => (
                    <span key={s} className="text-[10px] font-mono text-slate-600 bg-white border border-slate-200 px-2 py-0.5 rounded">
                      {s}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Quote Form */}
      <section id="quote" className="py-16">
        <div className="container max-w-2xl">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-slate-900">Book a Project Scoping &amp; Quote</h2>
            <p className="text-sm text-slate-600 mt-1.5">
              Share your idea, timeline, or hardware spec. We respond with architecture options &amp; a clear milestone quote.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
            <InquiryForm
              source="services"
              defaultSubject="New Software / AI / IoT Project Quote"
              submitLabel="Request Technical Proposal & Quote"
              showOrganization
            />
          </div>
        </div>
      </section>

      <FeedbackShowcase
        items={feedbackItems}
        verticalFilter="Services"
        title="Verified Client Reviews"
        subtitle="Genuine feedback from startups and businesses working with Dubey IT Solutions."
      />
      <FaqSection faqs={faqs} />
      <GroupFooter portalName={BUSINESS.entities.solutions} currentPath="/services" />
    </div>
  );
}
