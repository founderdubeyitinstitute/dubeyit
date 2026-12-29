"use client";

import React, { useEffect, useState } from "react";
import {
  CheckCircle2,
  XCircle,
  ExternalLink,
  RefreshCw,
  Plus,
  Trash2,
  Bell,
  Save,
  IndianRupee,
  AlertTriangle,
  MessageCircle,
  ShieldCheck,
  Loader2,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { calculateInstallmentLateFee, DEFAULT_ONBOARDING_SETTINGS } from "@/lib/billing-math";
import { formatDateIN, formatINR } from "@/lib/utils";
import type {
  AppUser,
  BillingInstallment,
  BillingPlan,
  LateFeePolicy,
  OnboardingSettings,
  PaymentProofSubmission,
} from "@/types";

type AdminOpsSection = "queue" | "payments" | "reminders" | "settings";

export function OnboardingAdminPanel({ initialSection = "queue" }: { initialSection?: AdminOpsSection }) {
  const { toast } = useToast();
  const [section, setSection] = useState<AdminOpsSection>(initialSection);
  const [loading, setLoading] = useState(false);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [proofs, setProofs] = useState<PaymentProofSubmission[]>([]);
  const [billingPlans, setBillingPlans] = useState<BillingPlan[]>([]);
  const [settings, setSettings] = useState<OnboardingSettings>(DEFAULT_ONBOARDING_SETTINGS);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [waLinks, setWaLinks] = useState<Record<string, string>>({});

  // Custom Payment Plan Builder state for a KYC-verified user
  const [planTarget, setPlanTarget] = useState<AppUser | null>(null);
  const [planTitle, setPlanTitle] = useState("");
  const [standardAmount, setStandardAmount] = useState(0);
  const [discountType, setDiscountType] = useState<"none" | "flat" | "percent">("flat");
  const [discountValue, setDiscountValue] = useState(0);
  const [bookingCredit, setBookingCredit] = useState(0);
  const [planNotes, setPlanNotes] = useState("");
  const [latePolicy, setLatePolicy] = useState<LateFeePolicy>(DEFAULT_ONBOARDING_SETTINGS.defaultLateFeePolicy);
  const [installments, setInstallments] = useState<BillingInstallment[]>([]);

  async function loadAll() {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/onboarding", { credentials: "include" });
      if (!res.ok) return;
      const d = await res.json();
      if (Array.isArray(d.users)) setUsers(d.users);
      if (Array.isArray(d.proofs)) setProofs(d.proofs);
      if (Array.isArray(d.billingPlans)) setBillingPlans(d.billingPlans);
      if (d.settings) {
        setSettings(d.settings);
        setLatePolicy(d.settings.defaultLateFeePolicy);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadAll();
  }, []);

  function openPlanBuilder(u: AppUser) {
    setPlanTarget(u);
    const kyc = (u.kycData || {}) as Record<string, string>;
    setPlanTitle(
      kyc.selectedCourse || kyc.serviceType || `${u.role.replace("_", " ").toUpperCase()} Order`
    );
    const credit = u.bookingFeeStatus === "approved" || u.bookingFeeRequired ? u.bookingFeeRequired || 0 : 0;
    setBookingCredit(credit);
    setStandardAmount(u.role === "student" ? 45000 : u.role === "client" ? 25000 : 10000);
    setDiscountType("flat");
    setDiscountValue(0);
    setPlanNotes("");
    setLatePolicy(u.lateFeePolicy || settings.defaultLateFeePolicy);
    const d1 = new Date();
    d1.setDate(d1.getDate() + 3);
    setInstallments([
      {
        id: `inst_${Date.now()}`,
        label: "Confirming Installment / Advance",
        amount: Math.max(100, (u.role === "student" ? 45000 : 25000) - credit),
        dueDate: d1.toISOString().slice(0, 10),
        status: "pending",
      },
    ]);
  }

  const finalPayable =
    discountType === "flat"
      ? Math.max(0, standardAmount - discountValue - bookingCredit)
      : discountType === "percent"
        ? Math.max(0, Math.round(standardAmount * (1 - discountValue / 100)) - bookingCredit)
        : Math.max(0, standardAmount - bookingCredit);

  const instSum = installments.reduce((s, i) => s + Number(i.amount || 0), 0);

  async function approveRegistration(u: AppUser) {
    setBusyId(u.uid);
    try {
      const res = await fetch("/api/admin/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action: "approve_registration", uid: u.uid }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Approval failed", description: data.error, kind: "error" });
        return;
      }
      if (data.whatsappUrl) setWaLinks((prev) => ({ ...prev, [u.uid]: data.whatsappUrl }));
      toast({ title: "User approved to fill KYC!", kind: "success" });
      await loadAll();
    } finally {
      setBusyId(null);
    }
  }

  async function rejectRegistration(u: AppUser) {
    setBusyId(u.uid);
    try {
      const res = await fetch("/api/admin/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "reject_registration",
          uid: u.uid,
          rejectionReason: "Registration rejected by Admin.",
        }),
      });
      if (res.ok) {
        toast({ title: "Registration rejected", kind: "info" });
        await loadAll();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function activateStaffOrPartner(u: AppUser) {
    setBusyId(u.uid);
    try {
      const res = await fetch("/api/admin/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action: "activate_staff", uid: u.uid }),
      });
      if (res.ok) {
        toast({ title: "Verified & Activated!", description: `${u.displayName} now has full portal access.`, kind: "success" });
        await loadAll();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function submitCustomPlan(e: React.FormEvent) {
    e.preventDefault();
    if (!planTarget) return;
    if (instSum !== finalPayable) {
      toast({
        title: "Installment sum mismatch",
        description: `Installments total (${formatINR(instSum)}) must equal Final Payable (${formatINR(finalPayable)}).`,
        kind: "error",
      });
      return;
    }

    setBusyId(planTarget.uid);
    try {
      const res = await fetch("/api/admin/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "assign_payment_plan",
          plan: {
            uid: planTarget.uid,
            userName: planTarget.displayName,
            userEmail: planTarget.email,
            userPhone: planTarget.phone || "",
            userRole:
              planTarget.role === "client" || planTarget.role === "hardware_buyer"
                ? planTarget.role
                : "student",
            purposeType:
              planTarget.role === "client"
                ? "service_invoice"
                : planTarget.role === "hardware_buyer"
                  ? "store_order"
                  : "course_fee",
            itemId: `custom_${planTarget.uid.slice(0, 8)}`,
            itemTitle: planTitle,
            standardAmount,
            discountType,
            discountValue,
            finalAmount: finalPayable,
            bookingFeeCredit: bookingCredit,
            planType: installments.length === 1 ? "full" : "emi",
            lateFeePolicy: latePolicy,
            installments,
            active: true,
            notes: planNotes,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Failed to assign plan", description: data.error, kind: "error" });
        return;
      }
      if (data.whatsappUrl) setWaLinks((prev) => ({ ...prev, [planTarget.uid]: data.whatsappUrl }));
      toast({
        title: "Payment Plan Assigned & User Notified!",
        description: "Email + WhatsApp notification triggered.",
        kind: "success",
      });
      setPlanTarget(null);
      await loadAll();
    } finally {
      setBusyId(null);
    }
  }

  async function moderateProof(proof: PaymentProofSubmission, action: "approve" | "reject") {
    const rejectionReason =
      action === "reject" ? window.prompt("Enter rejection reason:", "Payment proof unclear or UTR mismatch") || "" : "";
    if (action === "reject" && !rejectionReason) return;

    setBusyId(proof.id);
    try {
      const res = await fetch("/api/payment-proofs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ id: proof.id, action, rejectionReason }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Verification failed", description: data.error, kind: "error" });
        return;
      }
      if (data.whatsappUrl) setWaLinks((prev) => ({ ...prev, [proof.id]: data.whatsappUrl }));
      toast({
        title: action === "approve" ? `Approved! Receipt ${data.receiptNumber}` : "Payment proof rejected",
        description: data.message,
        kind: action === "approve" ? "success" : "info",
      });
      await loadAll();
    } finally {
      setBusyId(null);
    }
  }

  async function waiveOrEditLateFee(planId: string, instId: string, waive: boolean) {
    const customAmount = waive
      ? 0
      : Number(window.prompt("Enter exact Late Fee amount in INR (0 to waive):", "0"));
    if (Number.isNaN(customAmount)) return;

    setBusyId(`${planId}_${instId}`);
    try {
      const res = await fetch("/api/admin/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "update_installment",
          billingPlanId: planId,
          installmentId: instId,
          lateFeeAmount: Math.max(0, customAmount),
          lateFeeWaived: waive,
          lateFeeNotes: waive ? "Waived by Admin" : `Manual override: ₹${customAmount}`,
        }),
      });
      if (res.ok) {
        toast({ title: waive ? "Late fee waived!" : "Late fee updated!", kind: "success" });
        await loadAll();
      }
    } finally {
      setBusyId(null);
    }
  }

  async function triggerManualReminder(planId: string, instId: string) {
    setBusyId(`rem_${planId}_${instId}`);
    try {
      const res = await fetch("/api/admin/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          action: "send_manual_reminder",
          billingPlanId: planId,
          installmentId: instId,
        }),
      });
      const data = await res.json();
      if (res.ok) {
        if (data.whatsappUrl) setWaLinks((prev) => ({ ...prev, [`rem_${instId}`]: data.whatsappUrl }));
        toast({ title: "Reminder email & WhatsApp queued!", kind: "success" });
      }
    } finally {
      setBusyId(null);
    }
  }

  async function runCronNow() {
    setBusyId("cron");
    try {
      const res = await fetch("/api/cron/payment-reminders", {
        method: "POST",
        credentials: "include",
      });
      const d = await res.json();
      toast({
        title: "Reminder Engine Executed",
        description: `Checked ${d.checked || 0} unpaid installments · Sent ${d.sent || 0} new reminders.`,
        kind: "success",
      });
      await loadAll();
    } finally {
      setBusyId(null);
    }
  }

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setBusyId("settings");
    try {
      const res = await fetch("/api/onboarding/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(settings),
      });
      const d = await res.json();
      if (res.ok) {
        toast({ title: "Onboarding Settings Saved!", description: d.message, kind: "success" });
      } else {
        toast({ title: "Save failed", description: d.error, kind: "error" });
      }
    } finally {
      setBusyId(null);
    }
  }

  const pendingRegistrations = users.filter((u) => u.onboardingStatus === "registered_pending_approval");
  const pendingKycUsers = users.filter((u) => u.onboardingStatus === "kyc_submitted");
  const awaitingKycUsers = users.filter((u) => u.onboardingStatus === "approved_fill_kyc");
  const docWaiverRequests = users.filter((u) => u.kycDocsWaiverStatus === "pending");
  const pendingProofs = proofs.filter((p) => p.status === "pending");

  async function handleDocWaiver(u: AppUser, action: "approve_doc_waiver" | "reject_doc_waiver") {
    setBusyId(`waiver_${u.uid}`);
    try {
      const res = await fetch("/api/admin/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action, uid: u.uid }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({ title: "Waiver action failed", description: d.error, kind: "error" });
        return;
      }
      if (d.whatsappUrl) setWaLinks((prev) => ({ ...prev, [`waiver_${u.uid}`]: d.whatsappUrl }));
      toast({
        title: action === "approve_doc_waiver" ? "Documents made optional for user!" : "Waiver request rejected",
        kind: "success",
      });
      await loadAll();
    } finally {
      setBusyId(null);
    }
  }

  async function toggleDocsOptional(u: AppUser, optional: boolean) {
    setBusyId(`toggle_${u.uid}`);
    try {
      const res = await fetch("/api/admin/onboarding", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ action: "toggle_docs_optional", uid: u.uid, docsOptional: optional }),
      });
      if (res.ok) {
        toast({
          title: optional ? "Documents set to Optional" : "Documents set to Compulsory",
          description: u.displayName,
          kind: "success",
        });
        await loadAll();
      }
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "queue" as const, label: `Onboarding Queue (${pendingRegistrations.length + pendingKycUsers.length + docWaiverRequests.length})` },
            { id: "payments" as const, label: `Payment Verification (${pendingProofs.length})` },
            { id: "reminders" as const, label: "Late Fees & Reminders" },
            { id: "settings" as const, label: "Booking Fees & Bank Settings" },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSection(t.id)}
              className={`rounded-xl px-3.5 py-2 text-xs font-semibold transition-all ${
                section === t.id ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
        <Button size="sm" variant="outline" onClick={() => void loadAll()} disabled={loading}>
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} /> Refresh
        </Button>
      </div>

      {/* SECTION 1: ONBOARDING & KYC QUEUE */}
      {section === "queue" ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Pending Registration Approvals ({pendingRegistrations.length})</CardTitle>
              <CardDescription>Approve new signups so they can fill their detailed KYC &amp; booking fee form.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {pendingRegistrations.length === 0 ? (
                <p className="text-xs text-slate-500">No pending registrations right now.</p>
              ) : (
                pendingRegistrations.map((u) => (
                  <div key={u.uid} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/40 p-4 text-xs">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{u.displayName}</p>
                      <p className="text-slate-600">{u.email} {u.phone ? `· ${u.phone}` : ""}</p>
                      <Badge variant="amber" className="mt-1">{u.role.replace("_", " ").toUpperCase()}</Badge>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="emerald" disabled={busyId === u.uid} onClick={() => void approveRegistration(u)}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Approve to Fill KYC
                      </Button>
                      <Button size="sm" variant="outline" disabled={busyId === u.uid} onClick={() => void rejectRegistration(u)}>
                        <XCircle className="h-3.5 w-3.5 text-rose-600" /> Reject
                      </Button>
                      {waLinks[u.uid] ? (
                        <a href={waLinks[u.uid]} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-white font-semibold">
                          <MessageCircle className="h-3.5 w-3.5" /> Send WA
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Document Waiver Requests ({docWaiverRequests.length})</CardTitle>
              <CardDescription>Users requesting compulsory KYC document status be removed so they can submit smoothly and share docs later.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {docWaiverRequests.length === 0 ? (
                <p className="text-xs text-slate-500">No pending document waiver requests.</p>
              ) : (
                docWaiverRequests.map((u) => (
                  <div key={u.uid} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 text-xs">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{u.displayName}</p>
                      <p className="text-slate-600">{u.email} · {u.role.replace("_", " ").toUpperCase()}</p>
                      <p className="text-indigo-900 mt-1"><strong>Reason:</strong> {u.kycDocsWaiverReason}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button size="sm" variant="emerald" disabled={busyId === `waiver_${u.uid}`} onClick={() => void handleDocWaiver(u, "approve_doc_waiver")}>
                        <CheckCircle2 className="h-3.5 w-3.5" /> Make Docs Optional
                      </Button>
                      <Button size="sm" variant="outline" disabled={busyId === `waiver_${u.uid}`} onClick={() => void handleDocWaiver(u, "reject_doc_waiver")}>
                        <XCircle className="h-3.5 w-3.5 text-rose-600" /> Reject
                      </Button>
                      {waLinks[`waiver_${u.uid}`] ? (
                        <a href={waLinks[`waiver_${u.uid}`]} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-white font-semibold">
                          <MessageCircle className="h-3.5 w-3.5" /> Send WA
                        </a>
                      ) : null}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Approved Users Filling KYC ({awaitingKycUsers.length})</CardTitle>
              <CardDescription>Proactively make KYC document uploads optional or compulsory for any user.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-2.5">
              {awaitingKycUsers.length === 0 ? (
                <p className="text-xs text-slate-500">No users currently filling KYC.</p>
              ) : (
                awaitingKycUsers.map((u) => (
                  <div key={u.uid} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-900">{u.displayName} <span className="font-normal text-slate-500">({u.email})</span></p>
                      <Badge variant={u.kycDocsOptional ? "emerald" : "slate"} className="mt-1">
                        Docs: {u.kycDocsOptional ? "Optional" : "Compulsory"}
                      </Badge>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      disabled={busyId === `toggle_${u.uid}`}
                      onClick={() => void toggleDocsOptional(u, !u.kycDocsOptional)}
                    >
                      {u.kycDocsOptional ? "Set Compulsory" : "Make Optional"}
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>KYC Submitted — Verify &amp; Assign Payment Structure ({pendingKycUsers.length})</CardTitle>
              <CardDescription>Inspect uploaded Firebase Storage documents and assign negotiated payment terms.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {pendingKycUsers.length === 0 ? (
                <p className="text-xs text-slate-500">No KYC forms waiting for review.</p>
              ) : (
                pendingKycUsers.map((u) => {
                  const kycDocs = ((u.kycData as Record<string, unknown> | undefined)?.documents || {}) as Record<string, string>;
                  return (
                    <div key={u.uid} className="rounded-xl border border-indigo-200 bg-indigo-50/30 p-4 space-y-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-slate-900">{u.displayName}</p>
                          <p className="text-slate-600">{u.email} · {u.phone} · <strong className="uppercase">{u.role.replace("_", " ")}</strong></p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {u.role === "employee" || u.role === "partner" ? (
                            <Button size="sm" variant="emerald" disabled={busyId === u.uid} onClick={() => void activateStaffOrPartner(u)}>
                              <ShieldCheck className="h-3.5 w-3.5" /> Verify KYC &amp; Activate
                            </Button>
                          ) : (
                            <Button size="sm" onClick={() => openPlanBuilder(u)}>
                              <IndianRupee className="h-3.5 w-3.5" /> Verify KYC &amp; Build Payment Plan
                            </Button>
                          )}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(kycDocs).filter(([, url]) => Boolean(url)).map(([key, url]) => (
                          <a
                            key={key}
                            href={url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1 font-medium text-indigo-700 hover:bg-slate-50"
                          >
                            {key.replace(/Url$/i, "").replace(/([A-Z])/g, " $1")} <ExternalLink className="h-3 w-3" />
                          </a>
                        ))}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>

          {/* Custom Negotiated Payment Plan Builder Modal/Card */}
          {planTarget ? (
            <Card className="border-emerald-300 shadow-lg">
              <CardHeader>
                <CardTitle>Custom Payment Plan Builder — {planTarget.displayName}</CardTitle>
                <CardDescription>
                  Negotiated total, scholarship/discount, booking fee credit, installments &amp; late fee rules.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={submitCustomPlan} className="space-y-4">
                  <div className="grid gap-3 md:grid-cols-4">
                    <div className="md:col-span-2 space-y-1">
                      <Label>Program / Project / Order Title</Label>
                      <Input required value={planTitle} onChange={(e) => setPlanTitle(e.target.value)} />
                    </div>
                    <div className="space-y-1">
                      <Label>Total Agreed Amount (₹)</Label>
                      <Input type="number" required value={standardAmount} onChange={(e) => setStandardAmount(Number(e.target.value))} />
                    </div>
                    <div className="space-y-1">
                      <Label>Booking Fee Credit (₹)</Label>
                      <Input type="number" value={bookingCredit} onChange={(e) => setBookingCredit(Number(e.target.value))} />
                    </div>
                    <div className="space-y-1">
                      <Label>Discount Type</Label>
                      <select className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm" value={discountType} onChange={(e) => setDiscountType(e.target.value as "none" | "flat" | "percent")}>
                        <option value="none">None</option>
                        <option value="flat">Flat ₹</option>
                        <option value="percent">Percent %</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <Label>Discount Value</Label>
                      <Input type="number" value={discountValue} onChange={(e) => setDiscountValue(Number(e.target.value))} />
                    </div>
                    <div className="space-y-1 md:col-span-2">
                      <Label>Final Payable (Installments must match)</Label>
                      <div className="h-10 rounded-lg bg-emerald-50 border border-emerald-200 px-3 flex items-center justify-between font-bold text-emerald-800">
                        <span>{formatINR(finalPayable)}</span>
                        <span className="text-xs font-normal">Sum: {formatINR(instSum)}</span>
                      </div>
                    </div>
                  </div>

                  {/* Installments */}
                  <div className="space-y-2 border-t border-slate-100 pt-3">
                    <div className="flex items-center justify-between">
                      <Label className="text-sm font-bold">Installments / Milestones</Label>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setInstallments((prev) => [
                            ...prev,
                            {
                              id: `inst_${Date.now()}`,
                              label: `Installment ${prev.length + 1}`,
                              amount: Math.max(0, finalPayable - instSum),
                              dueDate: new Date().toISOString().slice(0, 10),
                              status: "pending",
                            },
                          ])
                        }
                      >
                        <Plus className="h-3.5 w-3.5" /> Add Installment
                      </Button>
                    </div>
                    {installments.map((inst, idx) => (
                      <div key={inst.id} className="grid gap-2 md:grid-cols-12 items-center">
                        <Input className="md:col-span-5 text-xs" value={inst.label} onChange={(e) => {
                          const next = [...installments];
                          next[idx] = { ...inst, label: e.target.value };
                          setInstallments(next);
                        }} />
                        <Input type="number" className="md:col-span-2 text-xs" value={inst.amount} onChange={(e) => {
                          const next = [...installments];
                          next[idx] = { ...inst, amount: Number(e.target.value) };
                          setInstallments(next);
                        }} />
                        <Input type="date" className="md:col-span-3 text-xs" value={inst.dueDate} onChange={(e) => {
                          const next = [...installments];
                          next[idx] = { ...inst, dueDate: e.target.value };
                          setInstallments(next);
                        }} />
                        <Button type="button" variant="ghost" size="sm" className="md:col-span-2" disabled={installments.length <= 1} onClick={() => setInstallments((prev) => prev.filter((_, i) => i !== idx))}>
                          <Trash2 className="h-4 w-4 text-rose-500" />
                        </Button>
                      </div>
                    ))}
                  </div>

                  {/* Late Fee Policy */}
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 grid gap-3 md:grid-cols-4 text-xs">
                    <label className="flex items-center gap-2 font-semibold">
                      <input type="checkbox" checked={latePolicy.enabled} onChange={(e) => setLatePolicy({ ...latePolicy, enabled: e.target.checked })} />
                      Late Fee Enabled
                    </label>
                    <select className="h-8 rounded border border-slate-300 bg-white px-2" value={latePolicy.type} onChange={(e) => setLatePolicy({ ...latePolicy, type: e.target.value as LateFeePolicy["type"] })}>
                      <option value="flat_per_day">Flat ₹ / day</option>
                      <option value="percent_per_day">% / day</option>
                      <option value="flat_once">Flat once</option>
                    </select>
                    <Input type="number" placeholder="Fee value" value={latePolicy.value} onChange={(e) => setLatePolicy({ ...latePolicy, value: Number(e.target.value) })} className="h-8 text-xs" />
                    <Input type="number" placeholder="Grace hrs" value={latePolicy.graceHours} onChange={(e) => setLatePolicy({ ...latePolicy, graceHours: Number(e.target.value) })} className="h-8 text-xs" />
                  </div>

                  <div className="flex gap-2">
                    <Button type="submit" variant="emerald" disabled={busyId === planTarget.uid}>
                      {busyId === planTarget.uid ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                      Assign Plan &amp; Notify User
                    </Button>
                    <Button type="button" variant="outline" onClick={() => setPlanTarget(null)}>Cancel</Button>
                  </div>
                </form>
              </CardContent>
            </Card>
          ) : null}
        </div>
      ) : null}

      {/* SECTION 2: PAYMENT PROOF VERIFICATION */}
      {section === "payments" ? (
        <Card>
          <CardHeader>
            <CardTitle>Payment Proof Verification ({pendingProofs.length} pending)</CardTitle>
            <CardDescription>
              Approve Cash or UPI/Bank proofs to auto-generate sequential PDF receipts, Welcome/Confirmation Pack PDFs &amp; email/WhatsApp notifications.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {proofs.length === 0 ? (
              <p className="text-xs text-slate-500">No payment proofs submitted yet.</p>
            ) : (
              proofs.map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-slate-900">{p.userName}</span>
                      <Badge variant={p.status === "approved" ? "emerald" : p.status === "rejected" ? "rose" : "amber"}>
                        {p.status.toUpperCase()}
                      </Badge>
                      <Badge variant="slate">{p.paymentMode.toUpperCase()}</Badge>
                    </div>
                    <p className="text-slate-700 font-medium">{p.itemTitle}</p>
                    <p className="text-slate-500">
                      Base {formatINR(p.baseAmount)} + Late {formatINR(p.lateFeeAmount)} = <strong className="text-emerald-700">{formatINR(p.totalAmount)}</strong>
                      {p.paymentApp ? ` · App: ${p.paymentApp}` : ""}
                      {p.transactionId ? ` · UTR: ${p.transactionId}` : ""}
                      {p.receiptNumber ? ` · Receipt: ${p.receiptNumber}` : ""}
                    </p>
                    {p.screenshotUrl ? (
                      <a href={p.screenshotUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-indigo-600 font-semibold hover:underline">
                        View Payment Screenshot <ExternalLink className="h-3 w-3" />
                      </a>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {p.status === "pending" ? (
                      <>
                        <Button size="sm" variant="emerald" disabled={busyId === p.id} onClick={() => void moderateProof(p, "approve")}>
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verify &amp; Approve Payment
                        </Button>
                        <Button size="sm" variant="outline" disabled={busyId === p.id} onClick={() => void moderateProof(p, "reject")}>
                          <XCircle className="h-3.5 w-3.5 text-rose-500" /> Reject
                        </Button>
                      </>
                    ) : null}
                    {waLinks[p.id] ? (
                      <a href={waLinks[p.id]} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-white font-semibold">
                        <MessageCircle className="h-3.5 w-3.5" /> Send WA
                      </a>
                    ) : null}
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* SECTION 3: LATE FEES & AUTOMATED REMINDERS */}
      {section === "reminders" ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Unpaid Installments, Late Fees &amp; Reminders</CardTitle>
                <CardDescription>
                  Cron endpoint: <code>/api/cron/payment-reminders</code> (protected by <code>CRON_SECRET</code>). Schedule every 15–30 min.
                </CardDescription>
              </div>
              <Button size="sm" onClick={() => void runCronNow()} disabled={busyId === "cron"}>
                <Bell className="h-3.5 w-3.5" /> Run Reminder Scan Now
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {billingPlans.length === 0 ? (
              <p className="text-xs text-slate-500">No active billing plans yet.</p>
            ) : (
              billingPlans.flatMap((plan) =>
                plan.installments
                  .filter((i) => i.status !== "paid")
                  .map((inst) => {
                    const calc = calculateInstallmentLateFee(inst, plan.lateFeePolicy);
                    return (
                      <div key={`${plan.id}_${inst.id}`} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm">{plan.userName}</span>
                            <Badge variant={calc.isOverdue ? "rose" : "amber"}>
                              {calc.isOverdue ? `OVERDUE ${calc.overdueDays}d` : `DUE ${formatDateIN(inst.dueDate)}`}
                            </Badge>
                          </div>
                          <p className="text-slate-600">{plan.itemTitle} — {inst.label}</p>
                          <p className="text-slate-700">
                            Base {formatINR(inst.amount)} + Late Fee{" "}
                            <strong className={calc.computedLateFee > 0 ? "text-rose-600" : ""}>
                              {formatINR(calc.computedLateFee)}
                            </strong>{" "}
                            = <strong>{formatINR(calc.totalPayable)}</strong>
                          </p>
                          {calc.isOverdue ? (
                            <p className="text-[11px] text-amber-700 inline-flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" /> Reminders sent: {(inst.remindersSent || []).join(", ") || "None yet"}
                            </p>
                          ) : null}
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button size="sm" variant="outline" onClick={() => void waiveOrEditLateFee(plan.id, inst.id, false)}>
                            Edit Penalty
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => void waiveOrEditLateFee(plan.id, inst.id, true)}>
                            Waive
                          </Button>
                          <Button size="sm" variant="emerald" onClick={() => void triggerManualReminder(plan.id, inst.id)}>
                            <Bell className="h-3.5 w-3.5" /> Remind
                          </Button>
                          {waLinks[`rem_${inst.id}`] ? (
                            <a href={waLinks[`rem_${inst.id}`]} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 text-white font-semibold">
                              <MessageCircle className="h-3.5 w-3.5" /> WA
                            </a>
                          ) : null}
                        </div>
                      </div>
                    );
                  })
              )
            )}
          </CardContent>
        </Card>
      ) : null}

      {/* SECTION 4: BOOKING FEES, BANK/UPI & DEFAULT LATE FEE SETTINGS */}
      {section === "settings" ? (
        <Card>
          <CardHeader>
            <CardTitle>Booking Fees, Bank / UPI &amp; Default Late Fee Policy</CardTitle>
            <CardDescription>All onboarding fees &amp; payment details shown to users are controlled here.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={saveSettings} className="space-y-6">
              <div className="grid gap-3 md:grid-cols-5">
                {(["student", "client", "hardware_buyer", "employee", "partner"] as const).map((r) => (
                  <div key={r} className="space-y-1">
                    <Label className="text-xs capitalize">{r.replace("_", " ")} Booking Fee (₹)</Label>
                    <Input
                      type="number"
                      min={0}
                      value={settings.bookingFees[r]}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          bookingFees: { ...settings.bookingFees, [r]: Number(e.target.value) },
                        })
                      }
                    />
                  </div>
                ))}
              </div>

              <div className="grid gap-3 md:grid-cols-3 border-t border-slate-100 pt-4">
                <div className="space-y-1"><Label>Account Name</Label><Input value={settings.bankDetails.accountName} onChange={(e) => setSettings({ ...settings, bankDetails: { ...settings.bankDetails, accountName: e.target.value } })} /></div>
                <div className="space-y-1"><Label>Bank Name</Label><Input value={settings.bankDetails.bankName} onChange={(e) => setSettings({ ...settings, bankDetails: { ...settings.bankDetails, bankName: e.target.value } })} /></div>
                <div className="space-y-1"><Label>UPI ID</Label><Input value={settings.bankDetails.upiId} onChange={(e) => setSettings({ ...settings, bankDetails: { ...settings.bankDetails, upiId: e.target.value } })} /></div>
                <div className="space-y-1"><Label>Account Number</Label><Input value={settings.bankDetails.accountNumber} onChange={(e) => setSettings({ ...settings, bankDetails: { ...settings.bankDetails, accountNumber: e.target.value } })} /></div>
                <div className="space-y-1"><Label>IFSC Code</Label><Input value={settings.bankDetails.ifsc} onChange={(e) => setSettings({ ...settings, bankDetails: { ...settings.bankDetails, ifsc: e.target.value.toUpperCase() } })} /></div>
                <div className="space-y-1"><Label>Branch</Label><Input value={settings.bankDetails.branch || ""} onChange={(e) => setSettings({ ...settings, bankDetails: { ...settings.bankDetails, branch: e.target.value } })} /></div>
              </div>

              <div className="grid gap-3 md:grid-cols-4 border-t border-slate-100 pt-4">
                <div className="space-y-1">
                  <Label>Default Penalty Type</Label>
                  <select className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm" value={settings.defaultLateFeePolicy.type} onChange={(e) => setSettings({ ...settings, defaultLateFeePolicy: { ...settings.defaultLateFeePolicy, type: e.target.value as LateFeePolicy["type"] } })}>
                    <option value="flat_per_day">Flat ₹ / day</option>
                    <option value="percent_per_day">% / day</option>
                    <option value="flat_once">Flat once</option>
                  </select>
                </div>
                <div className="space-y-1"><Label>Default Value (₹ or %)</Label><Input type="number" value={settings.defaultLateFeePolicy.value} onChange={(e) => setSettings({ ...settings, defaultLateFeePolicy: { ...settings.defaultLateFeePolicy, value: Number(e.target.value) } })} /></div>
                <div className="space-y-1"><Label>Grace Period (Hours)</Label><Input type="number" value={settings.defaultLateFeePolicy.graceHours} onChange={(e) => setSettings({ ...settings, defaultLateFeePolicy: { ...settings.defaultLateFeePolicy, graceHours: Number(e.target.value) } })} /></div>
                <div className="space-y-1"><Label>Max Penalty Cap (₹)</Label><Input type="number" value={settings.defaultLateFeePolicy.maxCap} onChange={(e) => setSettings({ ...settings, defaultLateFeePolicy: { ...settings.defaultLateFeePolicy, maxCap: Number(e.target.value) } })} /></div>
              </div>

              <Button type="submit" variant="emerald" disabled={busyId === "settings"}>
                <Save className="h-4 w-4" /> Save Onboarding Settings
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
