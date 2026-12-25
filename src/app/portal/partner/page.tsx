"use client";

import React, { useEffect, useState } from "react";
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
} from "lucide-react";
import { PortalShell } from "@/components/portal/portal-shell";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/ui/toast";
import {
  DEMO_REFERRAL_PARTNERS,
  DEMO_REFERRAL_PAYOUTS,
  DEMO_REFERRALS,
} from "@/data/referrals";
import { BUSINESS } from "@/config/business";
import { formatDateIN, formatINR } from "@/lib/utils";
import type { ReferralPartner, ReferralPayout, ReferralRecord } from "@/types";

export default function PartnerDashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();

  const [partner, setPartner] = useState<ReferralPartner>(DEMO_REFERRAL_PARTNERS[0]);
  const [referrals, setReferrals] = useState<ReferralRecord[]>(DEMO_REFERRALS);
  const [payouts, setPayouts] = useState<ReferralPayout[]>(DEMO_REFERRAL_PAYOUTS);
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [savingPayoutDetails, setSavingPayoutDetails] = useState(false);

  const [payoutForm, setPayoutForm] = useState({
    upiId: DEMO_REFERRAL_PARTNERS[0].upiId || "",
    bankAccountName: DEMO_REFERRAL_PARTNERS[0].bankAccountName || "",
    bankAccountNumber: "",
    bankIfsc: "",
    phone: DEMO_REFERRAL_PARTNERS[0].phone || "",
  });

  useEffect(() => {
    fetch("/api/referrals/partners", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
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
      })
      .catch(() => {});

    fetch("/api/referrals", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.referrals)) setReferrals(d.referrals);
        if (Array.isArray(d.payouts)) setPayouts(d.payouts);
      })
      .catch(() => {});
  }, [user?.uid]);

  const origin =
    typeof window !== "undefined" ? window.location.origin : BUSINESS.siteUrl;

  const shareLinks = [
    { label: "Master Gateway", url: `${origin}/?ref=${partner.referralCode}` },
    { label: "Dubey IT Institute", url: `${origin}/institute?ref=${partner.referralCode}` },
    { label: "Hardware Store", url: `${origin}/store?ref=${partner.referralCode}` },
    { label: "IT Solutions", url: `${origin}/services?ref=${partner.referralCode}` },
  ];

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

  return (
    <PortalShell
      role="partner"
      title={`Partner Dashboard · ${user?.displayName || partner.name}`}
      subtitle={`Unique Code: ${partner.referralCode} · 30-day attribution · Payouts unlock strictly on 100% verified full payment`}
    >
      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <MousePointerClick className="h-3.5 w-3.5 text-indigo-500" /> Link Clicks
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{partner.totalClicks}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <Users className="h-3.5 w-3.5 text-cyan-600" /> Total Leads
            </p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{partner.totalLeads}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <Clock className="h-3.5 w-3.5 text-amber-500" /> Pending (Partial)
            </p>
            <p className="text-2xl font-bold text-amber-600 mt-1">
              {formatINR(partner.pendingEarnings)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Approved / Eligible
            </p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">
              {formatINR(partner.eligibleEarnings)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-4">
            <p className="text-[11px] text-slate-500 flex items-center gap-1">
              <Wallet className="h-3.5 w-3.5 text-blue-600" /> Total Paid Out
            </p>
            <p className="text-2xl font-bold text-blue-700 mt-1">
              {formatINR(partner.paidEarnings)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Shareable Referral Links + UPI/Bank Details */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <CardTitle>Your Shareable Referral Links</CardTitle>
            <CardDescription>
              Every link includes your unique code <strong className="font-mono text-indigo-700">{partner.referralCode}</strong> with a 30-day attribution cookie.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {shareLinks.map((link) => (
              <div
                key={link.label}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-bold text-slate-900">{link.label}</p>
                  <p className="font-mono text-[11px] text-slate-600 truncate">{link.url}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => copyUrl(link.url, link.label)}
                >
                  {copiedPath === link.label ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" /> Copy Link
                    </>
                  )}
                </Button>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <CardTitle>Payout Details (UPI / Bank)</CardTitle>
            </div>
            <CardDescription>Where Admin sends your approved commissions.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={savePayoutDetails} className="space-y-3">
              <div className="space-y-1">
                <Label>UPI ID (Preferred)</Label>
                <Input
                  placeholder="yourname@okaxis"
                  value={payoutForm.upiId}
                  onChange={(e) => setPayoutForm({ ...payoutForm, upiId: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Account Holder Name</Label>
                <Input
                  value={payoutForm.bankAccountName}
                  onChange={(e) => setPayoutForm({ ...payoutForm, bankAccountName: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1">
                  <Label>Account Number</Label>
                  <Input
                    value={payoutForm.bankAccountNumber}
                    onChange={(e) =>
                      setPayoutForm({ ...payoutForm, bankAccountNumber: e.target.value })
                    }
                  />
                </div>
                <div className="space-y-1">
                  <Label>IFSC Code</Label>
                  <Input
                    value={payoutForm.bankIfsc}
                    onChange={(e) => setPayoutForm({ ...payoutForm, bankIfsc: e.target.value })}
                  />
                </div>
              </div>
              <Button type="submit" variant="emerald" disabled={savingPayoutDetails} className="w-full">
                <Save className="h-4 w-4" />
                {savingPayoutDetails ? "Saving..." : "Save Payout Details"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Referrals Table */}
      <Card>
        <CardHeader>
          <CardTitle>Referral Conversions &amp; Status ({referrals.length})</CardTitle>
          <CardDescription>
            Commissions stay <strong>Pending</strong> until 100% full payment is verified for that order.
          </CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-2.5 pr-4">Lead / Buyer</th>
                <th className="py-2.5 pr-4">Item</th>
                <th className="py-2.5 pr-4">Payment Progress</th>
                <th className="py-2.5 pr-4">Commission</th>
                <th className="py-2.5 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {referrals.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-4">
                    <p className="font-semibold text-slate-900">{r.referredName}</p>
                    <p className="text-[11px] text-slate-500">{formatDateIN(r.createdAt)}</p>
                  </td>
                  <td className="py-3 pr-4 text-slate-700">{r.itemTitle}</td>
                  <td className="py-3 pr-4">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 rounded-full bg-slate-200 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${r.paymentPct >= 100 ? "bg-emerald-600" : "bg-amber-500"}`}
                          style={{ width: `${r.paymentPct}%` }}
                        />
                      </div>
                      <span className="font-mono text-[11px]">{r.paymentPct}%</span>
                    </div>
                  </td>
                  <td className="py-3 pr-4 font-bold text-slate-900">
                    {formatINR(r.commissionAmount)}
                  </td>
                  <td className="py-3 text-right">
                    <Badge
                      variant={
                        r.status === "paid"
                          ? "blue"
                          : r.status === "eligible"
                            ? "emerald"
                            : r.status === "rejected"
                              ? "rose"
                              : "amber"
                      }
                    >
                      {r.status.toUpperCase()}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Payout History */}
      <Card>
        <CardHeader>
          <CardTitle>Payout History ({payouts.length})</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {payouts.length === 0 ? (
            <p className="text-xs text-slate-500">No payouts released yet.</p>
          ) : (
            payouts.map((p) => (
              <div
                key={p.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs"
              >
                <div>
                  <p className="font-mono font-bold text-emerald-700">{p.transactionRef}</p>
                  <p className="text-slate-600 mt-0.5">
                    {p.method.toUpperCase()} · {formatDateIN(p.paidAt)}
                  </p>
                </div>
                <span className="text-base font-bold text-slate-900">{formatINR(p.amount)}</span>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </PortalShell>
  );
}
