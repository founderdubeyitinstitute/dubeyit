"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Download,
  CalendarCheck2,
  Receipt,
  ShieldCheck,
  AlertTriangle,
  Loader2,
  Send,
} from "lucide-react";
import { PortalShell } from "@/components/portal/portal-shell";
import { OnboardingGate } from "@/components/onboarding/onboarding-gate";
import { MyDocumentsVault } from "@/components/portal/my-documents-vault";
import { FileUploadField } from "@/components/onboarding/file-upload-field";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/ui/toast";
import { calculateInstallmentLateFee, DEFAULT_ONBOARDING_SETTINGS } from "@/lib/billing-math";
import { formatDateIN, formatINR } from "@/lib/utils";
import type {
  AppUser,
  AttendanceLog,
  BillingInstallment,
  BillingPlan,
  OnboardingSettings,
  PaymentMode,
  PaymentProofSubmission,
  PaymentRecord,
  UserVaultDocument,
} from "@/types";

export default function StudentDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [loadingData, setLoadingData] = useState(true);
  const [profile, setProfile] = useState<AppUser | null>(null);
  const [settings, setSettings] = useState<OnboardingSettings>(DEFAULT_ONBOARDING_SETTINGS);
  const [logs, setLogs] = useState<AttendanceLog[]>([]);
  const [billingPlans, setBillingPlans] = useState<BillingPlan[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [paymentProofs, setPaymentProofs] = useState<PaymentProofSubmission[]>([]);
  const [documents, setDocuments] = useState<UserVaultDocument[]>([]);

  const [payingInst, setPayingInst] = useState<{ plan: BillingPlan; inst: BillingInstallment } | null>(null);
  const [proofForm, setProofForm] = useState<{
    paymentMode: PaymentMode;
    transactionId: string;
    screenshotUrl: string;
    remarks: string;
  }>({ paymentMode: "upi", transactionId: "", screenshotUrl: "", remarks: "" });
  const [submitting, setSubmitting] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoadingData(true);
    try {
      const res = await fetch("/api/onboarding/me", { credentials: "include" });
      if (!res.ok) return;
      const d = await res.json();
      if (d.user) setProfile(d.user);
      if (d.settings) setSettings(d.settings);
      if (Array.isArray(d.attendanceLogs)) setLogs(d.attendanceLogs);
      if (Array.isArray(d.billingPlans)) setBillingPlans(d.billingPlans);
      if (Array.isArray(d.payments)) setPayments(d.payments);
      if (Array.isArray(d.paymentProofs)) setPaymentProofs(d.paymentProofs);
      if (Array.isArray(d.documents)) setDocuments(d.documents);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) void loadWorkspace();
  }, [authLoading, loadWorkspace]);

  const stats = useMemo(() => {
    const presentCount = logs.filter((l) => l.status === "present").length;
    const attendancePct = logs.length ? Math.round((presentCount / logs.length) * 100) : 0;
    const signedOffCount = logs.filter((l) => l.topicSignOffSubmitted).length;
    const pendingSignOff = logs.filter((l) => l.status === "present" && !l.topicSignOffSubmitted).length;
    return { attendancePct, presentCount, signedOffCount, pendingSignOff };
  }, [logs]);

  const billingSummary = useMemo(() => {
    const total = billingPlans.reduce((s, p) => s + p.finalAmount, 0);
    const paid = billingPlans.reduce(
      (s, p) =>
        s +
        p.installments
          .filter((i) => i.status === "paid")
          .reduce((is, i) => is + i.amount, 0),
      0
    );
    const lateDue = billingPlans.reduce(
      (s, p) =>
        s +
        p.installments
          .filter((i) => i.status !== "paid")
          .reduce((is, i) => is + calculateInstallmentLateFee(i, p.lateFeePolicy).computedLateFee, 0),
      0
    );
    return { total, paid, pending: Math.max(0, total - paid), lateDue };
  }, [billingPlans]);

  async function submitInstallmentProof(e: React.FormEvent) {
    e.preventDefault();
    if (!payingInst) return;
    const calc = calculateInstallmentLateFee(payingInst.inst, payingInst.plan.lateFeePolicy);
    if (
      proofForm.paymentMode !== "cash" &&
      proofForm.paymentMode !== "razorpay" &&
      proofForm.transactionId.trim().length < 4 &&
      !proofForm.screenshotUrl
    ) {
      toast({
        title: "Provide UTR or screenshot",
        description: "Or choose Cash if paying in person.",
        kind: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/payment-proofs", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          purpose: "installment",
          billingPlanId: payingInst.plan.id,
          installmentId: payingInst.inst.id,
          itemTitle: `${payingInst.plan.itemTitle} — ${payingInst.inst.label}`,
          baseAmount: payingInst.inst.amount,
          lateFeeAmount: calc.computedLateFee,
          totalAmount: calc.totalPayable,
          paymentMode: proofForm.paymentMode,
          transactionId: proofForm.transactionId,
          screenshotUrl: proofForm.screenshotUrl,
          paidAt: new Date().toISOString(),
          remarks: proofForm.remarks,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({ title: "Submission failed", description: d.error, kind: "error" });
        return;
      }
      toast({ title: "Payment proof submitted!", description: d.message, kind: "success" });
      setPayingInst(null);
      setProofForm({ paymentMode: "upi", transactionId: "", screenshotUrl: "", remarks: "" });
      await loadWorkspace();
    } finally {
      setSubmitting(false);
    }
  }

  if (authLoading || loadingData) {
    return (
      <PortalShell role="student" title="Student Workspace" subtitle="Loading your live account...">
        <div className="flex items-center justify-center py-20 text-slate-500 text-sm gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" /> Loading your real Firestore data...
        </div>
      </PortalShell>
    );
  }

  if (!user || !profile) {
    return (
      <PortalShell role="student" title="Student Workspace" subtitle="Authentication required">
        <Card>
          <CardContent className="p-8 text-center text-sm text-slate-600">
            Please sign in at <a href="/portal" className="text-indigo-600 font-semibold underline">/portal</a> to view your dashboard.
          </CardContent>
        </Card>
      </PortalShell>
    );
  }

  if (profile.role !== "admin" && profile.onboardingStatus !== "active_confirmed") {
    return (
      <PortalShell
        role="student"
        title={`Welcome, ${profile.displayName}`}
        subtitle="Complete your verified onboarding to unlock your Student Workspace"
      >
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

  return (
    <PortalShell
      role="student"
      title={`Welcome back, ${profile.displayName}`}
      subtitle="Live cohort attendance, Admin-approved fee schedule, payment proofs & lifetime document vault"
    >
      {/* Real KPI Row — zero fabricated numbers */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Verified Attendance</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">
              {logs.length > 0 ? `${stats.attendancePct}%` : "—"}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {logs.length > 0
                ? `${stats.presentCount} of ${logs.length} sessions Present`
                : "No sessions logged yet"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Signed-Off Topics</p>
            <p className="text-2xl font-bold text-indigo-700 mt-1">{stats.signedOffCount}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">{stats.pendingSignOff} pending sign-off</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Approved Balance Due</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {formatINR(billingSummary.pending + billingSummary.lateDue)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {billingSummary.lateDue > 0
                ? `Includes ${formatINR(billingSummary.lateDue)} late fee`
                : `Paid ${formatINR(billingSummary.paid)} of ${formatINR(billingSummary.total)}`}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Vault Documents</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{documents.length}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              <a href="#my-documents" className="text-indigo-600 hover:underline">Jump to My Documents →</a>
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Assigned Fee Schedule */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <CardTitle>Your Fee Schedule &amp; Installments</CardTitle>
          </div>
          <CardDescription>
            Submit payment proofs for UPI/Bank transfers (or choose Cash for Admin approval).
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {billingPlans.length === 0 ? (
            <p className="text-xs text-slate-500">No active fee schedule assigned yet.</p>
          ) : (
            billingPlans.map((plan) => (
              <div key={plan.id} className="space-y-2.5">
                <div className="flex flex-wrap justify-between items-center gap-2 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-xs">
                  <span className="font-bold text-slate-900 text-sm">{plan.itemTitle}</span>
                  <Badge variant="default">Total: {formatINR(plan.finalAmount)}</Badge>
                </div>
                {plan.installments.map((inst) => {
                  const calc = calculateInstallmentLateFee(inst, plan.lateFeePolicy);
                  const pendingProof = paymentProofs.find(
                    (p) => p.billingPlanId === plan.id && p.installmentId === inst.id && p.status === "pending"
                  );
                  return (
                    <div key={inst.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-4 text-xs">
                      <div>
                        <p className="font-bold text-slate-900 text-sm">{inst.label}</p>
                        <p className="text-slate-500">
                          Due: {formatDateIN(inst.dueDate)}
                          {calc.isOverdue && inst.status !== "paid" ? (
                            <span className="ml-2 text-rose-600 font-semibold inline-flex items-center gap-1">
                              <AlertTriangle className="h-3 w-3" /> Overdue ({calc.overdueDays}d) · Late Fee {formatINR(calc.computedLateFee)}
                            </span>
                          ) : null}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-bold text-base text-slate-900">
                          {formatINR(inst.status === "paid" ? inst.amount : calc.totalPayable)}
                        </span>
                        {inst.status === "paid" ? (
                          <div className="flex items-center gap-2">
                            <Badge variant="emerald">PAID</Badge>
                            {inst.receiptNumber ? (
                              <a href={`/api/receipts/${inst.receiptNumber}`} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 px-2.5 font-semibold hover:bg-slate-50">
                                <Download className="h-3.5 w-3.5" /> PDF
                              </a>
                            ) : null}
                          </div>
                        ) : pendingProof ? (
                          <Badge variant="amber">PROOF PENDING</Badge>
                        ) : (
                          <Button size="sm" variant="emerald" onClick={() => setPayingInst({ plan, inst })}>
                            Pay / Upload Proof
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {payingInst ? (
        <Card className="border-indigo-300 shadow-lg">
          <CardHeader>
            <CardTitle>Submit Payment Proof — {payingInst.inst.label}</CardTitle>
            <CardDescription>
              UPI: <strong className="font-mono text-emerald-700">{settings.bankDetails.upiId}</strong>
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitInstallmentProof} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Payment Mode *</Label>
                  <select className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" value={proofForm.paymentMode} onChange={(e) => setProofForm({ ...proofForm, paymentMode: e.target.value as PaymentMode })}>
                    <option value="upi">UPI</option>
                    <option value="imps">IMPS</option>
                    <option value="neft">NEFT / RTGS</option>
                    <option value="cash">Cash (Admin approves after receipt)</option>
                  </select>
                </div>
                {proofForm.paymentMode !== "cash" ? (
                  <div className="space-y-1">
                    <Label>Transaction ID / UTR</Label>
                    <Input value={proofForm.transactionId} onChange={(e) => setProofForm({ ...proofForm, transactionId: e.target.value })} placeholder="UTR / Ref Number" />
                  </div>
                ) : null}
              </div>
              {proofForm.paymentMode !== "cash" ? (
                <FileUploadField label="Payment Screenshot" uid={profile.uid} folder="payment_proofs" fieldKey={`inst_${payingInst.inst.id}`} value={proofForm.screenshotUrl} onChange={(u) => setProofForm({ ...proofForm, screenshotUrl: u })} />
              ) : null}
              <div className="flex gap-2">
                <Button type="submit" variant="emerald" disabled={submitting}>
                  <Send className="h-4 w-4" /> Submit Proof
                </Button>
                <Button type="button" variant="outline" onClick={() => setPayingInst(null)}>Cancel</Button>
              </div>
            </form>
          </CardContent>
        </Card>
      ) : null}

      {/* Real Attendance Logs */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="h-5 w-5 text-indigo-600" />
            <CardTitle>Verified Lecture Attendance</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {logs.length === 0 ? (
            <p className="text-xs text-slate-500">No attendance sessions recorded yet. Once your batch begins, live logs will appear here.</p>
          ) : (
            logs.map((log) => (
              <div key={log.id} className="rounded-xl border border-slate-200 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div>
                  <p className="font-mono text-slate-500">{formatDateIN(log.sessionDate)} · {log.teacherName}</p>
                  <p className="font-bold text-slate-900 text-sm">{log.sessionLabel}</p>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={log.status === "present" ? "emerald" : "rose"}>{log.status.toUpperCase()}</Badge>
                  {log.topicSignOffSubmitted ? (
                    <Badge variant="default"><CheckCircle2 className="h-3 w-3" /> Signed Off</Badge>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Real Receipts */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-emerald-600" />
            <CardTitle>Verified Receipts ({payments.length})</CardTitle>
          </div>
        </CardHeader>
        <CardContent className="space-y-2.5">
          {payments.length === 0 ? (
            <p className="text-xs text-slate-500">No verified payments yet.</p>
          ) : (
            payments.map((pay) => (
              <div key={pay.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs">
                <div>
                  <p className="font-mono font-semibold text-indigo-700">{pay.receiptNumber}</p>
                  <p className="font-medium text-slate-900">{pay.itemTitle}</p>
                  <p className="text-slate-500">{formatDateIN(pay.createdAt)} · {pay.method.toUpperCase()}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-bold text-emerald-700">{formatINR(pay.amount)}</span>
                  <a href={`/api/receipts/${pay.receiptNumber}`} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 px-2.5 font-semibold hover:bg-slate-50">
                    <Download className="h-3.5 w-3.5" /> PDF
                  </a>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <MyDocumentsVault documents={documents} />
    </PortalShell>
  );
}
