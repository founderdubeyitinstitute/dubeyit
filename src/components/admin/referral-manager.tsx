"use client";

import React, { useEffect, useState } from "react";
import {
  Handshake,
  Save,
  CheckCircle2,
  XCircle,
  Wallet,
  Plus,
  Trash2,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import {
  DEFAULT_REFERRAL_SETTINGS,
  DEMO_REFERRAL_PARTNERS,
  DEMO_REFERRALS,
} from "@/data/referrals";
import { formatDateIN, formatINR } from "@/lib/utils";
import type {
  CommissionType,
  ReferralPartner,
  ReferralRecord,
  ReferralSettings,
} from "@/types";

export function ReferralManager() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<ReferralSettings>(DEFAULT_REFERRAL_SETTINGS);
  const [partners, setPartners] = useState<ReferralPartner[]>(DEMO_REFERRAL_PARTNERS);
  const [referrals, setReferrals] = useState<ReferralRecord[]>(DEMO_REFERRALS);
  const [payoutRefs, setPayoutRefs] = useState<Record<string, string>>({});
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    fetch("/api/referrals/settings")
      .then((r) => r.json())
      .then((d) => d.settings && setSettings(d.settings))
      .catch(() => {});

    fetch("/api/referrals/partners", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => Array.isArray(d.partners) && setPartners(d.partners))
      .catch(() => {});

    fetch("/api/referrals", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => Array.isArray(d.referrals) && setReferrals(d.referrals))
      .catch(() => {});
  }, []);

  async function saveSettings() {
    setSavingSettings(true);
    try {
      const res = await fetch("/api/referrals/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(settings),
      });
      const data = await res.json();
      toast({
        title: res.ok ? "Commission Rules Saved!" : "Failed to save",
        description: data.message || data.error,
        kind: res.ok ? "success" : "error",
      });
    } finally {
      setSavingSettings(false);
    }
  }

  async function handleAction(referral: ReferralRecord, action: "approve" | "reject" | "mark_paid") {
    const txn = payoutRefs[referral.id]?.trim();
    if (action === "mark_paid" && !txn) {
      toast({ title: "Enter UPI / Bank transaction reference first", kind: "error" });
      return;
    }

    const res = await fetch("/api/referrals", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        referralId: referral.id,
        action,
        transactionRef: txn,
        method: "upi",
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      toast({ title: "Action blocked", description: data.error, kind: "error" });
      return;
    }

    setReferrals((prev) =>
      prev.map((r) =>
        r.id === referral.id
          ? {
              ...r,
              status:
                action === "approve" ? "eligible" : action === "reject" ? "rejected" : "paid",
              payoutRef: txn || r.payoutRef,
            }
          : r
      )
    );
    toast({
      title: `Referral updated: ${action.replace("_", " ").toUpperCase()}`,
      kind: "success",
    });
  }

  return (
    <div className="space-y-6">
      {/* Commission Rules Editor */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Handshake className="h-5 w-5 text-emerald-600" />
                <CardTitle>Global &amp; Per-Item Commission Rules</CardTitle>
              </div>
              <CardDescription className="mt-1">
                Configure default or per-course/item commission as Percentage (%) or Flat ₹. Strict
                rule: payouts unlock ONLY when 100% full payment is verified.
              </CardDescription>
            </div>
            <Button variant="emerald" onClick={saveSettings} disabled={savingSettings}>
              <Save className="h-4 w-4" /> Save Rules
            </Button>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 md:grid-cols-3">
            <div className="space-y-1">
              <Label>Default Commission Type</Label>
              <select
                value={settings.defaultCommissionType}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultCommissionType: e.target.value as CommissionType,
                  })
                }
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="percent">Percentage (%)</option>
                <option value="flat">Fixed Amount (₹)</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Default Value</Label>
              <Input
                type="number"
                value={settings.defaultCommissionValue}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    defaultCommissionValue: Number(e.target.value),
                  })
                }
              />
            </div>
            <div className="space-y-1">
              <Label>Tracking Cookie (Days)</Label>
              <Input
                type="number"
                value={settings.cookieDays}
                onChange={(e) => setSettings({ ...settings, cookieDays: Number(e.target.value) })}
              />
            </div>
          </div>

          <div className="space-y-2.5 border-t border-slate-100 pt-4">
            <div className="flex items-center justify-between">
              <Label className="font-bold text-slate-900">Per-Item Commission Overrides</Label>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  setSettings({
                    ...settings,
                    itemRules: [
                      ...settings.itemRules,
                      { itemId: "custom-item", itemLabel: "New Rule", type: "flat", value: 1500 },
                    ],
                  })
                }
              >
                <Plus className="h-3.5 w-3.5" /> Add Override
              </Button>
            </div>
            {settings.itemRules.map((rule, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-12 items-center">
                <Input
                  className="sm:col-span-3 font-mono text-xs"
                  value={rule.itemId}
                  onChange={(e) => {
                    const next = [...settings.itemRules];
                    next[idx] = { ...rule, itemId: e.target.value };
                    setSettings({ ...settings, itemRules: next });
                  }}
                />
                <Input
                  className="sm:col-span-4 text-xs"
                  value={rule.itemLabel}
                  onChange={(e) => {
                    const next = [...settings.itemRules];
                    next[idx] = { ...rule, itemLabel: e.target.value };
                    setSettings({ ...settings, itemRules: next });
                  }}
                />
                <select
                  className="sm:col-span-2 h-10 rounded-lg border border-slate-300 bg-white px-2 text-xs"
                  value={rule.type}
                  onChange={(e) => {
                    const next = [...settings.itemRules];
                    next[idx] = { ...rule, type: e.target.value as CommissionType };
                    setSettings({ ...settings, itemRules: next });
                  }}
                >
                  <option value="flat">Flat ₹</option>
                  <option value="percent">Percent %</option>
                </select>
                <Input
                  type="number"
                  className="sm:col-span-2 text-xs"
                  value={rule.value}
                  onChange={(e) => {
                    const next = [...settings.itemRules];
                    next[idx] = { ...rule, value: Number(e.target.value) };
                    setSettings({ ...settings, itemRules: next });
                  }}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="sm:col-span-1"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      itemRules: settings.itemRules.filter((_, i) => i !== idx),
                    })
                  }
                >
                  <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                </Button>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Registered Partners */}
      <Card>
        <CardHeader>
          <CardTitle>Registered Referral Partners ({partners.length})</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500 uppercase">
              <tr>
                <th className="py-2.5 pr-4">Partner</th>
                <th className="py-2.5 pr-4">Code</th>
                <th className="py-2.5 pr-4">UPI / Payout</th>
                <th className="py-2.5 pr-4">Clicks / Leads</th>
                <th className="py-2.5 pr-4">Pending</th>
                <th className="py-2.5 pr-4">Eligible</th>
                <th className="py-2.5 text-right">Paid</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {partners.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 pr-4">
                    <p className="font-bold text-slate-900">{p.name}</p>
                    <p className="text-[11px] text-slate-500">{p.email}</p>
                  </td>
                  <td className="py-3 pr-4 font-mono font-semibold text-indigo-700">
                    {p.referralCode}
                  </td>
                  <td className="py-3 pr-4 font-mono text-slate-600">{p.upiId || "Not set"}</td>
                  <td className="py-3 pr-4">
                    {p.totalClicks} / {p.totalLeads}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-amber-600">
                    {formatINR(p.pendingEarnings)}
                  </td>
                  <td className="py-3 pr-4 font-semibold text-emerald-700">
                    {formatINR(p.eligibleEarnings)}
                  </td>
                  <td className="py-3 text-right font-bold text-blue-700">
                    {formatINR(p.paidEarnings)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </CardContent>
      </Card>

      {/* Referral Approvals & Payout Release */}
      <Card>
        <CardHeader>
          <CardTitle>Referral Conversions &amp; Payout Approval Queue</CardTitle>
          <CardDescription>
            Approve or reject referrals and enter UPI/Bank transaction references when marking Paid.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {referrals.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
            >
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-bold text-slate-900 text-sm">{r.referredName}</span>
                  <Badge variant="slate">{r.partnerCode}</Badge>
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
                    {r.status.toUpperCase()} ({r.paymentPct}% Paid)
                  </Badge>
                </div>
                <p className="text-slate-600">
                  {r.itemTitle} · Partner: {r.partnerName} · Commission:{" "}
                  <strong className="text-emerald-700">{formatINR(r.commissionAmount)}</strong> ·{" "}
                  {formatDateIN(r.createdAt)}
                </p>
                {r.payoutRef ? (
                  <p className="font-mono text-[11px] text-blue-700">Payout Ref: {r.payoutRef}</p>
                ) : null}
              </div>

              {r.status !== "paid" ? (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    placeholder="UPI / Bank Txn Ref"
                    className="h-8 w-40 text-xs font-mono"
                    value={payoutRefs[r.id] || ""}
                    onChange={(e) => setPayoutRefs({ ...payoutRefs, [r.id]: e.target.value })}
                  />
                  {r.paymentPct >= 100 && r.status === "pending" ? (
                    <Button size="sm" variant="outline" onClick={() => handleAction(r, "approve")}>
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> Approve
                    </Button>
                  ) : null}
                  {r.paymentPct >= 100 ? (
                    <Button size="sm" variant="emerald" onClick={() => handleAction(r, "mark_paid")}>
                      <Wallet className="h-3.5 w-3.5" /> Mark Paid
                    </Button>
                  ) : null}
                  <Button size="sm" variant="outline" onClick={() => handleAction(r, "reject")}>
                    <XCircle className="h-3.5 w-3.5 text-rose-500" /> Reject
                  </Button>
                </div>
              ) : null}
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
