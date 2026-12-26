"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Handshake,
  Link2,
  ShieldCheck,
  Wallet,
  ArrowRight,
  CheckCircle2,
  IndianRupee,
  Clock,
  Sparkles,
} from "lucide-react";
import { PortalNavbar } from "@/components/shared/portal-navbar";
import { GroupFooter } from "@/components/shared/group-footer";
import { FaqSection } from "@/components/shared/faq-section";
import { Badge } from "@/components/ui/badge";
import { BUSINESS } from "@/config/business";
import { formatINR } from "@/lib/utils";
import type { FAQItem, ReferralSettings } from "@/types";

const REFER_FAQS: FAQItem[] = [
  {
    question: "Who can join the Dubey IT Referral Partner Program?",
    answer:
      "Students, alumni, freelancers, college ambassadors, trainers, and agencies can register free at `/portal` (choose Referral Partner) and receive their unique `REF-XXXX` tracking link immediately.",
  },
  {
    question: "When does my commission become eligible for payout?",
    answer:
      "Commission is logged as `Pending` upon enrollment or partial payment and strictly moves to `Eligible / Approved` ONLY after 100% full payment is verified for that course, hardware kit, or IT service order.",
  },
  {
    question: "How long does the referral tracking cookie last?",
    answer:
      "When a visitor clicks any of your shareable links (`/?ref=CODE`, `/institute?ref=CODE`, `/store?ref=CODE`, `/services?ref=CODE`), their referral attribution is saved securely for 30 days.",
  },
  {
    question: "How are approved commissions paid out?",
    answer:
      "Add your UPI ID or Bank Account details inside `/portal/partner`. Admin releases approved payouts directly via UPI or Bank Transfer and records the transaction reference in your payout ledger.",
  },
];

export function ReferClient({ settings }: { settings: ReferralSettings }) {
  const [referralsCount, setReferralsCount] = useState(3);
  const sampleCoursePayout =
    settings.itemRules.find((r) => r.itemId === "ai-ml-genai-mastery")?.value || 3500;
  const estEarnings = referralsCount * sampleCoursePayout;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PortalNavbar
        brandTitle="Dubey IT Partner Program"
        brandHref="/refer"
        accent="emerald"
        items={[
          { label: "How It Works", href: "#how" },
          { label: "Commission Rates", href: "#rates" },
          { label: "Estimator", href: "#estimator" },
          { label: "FAQs", href: "#faqs" },
        ]}
        ctaLabel="Partner Login"
        ctaHref="/portal?signup=partner"
      />

      {/* Hero */}
      <section className="relative overflow-hidden bg-navy-950 text-white py-16 sm:py-22">
        <div className="pointer-events-none absolute inset-0 bg-grid-dark opacity-70" />
        <div className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-emerald-600/25 blur-[110px]" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-72 w-72 rounded-full bg-indigo-600/25 blur-[110px]" />

        <div className="container relative z-10 grid gap-10 lg:grid-cols-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            className="lg:col-span-7 space-y-5"
          >
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/30 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
              <Sparkles className="h-3.5 w-3.5" />
              30-Day Tracking · Verified UPI / Bank Payouts
            </span>
            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.1]">
              Refer Students, Kits &amp; Clients.{" "}
              <span className="bg-gradient-to-r from-emerald-300 via-cyan-300 to-indigo-300 bg-clip-text text-transparent">
                Earn Transparent Commissions.
              </span>
            </h1>
            <p className="text-sm sm:text-base text-slate-300 max-w-2xl leading-relaxed">
              Share your unique referral link across Dubey IT Institute, Hardware Store, and IT
              Solutions. Track clicks, leads, pending balances, and 100%-payment-verified payouts
              live in your Partner Dashboard.
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/portal?signup=partner"
                className="inline-flex h-12 items-center gap-2 rounded-xl bg-emerald-600 px-6 text-sm font-semibold text-white hover:bg-emerald-500 shadow-lg shadow-emerald-600/25 transition-all"
              >
                <Handshake className="h-4 w-4" />
                Join Free as Referral Partner
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/portal/partner"
                className="inline-flex h-12 items-center rounded-xl border border-slate-700 bg-slate-900/80 px-6 text-sm font-semibold text-white hover:bg-slate-800"
              >
                Open Partner Dashboard
              </Link>
            </div>
          </motion.div>

          <div
            id="estimator"
            className="lg:col-span-5 rounded-2xl border border-emerald-500/30 bg-slate-900/85 p-6 backdrop-blur-lg shadow-2xl space-y-5"
          >
            <div className="flex items-center justify-between">
              <Badge variant="dark" className="border-emerald-400/40 text-emerald-200">
                Commission Formula Preview
              </Badge>
              <IndianRupee className="h-5 w-5 text-emerald-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400">
                Example verified full-payment enrollments:{" "}
                <strong className="text-white">{referralsCount}</strong>
              </p>
              <input
                type="range"
                min={1}
                max={10}
                value={referralsCount}
                onChange={(e) => setReferralsCount(Number(e.target.value))}
                className="w-full mt-3 accent-emerald-500"
              />
            </div>
            <div className="rounded-xl border border-slate-800 bg-navy-950/80 p-4 text-center">
              <p className="text-[11px] uppercase tracking-wider text-slate-400">
                Rate × Verified Referrals
              </p>
              <p className="text-4xl font-bold text-emerald-300 mt-1">{formatINR(estEarnings)}</p>
              <p className="text-[11px] text-slate-400 mt-1.5">
                Formula: {referralsCount} × {formatINR(sampleCoursePayout)} configured flat rate
                (illustrative only — not a guarantee or past payout claim)
              </p>
            </div>
            <p className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              Strict trigger: Commission moves to Eligible ONLY after 100% full payment.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section id="how" className="py-16 bg-white border-b border-slate-200">
        <div className="container">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">How It Works</h2>
            <p className="text-sm text-slate-600 mt-1.5">
              Built for total transparency—zero hidden spreadsheets or delayed guesswork.
            </p>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                icon: Link2,
                title: "1. Get Your Unique Link",
                desc: "Register free as a Partner to receive your `REF-XXXX` code and ready-to-share URLs for every vertical.",
              },
              {
                icon: Clock,
                title: "2. Track Clicks & Pending Fees",
                desc: "30-day cookie attribution automatically attaches your code to signups, inquiries, and Razorpay checkouts.",
              },
              {
                icon: Wallet,
                title: "3. Get Paid on Full Verification",
                desc: "Once 100% payment clears, status flips to Eligible and Admin transfers directly via UPI or Bank Transfer.",
              },
            ].map((step) => {
              const Icon = step.icon;
              return (
                <div
                  key={step.title}
                  className="rounded-2xl border border-slate-200 bg-slate-50/70 p-6 space-y-3"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-600 text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="text-lg font-bold text-slate-900">{step.title}</h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{step.desc}</p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Live Commission Structure */}
      <section id="rates" className="py-16">
        <div className="container max-w-4xl">
          <div className="text-center mb-10">
            <Badge variant="emerald" className="mb-2">
              Admin-Managed Commission Schedule
            </Badge>
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">Current Partner Payout Rates</h2>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Vertical / Program</th>
                  <th className="px-5 py-3.5">Commission Type</th>
                  <th className="px-5 py-3.5 text-right">Reward</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {settings.itemRules.map((rule) => (
                  <tr key={rule.itemId} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-semibold text-slate-900">{rule.itemLabel}</td>
                    <td className="px-5 py-4">
                      <Badge variant={rule.type === "flat" ? "default" : "emerald"}>
                        {rule.type === "flat" ? "Fixed Flat ₹" : "Percentage %"}
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-right font-bold text-emerald-700">
                      {rule.type === "flat" ? formatINR(rule.value) : `${rule.value}%`}
                    </td>
                  </tr>
                ))}
                <tr className="bg-slate-50/60">
                  <td className="px-5 py-4 font-medium text-slate-700">
                    All Other Courses &amp; Eligible Items (Default)
                  </td>
                  <td className="px-5 py-4">
                    <Badge variant="slate">
                      {settings.defaultCommissionType === "flat" ? "Fixed Flat ₹" : "Percentage %"}
                    </Badge>
                  </td>
                  <td className="px-5 py-4 text-right font-bold text-emerald-700">
                    {settings.defaultCommissionType === "flat"
                      ? formatINR(settings.defaultCommissionValue)
                      : `${settings.defaultCommissionValue}%`}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Self-referrals automatically blocked
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Transaction reference logged for every payout
            </span>
          </div>
        </div>
      </section>

      <div id="faqs">
        <FaqSection faqs={REFER_FAQS} />
      </div>
      <GroupFooter portalName="Dubey IT Partner Program" currentPath="/refer" />
    </div>
  );
}
