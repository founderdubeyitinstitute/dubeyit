"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Copy,
  Check,
  MousePointerClick,
  Users,
  Clock,
  CheckCircle2,
  Wallet,
  Save,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { PortalShell } from "@/components/portal/portal-shell";
import { OnboardingGate } from "@/components/onboarding/onboarding-gate";
import { MyDocumentsVault } from "@/components/portal/my-documents-vault";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/ui/toast";
import { DEFAULT_ONBOARDING_SETTINGS } from "@/lib/billing-math";
import { BUSINESS } from "@/config/business";
import { formatDateIN, formatINR } from "@/lib/utils";
import type {
  AppUser,
  BillingPlan,
  OnboardingSettings,
  PaymentProofSubmission,
  ReferralPartner,
  ReferralPayout,
  ReferralRecord,
  UserVaultDocument,
} from "@/types";

export default function PartnerDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();

  const [loadingData, setLoadingData] = useState(true);
  const [profile, setProfile] = useState<AppUser | null>(null);
  const [settings, setSettings] = useState<OnboardingSettings>(DEFAULT_ONBOARDING_SETTINGS);
  const [billingPlans, setBillingPlans] = useState<BillingPlan[]>([]);
  const [paymentProofs, setPaymentProofs] = useState<PaymentProofSubmission[]>([]);
  const [documents, setDocuments] = useState<UserVaultDocument[]>([]);

  const [partner, setPartner] = useState<ReferralPartner | null>(null);
  const [referrals, setReferrals] = useState<ReferralRecord[]>([]);
  const [payouts, setPayouts] = useState<ReferralPayout[]>([]);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [savingPayoutDetails, setSavingPayoutDetails] = useState(false);

  const [payoutForm, setPayoutForm] = useState({
    upiId: "",
    bankAccountName: "",
    bankAccountNumber: "",
    bankIfsc: "",
    phone: "",
  });

  const loadWorkspace = useCallback(async () => {
    setLoadingData(true);
    try {
      const [meRes, partRes, refRes] = await Promise.all([
        fetch("/api/onboarding/me", { credentials: "include" }),
        fetch("/api/referrals/partners", { credentials: "include" }),
        fetch("/api/referrals", { credentials: "include" }),
      ]);
      if (meRes.ok) {
        const d = await meRes.json();
        if (d.user) setProfile(d.user);
        if (d.settings) setSettings(d.settings);
        if (Array.isArray(d.billingPlans)) setBillingPlans(d.billingPlans);
        if (Array.isArray(d.paymentProofs)) setPaymentProofs(d.paymentProofs);
        if (Array.isArray(d.documents)) setDocuments(d.documents);
      }
      if (partRes.ok) {
        const d = await partRes.json();
        if (Array.isArray(d.partners) && d.partners[0]) {
          const p = d.partners[0] as ReferralPartner;
          setPartner(p);
          setPayoutForm({
            upiId: p.upiId || "",
            bankAccountName: p.bankAccountName || "",
            bankAccountNumber: p.bankAccountNumber || "",
            bankIfsc: p.bankIfsc || "",
            phone: p.phone || "",
          });
        }
      }
      if (refRes.ok) {
        const d = await refRes.json();
        if (Array.isArray(d.referrals)) setReferrals(d.referrals);
        if (Array.isArray(d.payouts)) setPayouts(d.payouts);
      }
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) void loadWorkspace();
  }, [authLoading, loadWorkspace]);

  const origin = typeof window !== "undefined" ? window.location.origin : BUSINESS.siteUrl;

  async function copyUrl(url: string, label: string) {
    try {
      await navigator.clipboard.writeText(url);
      setCopiedPath(label);
      toast({ title: `Copied ${label} link!`, description: url, kind: "success" });
      setTimeout(() => setCopiedPath(null), 1800);
    } catch {
      toast({ title: "Copy failed — select manually", kind: "error" });
    }
  }

  async function savePayoutDetails(e: React.FormEvent) {
    e.preventDefault();
    setSavingPayoutDetails(true);
    try {
      const res = await fetch("/api/referrals/partners", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payoutForm),
      });
      if (res.ok) {
        toast({ title: "Payout details saved securely!", kind: "success" });
      } else {
        toast({ title: "Could not save details", kind: "error" });
      }
    } finally {
      setSavingPayoutDetails(false);
    }
  }

  if (authLoading || loadingData) {
    return (
      <PortalShell role="partner" title="Partner Dashboard" subtitle="Loading your live data...">
        <div className="flex items-center justify-center py-20 text-slate-500 text-sm gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-emerald-600" /> Loading partner data...
        </div>
      </PortalShell>
    );
  }

  if (!user || !profile) {
    return (
      <PortalShell role="partner" title="Partner Dashboard" subtitle="Sign in required">
        <Card><CardContent className="p-8 text-center text-sm text-slate-600">Please sign in at <a href="/portal" className="text-indigo-600 underline">/portal</a>.</CardContent></Card>
      </PortalShell>
    );
  }

  if (profile.role !== "admin" && profile.onboardingStatus !== "active_confirmed") {
    return (
      <PortalShell role="partner" title={`Welcome, ${profile.displayName}`} subtitle="Complete your Partner KYC to receive your verified REF code">
        <OnboardingGate
          user={profile}
          settings={settings}
          billingPlans={billingPlans}
          paymentProofs={paymentProofs}
          onRefresh={() => void loadWorkspace()}
        />
      </PortalShell>
    );
  }

  const shareLinks = partner
    ? [
        { label: "Master Gateway", url: `${origin}/?ref=${partner.referralCode}` },
        { label: "Dubey IT Institute", url: `${origin}/institute?ref=${partner.referralCode}` },
        { label: "Hardware Store", url: `${origin}/store?ref=${partner.referralCode}` },
        { label: "IT Solutions", url: `${origin}/services?ref=${partner.referralCode}` },
      ]
    : [];

  return (
    <PortalShell
      role="partner"
      title={`Partner Dashboard · ${profile.displayName}`}
      subtitle={
        partner
          ? `Unique Code: ${partner.referralCode} · 30-day attribution · Payouts unlock strictly on 100% verified full payment`
          : "Partner account active — waiting for Admin referral code activation"
      }
    >
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card><CardContent className="p-4"><p className="text-[11px] text-slate-500 flex items-center gap-1"><MousePointerClick className="h-3.5 w-3.5 text-indigo-500" /> Link Clicks</p><p className="text-2xl font-bold mt-1">{partner?.totalClicks ?? 0}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-[11px] text-slate-500 flex items-center gap-1"><Users className="h-3.5 w-3.5 text-cyan-600" /> Total Leads</p><p className="text-2xl font-bold mt-1">{partner?.totalLeads ?? 0}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-[11px] text-slate-500 flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-amber-500" /> Pending (Partial)</p><p className="text-2xl font-bold text-amber-600 mt-1">{formatINR(partner?.pendingEarnings ?? 0)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-[11px] text-slate-500 flex items-center gap-1"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Approved / Eligible</p><p className="text-2xl font-bold text-emerald-700 mt-1">{formatINR(partner?.eligibleEarnings ?? 0)}</p></CardContent></Card>
        <Card><CardContent className="p-4"><p className="text-[11px] text-slate-500 flex items-center gap-1"><Wallet className="h-3.5 w-3.5 text-blue-600" /> Total Paid Out</p><p className="text-2xl font-bold text-blue-700 mt-1">{formatINR(partner?.paidEarnings ?? 0)}</p></CardContent></Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Your Shareable Referral Links</CardTitle>
            <CardDescription>Only genuine verified tracking links appear here.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {shareLinks.length === 0 ? (
              <p className="text-xs text-slate-500">Referral code not generated yet. Contact Admin if recently activated.</p>
            ) : (
              shareLinks.map((link) => (
                <div key={link.label} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
                  <div className="min-w-0 flex-1">
                    <p className="font-bold text-slate-900">{link.label}</p>
                    <p className="font-mono text-[11px] text-slate-600 truncate">{link.url}</p>
                  </div>
                  <Button size="sm" variant="outline" onClick={() => copyUrl(link.url, link.label)}>
                    {copiedPath === link.label ? <><Check className="h-3.5 w-3.5 text-emerald-600" /> Copied</> : <><Copy className="h-3.5 w-3.5" /> Copy</>}
                  </Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2"><ShieldCheck className="h-5 w-5 text-emerald-600" /><CardTitle>Payout Details</CardTitle></div>
          </CardHeader>
          <CardContent>
            <form onSubmit={savePayoutDetails} className="space-y-3">
              <div className="space-y-1"><Label>UPI ID</Label><Input value={payoutForm.upiId} onChange={(e) => setPayoutForm({ ...payoutForm, upiId: e.target.value })} /></div>
              <div className="space-y-1"><Label>Account Holder</Label><Input value={payoutForm.bankAccountName} onChange={(e) => setPayoutForm({ ...payoutForm, bankAccountName: e.target.value })} /></div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1"><Label>Account #</Label><Input value={payoutForm.bankAccountNumber} onChange={(e) => setPayoutForm({ ...payoutForm, bankAccountNumber: e.target.value })} /></div>
                <div className="space-y-1"><Label>IFSC</Label><Input value={payoutForm.bankIfsc} onChange={(e) => setPayoutForm({ ...payoutForm, bankIfsc: e.target.value })} /></div>
              </div>
              <Button type="submit" variant="emerald" disabled={savingPayoutDetails} className="w-full"><Save className="h-4 w-4" /> Save Details</Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Referral Conversions ({referrals.length})</CardTitle></CardHeader>
        <CardContent>
          {referrals.length === 0 ? (
            <p className="text-xs text-slate-500">No conversions yet. Share your link to begin tracking.</p>
          ) : (
            <div className="space-y-2">
              {referrals.map((r) => (
                <div key={r.id} className="flex flex-wrap justify-between items-center rounded-xl border border-slate-200 p-3 text-xs">
                  <div>
                    <p className="font-bold text-slate-900">{r.referredName}</p>
                    <p className="text-slate-500">{r.itemTitle} · {formatDateIN(r.createdAt)}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold">{formatINR(r.commissionAmount)}</span>
                    <Badge variant={r.status === "paid" ? "blue" : r.status === "eligible" ? "emerald" : "amber"}>{r.status.toUpperCase()}</Badge>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader><CardTitle>Payout History ({payouts.length})</CardTitle></CardHeader>
        <CardContent>
          {payouts.length === 0 ? (
            <p className="text-xs text-slate-500">No payouts released yet.</p>
          ) : (
            payouts.map((p) => (
              <div key={p.id} className="flex justify-between rounded-xl border border-slate-200 p-3 text-xs">
                <span className="font-mono font-bold text-emerald-700">{p.transactionRef}</span>
                <span className="font-bold">{formatINR(p.amount)}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <MyDocumentsVault documents={documents} />
    </PortalShell>
  );
}
