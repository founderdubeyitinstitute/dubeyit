"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, useInView } from "framer-motion";
import {
  GraduationCap,
  Cpu,
  Code2,
  Building2,
  ArrowUpRight,
  ShieldCheck,
  MapPin,
  Phone,
  LogIn,
  CheckCircle2,
  ChevronDown,
  Sparkles,
  Award,
  Terminal,
  ArrowRight,
  Layers,
  BadgeCheck,
} from "lucide-react";
import { BUSINESS, COMPLIANCE_LINKS } from "@/config/business";
import { FeedbackShowcase } from "@/components/shared/feedback-showcase";
import { cn } from "@/lib/utils";
import type { ContactCMS, HomepageCMS } from "@/types";

const PORTAL_STYLES = {
  institute: {
    icon: GraduationCap,
    gradient: "from-indigo-500 via-indigo-600 to-cyan-500",
    hoverBorder: "hover:border-indigo-400/70",
    glow: "group-hover:shadow-indigo-500/20",
    badge: "bg-indigo-500/15 text-indigo-200 border-indigo-400/30",
    accentText: "text-indigo-300",
    pillBg: "bg-indigo-600",
    panelAccent: "from-indigo-600/20 via-slate-900 to-cyan-600/15",
  },
  store: {
    icon: Cpu,
    gradient: "from-emerald-500 via-emerald-600 to-teal-500",
    hoverBorder: "hover:border-emerald-400/70",
    glow: "group-hover:shadow-emerald-500/20",
    badge: "bg-emerald-500/15 text-emerald-200 border-emerald-400/30",
    accentText: "text-emerald-300",
    pillBg: "bg-emerald-600",
    panelAccent: "from-emerald-600/20 via-slate-900 to-teal-600/15",
  },
  services: {
    icon: Code2,
    gradient: "from-blue-500 via-blue-600 to-sky-500",
    hoverBorder: "hover:border-blue-400/70",
    glow: "group-hover:shadow-blue-500/20",
    badge: "bg-blue-500/15 text-blue-200 border-blue-400/30",
    accentText: "text-sky-300",
    pillBg: "bg-blue-600",
    panelAccent: "from-blue-600/20 via-slate-900 to-sky-600/15",
  },
  corporate: {
    icon: Building2,
    gradient: "from-sky-500 via-blue-700 to-slate-700",
    hoverBorder: "hover:border-sky-400/70",
    glow: "group-hover:shadow-sky-500/20",
    badge: "bg-sky-500/15 text-sky-200 border-sky-400/30",
    accentText: "text-sky-200",
    pillBg: "bg-sky-600",
    panelAccent: "from-sky-600/20 via-slate-900 to-blue-800/15",
  },
} as const;

function AnimatedCounter({ value, suffix }: { value: number; suffix: string }) {
  const ref = useRef<HTMLSpanElement | null>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    if (!inView) return;
    const duration = 1200;
    const startTime = performance.now();
    let raf = 0;

    function tick(now: number) {
      const progress = Math.min(1, (now - startTime) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        raf = requestAnimationFrame(tick);
      }
    }

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, value]);

  return (
    <span ref={ref} className="tabular-nums">
      {display.toLocaleString("en-IN")}
      {suffix}
    </span>
  );
}

export function GatewayClient({
  homepage,
  contact,
}: {
  homepage: HomepageCMS;
  contact: ContactCMS;
}) {
  const [activeTabId, setActiveTabId] = useState<string>(
    homepage.ecosystemTabs[0]?.id || "institute"
  );
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const vis = homepage.sectionVisibility || {};
  const visiblePortalCards = homepage.portalCards.filter((c) => c.isVisible !== false);
  const visibleImpactStats = homepage.impactStats.filter((s) => s.isVisible !== false);
  const visibleFaqs = homepage.faqs.filter((f) => f.isVisible !== false);
  const feedbackItems = homepage.feedbackItems || [];

  const activeTab =
    homepage.ecosystemTabs.find((t) => t.id === activeTabId) || homepage.ecosystemTabs[0];
  const activeStyle = activeTab
    ? PORTAL_STYLES[activeTab.id] || PORTAL_STYLES.institute
    : PORTAL_STYLES.institute;
  const ActiveTabIcon = activeStyle.icon;

  return (
    <div className="min-h-screen flex flex-col bg-navy-950 text-white relative overflow-x-hidden">
      {/* Subtle architectural background glow + grid */}
      <div className="pointer-events-none fixed inset-0 bg-grid-dark opacity-70" />
      <div className="pointer-events-none fixed -top-40 left-1/2 -translate-x-1/2 h-[480px] w-[960px] rounded-full bg-indigo-600/20 blur-[125px]" />
      <div className="pointer-events-none fixed bottom-0 right-0 h-[360px] w-[540px] rounded-full bg-cyan-500/10 blur-[115px]" />

      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-slate-800/70 bg-navy-950/75 backdrop-blur-md">
        <div className="container flex h-16 items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400 font-display text-sm font-bold text-white shadow-lg shadow-indigo-500/25">
              D
            </div>
            <div>
              <p className="font-display text-sm font-bold tracking-tight text-white">
                {BUSINESS.parentBrand}
              </p>
              <p className="text-[10px] uppercase tracking-wider text-slate-400">
                Thane West · Mumbai · Pan-India
              </p>
            </div>
          </Link>

          <nav className="hidden md:flex items-center gap-5 text-xs font-medium text-slate-300">
            <a href="#ecosystem" className="hover:text-white transition-colors">
              Ecosystem
            </a>
            <a href="#founder" className="hover:text-white transition-colors">
              Founder
            </a>
            <a href="#reviews" className="hover:text-white transition-colors">
              Reviews
            </a>
            <a href="#faqs" className="hover:text-white transition-colors">
              FAQs
            </a>
          </nav>

          <div className="flex items-center gap-3">
            <a
              href={`tel:${contact.phone.replace(/\s+/g, "")}`}
              className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-300 hover:text-white transition-colors"
            >
              <Phone className="h-3.5 w-3.5 text-emerald-400" />
              {contact.phone}
            </a>
            <Link
              href="/portal"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 text-xs font-semibold text-white hover:bg-slate-800 hover:border-slate-500 transition-all"
            >
              <LogIn className="h-3.5 w-3.5 text-indigo-400" />
              Unified Portal
            </Link>
          </div>
        </div>
      </header>

      {/* ================================================================= */}
      {/* ABOVE THE FOLD: Prominent 4-Card Isolated Portal Selector         */}
      {/* ================================================================= */}
      {vis.hero !== false ? (
      <section className="relative z-10 py-10 sm:py-16">
        <div className="container">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="text-center max-w-2xl mx-auto mb-10"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-[11px] font-medium text-indigo-200 mb-4">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              {homepage.heroBadge}
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white leading-[1.12]">
              {homepage.heroTitlePrefix}{" "}
              <span className="bg-gradient-to-r from-indigo-400 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
                {homepage.heroTitleHighlight}
              </span>
            </h1>
            <p className="mt-3 text-sm sm:text-base text-slate-300">{homepage.heroSubtitle}</p>
          </motion.div>

          {vis.portalCards !== false ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
            {visiblePortalCards.map((card, index) => {
              const style = PORTAL_STYLES[card.id] || PORTAL_STYLES.institute;
              const Icon = style.icon;
              return (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 18 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.42, delay: 0.08 * index }}
                >
                  <Link
                    href={card.href}
                    className={`group flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-900/75 p-6 backdrop-blur-md transition-all duration-300 hover:-translate-y-1.5 hover:bg-slate-900 shadow-xl ${style.hoverBorder} ${style.glow}`}
                  >
                    <div className="flex items-start justify-between gap-3 mb-5">
                      <div
                        className={`flex h-12 w-12 items-center justify-center rounded-xl bg-gradient-to-br ${style.gradient} text-white shadow-lg`}
                      >
                        <Icon className="h-6 w-6" />
                      </div>
                      <ArrowUpRight className="h-5 w-5 text-slate-500 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-white" />
                    </div>

                    <span
                      className={`inline-flex w-fit rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide mb-3 ${style.badge}`}
                    >
                      {card.eyebrow}
                    </span>

                    <h2 className="text-xl font-bold text-white group-hover:text-cyan-200 transition-colors">
                      {card.title}
                    </h2>

                    <p className="mt-2.5 text-sm leading-relaxed text-slate-400 flex-1">
                      {card.description}
                    </p>

                    <div className="mt-6 pt-4 border-t border-slate-800/80 space-y-2.5">
                      <p className="text-[11px] font-mono text-slate-400">{card.meta}</p>
                      <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-white group-hover:text-cyan-300 transition-colors">
                        {card.cta}
                        <ArrowUpRight className="h-4 w-4" />
                      </span>
                    </div>
                  </Link>
                </motion.div>
              );
            })}
          </div>
          ) : null}

          <div className="mt-10 flex justify-center">
            <a
              href="#ecosystem"
              className="inline-flex items-center gap-2 text-xs font-medium text-slate-400 hover:text-cyan-300 transition-colors"
            >
              Scroll to explore the Dubey IT ecosystem
              <ChevronDown className="h-4 w-4 animate-bounce" />
            </a>
          </div>
        </div>
      </section>
      ) : null}

      {/* ================================================================= */}
      {/* 1. INTERACTIVE ECOSYSTEM PREVIEW (Tabbed Showcase)                */}
      {/* ================================================================= */}
      {vis.ecosystemPreview !== false ? (
      <section id="ecosystem" className="relative z-10 py-16 sm:py-20 border-t border-slate-800/70">
        <div className="container">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-400/25 bg-cyan-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-cyan-300 mb-3">
              <Layers className="h-3.5 w-3.5" /> Interactive Ecosystem Preview
            </span>
            <h2 className="text-2xl sm:text-4xl font-bold text-white">
              Inside Each Specialized Vertical
            </h2>
            <p className="mt-2.5 text-sm text-slate-400">
              Switch tabs to preview what makes our labs, kits, software delivery, and workshops
              genuinely practical.
            </p>
          </div>

          {/* Tab Selector with Framer Motion layoutId */}
          <div className="flex flex-wrap justify-center gap-2 mb-8">
            {homepage.ecosystemTabs.map((tab) => {
              const isActive = tab.id === activeTab?.id;
              const style = PORTAL_STYLES[tab.id] || PORTAL_STYLES.institute;
              const Icon = style.icon;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTabId(tab.id)}
                  className={cn(
                    "relative inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors",
                    isActive
                      ? "border-transparent text-white"
                      : "border-slate-800 bg-slate-900/60 text-slate-400 hover:text-white hover:border-slate-700"
                  )}
                >
                  {isActive ? (
                    <motion.span
                      layoutId="ecosystem-active-pill"
                      transition={{ type: "spring", stiffness: 380, damping: 32 }}
                      className={cn("absolute inset-0 rounded-xl shadow-lg", style.pillBg)}
                    />
                  ) : null}
                  <Icon className="relative z-10 h-4 w-4" />
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Preview Panel */}
          <AnimatePresence mode="wait">
            {activeTab ? (
              <motion.div
                key={activeTab.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.25 }}
                className={cn(
                  "rounded-3xl border border-slate-800 bg-gradient-to-br p-6 sm:p-10 shadow-2xl grid gap-8 lg:grid-cols-12 items-center",
                  activeStyle.panelAccent
                )}
              >
                <div className="lg:col-span-7 space-y-5">
                  <span
                    className={cn(
                      "inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider",
                      activeStyle.accentText
                    )}
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {activeTab.subtitle}
                  </span>
                  <h3 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                    {activeTab.title}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                    {activeTab.description}
                  </p>
                  <ul className="space-y-2.5 text-sm text-slate-200">
                    {activeTab.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0 mt-1" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="pt-2">
                    <Link
                      href={activeTab.ctaHref}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-navy-950 hover:bg-slate-100 transition-colors"
                    >
                      {activeTab.ctaLabel}
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </div>
                </div>

                <div className="lg:col-span-5">
                  <div className="rounded-2xl border border-slate-700/80 bg-navy-950/90 p-6 space-y-5 shadow-inner">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                      <div className="flex items-center gap-2.5">
                        <div
                          className={cn(
                            "flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br text-white",
                            activeStyle.gradient
                          )}
                        >
                          <ActiveTabIcon className="h-5 w-5" />
                        </div>
                        <div>
                          <p className="text-xs font-mono text-slate-400">LIVE SNAPSHOT</p>
                          <p className="text-sm font-bold text-white">{activeTab.label}</p>
                        </div>
                      </div>
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-400 animate-pulse" />
                    </div>

                    <div className="grid grid-cols-3 gap-3">
                      {activeTab.metrics.map((m) => (
                        <div
                          key={m.label}
                          className="rounded-xl border border-slate-800 bg-slate-900/70 p-3 text-center"
                        >
                          <p className={cn("text-base sm:text-lg font-bold", activeStyle.accentText)}>
                            {m.value}
                          </p>
                          <p className="text-[10px] uppercase tracking-wider text-slate-400 mt-0.5">
                            {m.label}
                          </p>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-4 font-mono text-[11px] text-slate-300 space-y-1.5">
                      <p className="text-emerald-400 flex items-center gap-1.5">
                        <Terminal className="h-3.5 w-3.5" /> dubey-it-group --vertical={activeTab.id}
                      </p>
                      <p className="text-slate-400">→ Direct standard pricing active</p>
                      <p className="text-slate-400">→ Non-GST verified invoicing enabled</p>
                      <p className="text-cyan-300">→ Ready: {activeTab.ctaHref}</p>
                    </div>
                  </div>
                </div>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </div>
      </section>
      ) : null}

      {/* ================================================================= */}
      {/* 2. ANIMATED IMPACT & TRUST STRIP                                  */}
      {/* ================================================================= */}
      {vis.impactStrip !== false ? (
      <section className="relative z-10 border-y border-slate-800/80 bg-slate-900/60 backdrop-blur py-14">
        <div className="container">
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4 mb-8">
            {visibleImpactStats.map((stat, idx) => (
              <motion.div
                key={stat.id}
                initial={{ opacity: 0, y: 16 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.4, delay: idx * 0.08 }}
                className="rounded-2xl border border-slate-800 bg-navy-950/70 p-6 text-center"
              >
                <p className="text-2xl sm:text-3xl font-bold bg-gradient-to-r from-indigo-300 via-cyan-300 to-emerald-300 bg-clip-text text-transparent leading-tight">
                  {stat.displayValue ? (
                    stat.displayValue
                  ) : (
                    <AnimatedCounter value={stat.value} suffix={stat.suffix} />
                  )}
                </p>
                <p className="mt-2 text-sm font-semibold text-white">{stat.label}</p>
                <p className="mt-1 text-xs text-slate-400">{stat.description}</p>
              </motion.div>
            ))}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-4 py-1.5 font-mono text-emerald-300">
              <BadgeCheck className="h-4 w-4" /> Udyam MSME: {contact.udyam}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-4 py-1.5 font-mono text-cyan-200">
              <ShieldCheck className="h-4 w-4" /> Gumasta Verified: {contact.gumasta}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800/70 px-4 py-1.5 text-slate-300">
              <Award className="h-4 w-4 text-amber-400" /> Non-GST Registered Entity
            </span>
          </div>
        </div>
      </section>
      ) : null}

      {/* ================================================================= */}
      {/* 3. FOUNDER & MISSION SPOTLIGHT                                    */}
      {/* ================================================================= */}
      {vis.founder !== false ? (
      <section id="founder" className="relative z-10 py-16 sm:py-22">
        <div className="container">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-60px" }}
            transition={{ duration: 0.45 }}
            className="grid gap-8 lg:grid-cols-12 items-center rounded-3xl border border-slate-800 bg-slate-900/75 p-7 sm:p-12 backdrop-blur-md"
          >
            <div className="lg:col-span-5 flex flex-col items-start space-y-5">
              <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-gradient-to-br from-indigo-500 via-cyan-500 to-emerald-500 text-3xl font-bold text-white shadow-2xl shadow-indigo-500/25">
                VD
              </div>
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/10 px-3 py-1 text-[11px] font-semibold uppercase tracking-wide text-indigo-200 mb-3">
                  {homepage.founder.badge}
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">
                  {homepage.founder.name}
                </h2>
                <p className="text-sm text-cyan-300 mt-1">{homepage.founder.title}</p>
              </div>
              <div className="flex items-start gap-2 text-xs text-slate-400">
                <MapPin className="h-4 w-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{homepage.founder.location}</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {homepage.founder.credentials.map((cred) => (
                  <span
                    key={cred}
                    className="rounded-lg border border-slate-700 bg-navy-950/70 px-2.5 py-1 text-[11px] font-mono text-slate-300"
                  >
                    {cred}
                  </span>
                ))}
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <p className="text-sm sm:text-base text-slate-300 leading-relaxed">
                {homepage.founder.bio}
              </p>
              <div className="space-y-3 pt-1">
                {homepage.founder.highlights.map((item) => (
                  <div
                    key={item}
                    className="flex items-start gap-3 rounded-xl border border-slate-800 bg-navy-950/60 p-3.5 text-sm text-slate-200"
                  >
                    <CheckCircle2 className="h-4 w-4 text-cyan-400 shrink-0 mt-0.5" />
                    <span>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </div>
      </section>
      ) : null}

      {/* ================================================================= */}
      {/* 4. INTERACTIVE TECH STACK MARQUEE                                 */}
      {/* ================================================================= */}
      {vis.techStack !== false ? (
      <section className="relative z-10 py-12 border-y border-slate-800/80 bg-navy-950/90 overflow-hidden">
        <div className="container mb-6 text-center">
          <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-slate-400">
            Technologies Taught &amp; Engineered Daily
          </p>
        </div>
        <div className="relative overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-navy-950 to-transparent z-10" />
          <div className="pointer-events-none absolute inset-y-0 right-0 w-24 bg-gradient-to-l from-navy-950 to-transparent z-10" />
          <div className="animate-marquee gap-4 py-2">
            {[...homepage.techStack, ...homepage.techStack].map((tech, idx) => (
              <span
                key={`${tech}-${idx}`}
                className="inline-flex shrink-0 items-center gap-2 rounded-full border border-slate-700/80 bg-slate-900/90 px-5 py-2.5 text-xs sm:text-sm font-mono font-medium text-slate-200 hover:border-cyan-400/60 hover:text-cyan-200 transition-colors"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />
                {tech}
              </span>
            ))}
          </div>
        </div>
      </section>
      ) : null}

      {/* ================================================================= */}
      {/* 5. VERIFIED AUDIO / VIDEO / TEXT FEEDBACK WALL                    */}
      {/* ================================================================= */}
      {vis.feedback !== false ? (
        <div id="reviews">
          <FeedbackShowcase items={feedbackItems} dark />
        </div>
      ) : null}

      {/* ================================================================= */}
      {/* 6. INTERACTIVE FAQ ACCORDION                                      */}
      {/* ================================================================= */}
      {vis.faqs !== false && visibleFaqs.length > 0 ? (
      <section id="faqs" className="relative z-10 py-16 border-t border-slate-800/70">
        <div className="container max-w-3xl">
          <div className="text-center mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-white">Frequently Asked Questions</h2>
            <p className="mt-2 text-sm text-slate-400">
              Straight answers on pricing, registrations, syllabi &amp; portal access.
            </p>
          </div>

          <div className="space-y-3">
            {visibleFaqs.map((item, idx) => {
              const isOpen = openFaq === idx;
              return (
                <div
                  key={item.question}
                  className="rounded-2xl border border-slate-800 bg-slate-900/70 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaq(isOpen ? null : idx)}
                    className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-slate-800/50 transition-colors"
                  >
                    <span className="text-sm sm:text-base font-semibold text-white">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200",
                        isOpen && "rotate-180 text-cyan-400"
                      )}
                    />
                  </button>
                  <AnimatePresence initial={false}>
                    {isOpen ? (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.2 }}
                      >
                        <div className="px-5 pb-4 pt-1 text-sm text-slate-300 leading-relaxed border-t border-slate-800/60">
                          {item.answer}
                        </div>
                      </motion.div>
                    ) : null}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>
        </div>
      </section>
      ) : null}

      {/* ================================================================= */}
      {/* 7. FINAL CTA BANNER                                               */}
      {/* ================================================================= */}
      {vis.ctaBanner !== false ? (
      <section className="relative z-10 py-16">
        <div className="container">
          <div className="rounded-3xl border border-indigo-500/30 bg-gradient-to-r from-indigo-900/60 via-slate-900 to-cyan-900/50 p-8 sm:p-14 text-center space-y-5 shadow-2xl">
            <h2 className="text-2xl sm:text-4xl font-bold text-white max-w-2xl mx-auto leading-tight">
              {homepage.ctaTitle}
            </h2>
            <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto">
              {homepage.ctaSubtitle}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <Link
                href={homepage.ctaPrimaryHref}
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-white px-7 text-sm font-bold text-navy-950 hover:bg-slate-100 transition-colors shadow-lg"
              >
                {homepage.ctaPrimaryLabel}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href={homepage.ctaSecondaryHref}
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-slate-600 bg-slate-900/80 px-7 text-sm font-semibold text-white hover:bg-slate-800 transition-colors"
              >
                {homepage.ctaSecondaryLabel}
              </Link>
              <Link
                href="/refer"
                className="inline-flex h-12 items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-6 text-sm font-semibold text-emerald-200 hover:bg-emerald-500/25 transition-colors"
              >
                Refer &amp; Earn
              </Link>
            </div>
          </div>
        </div>
      </section>
      ) : null}

      {/* Footer Strip */}
      <footer className="relative z-10 border-t border-slate-800/80 bg-navy-950/95 py-6">
        <div className="container space-y-4 text-[11px] text-slate-400">
          <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 border-b border-slate-800/70 pb-4">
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

          <div className="flex flex-col lg:flex-row items-center justify-between gap-3">
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1.5">
              <span className="inline-flex items-center gap-1.5 text-emerald-300 font-mono">
                <ShieldCheck className="h-3.5 w-3.5" />
                Udyam MSME: {contact.udyam}
              </span>
              <span className="hidden sm:inline text-slate-700">|</span>
              <span className="font-mono text-slate-300">Gumasta: {contact.gumasta}</span>
              <span className="hidden sm:inline text-slate-700">|</span>
              <span>Non-GST Registered Entity</span>
            </div>

            <div className="flex items-center gap-1.5 text-center">
              <MapPin className="h-3.5 w-3.5 text-indigo-400 shrink-0" />
              <span>{contact.cityShort}</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
