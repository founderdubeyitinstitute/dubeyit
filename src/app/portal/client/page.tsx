"use client";

import React, { useCallback, useEffect, useState } from "react";
import { CheckCircle2, FileText, Download, Clock, ShieldCheck, Loader2, AlertTriangle } from "lucide-react";
import { PortalShell } from "@/components/portal/portal-shell";
import { OnboardingGate } from "@/components/onboarding/onboarding-gate";
import { MyDocumentsVault } from "@/components/portal/my-documents-vault";
import {
  SmartPaymentCheckout,
  type SmartPaymentFormValues,
} from "@/components/shared/smart-payment-checkout";
import { CashfreeReturnHandler } from "@/components/shared/cashfree-return-handler";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/ui/toast";
import { calculateInstallmentLateFee, DEFAULT_ONBOARDING_SETTINGS } from "@/lib/billing-math";
import { formatDateIN, formatINR } from "@/lib/utils";
import type {
  AppUser,
  BillingInstallment,
  BillingPlan,
  ClientOrderProject,
  OnboardingSettings,
  PaymentProofSubmission,
  PaymentRecord,
  ProjectStage,
  PublicPaymentConfig,
  UserVaultDocument,
} from "@/types";

const STAGES: ProjectStage[] = [
  "Requirement Confirmed",
  "In Development / Hardware Assembly",
  "Testing & QA",
  "Delivered",
];

export default function ClientDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const { toast } = useToast();
  const [loadingData, setLoadingData] = useState(true);
  const [profile, setProfile] = useState<AppUser | null>(null);
  const [settings, setSettings] = useState<OnboardingSettings>(DEFAULT_ONBOARDING_SETTINGS);
  const [paymentConfig, setPaymentConfig] = useState<PublicPaymentConfig | null>(null);
  const [billingPlans, setBillingPlans] = useState<BillingPlan[]>([]);
  const [projects, setProjects] = useState<ClientOrderProject[]>([]);
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [paymentProofs, setPaymentProofs] = useState<PaymentProofSubmission[]>([]);
  const [documents, setDocuments] = useState<UserVaultDocument[]>([]);

  const [payingInst, setPayingInst] = useState<{ plan: BillingPlan; inst: BillingInstallment } | null>(null);
  const [proofForm, setProofForm] = useState<SmartPaymentFormValues>({
    paymentMode: "upi",
    paymentApp: "GPay",
    transactionId: "",
    screenshotUrl: "",
    remarks: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const loadWorkspace = useCallback(async () => {
    setLoadingData(true);
    try {
      const res = await fetch("/api/onboarding/me", { credentials: "include" });
      if (!res.ok) return;
      const d = await res.json();
      if (d.user) setProfile(d.user);
      if (d.settings) setSettings(d.settings);
      if (d.paymentConfig) setPaymentConfig(d.paymentConfig);
      if (Array.isArray(d.billingPlans)) setBillingPlans(d.billingPlans);
      if (Array.isArray(d.projects)) setProjects(d.projects);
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

  async function submitProof(e: React.FormEvent) {
    e.preventDefault();
    if (!payingInst) return;
    const calc = calculateInstallmentLateFee(payingInst.inst, payingInst.plan.lateFeePolicy);
    if (
      proofForm.paymentMode !== "cash" &&
      proofForm.paymentMode !== "razorpay" &&
      proofForm.paymentMode !== "cashfree" &&
      !/^\d{12}$/.test(proofForm.transactionId.trim())
    ) {
      toast({
        title: "Exact 12-digit UTR required",
        description: "Enter the exact 12-digit UTR / Reference Number (or choose Cash).",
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
          paymentApp: proofForm.paymentApp,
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
      setProofForm({ paymentMode: "upi", paymentApp: "GPay", transactionId: "", screenshotUrl: "", remarks: "" });
      await loadWorkspace();
    } finally {
      setSubmitting(false);
    }
  }

  const activeRole = profile?.role === "hardware_buyer" ? "hardware_buyer" : "client";

  if (authLoading || loadingData) {
    return (
      <PortalShell role={activeRole} title="Client & Buyer Portal" subtitle="Loading your live workspace...">
        <div className="flex items-center justify-center py-20 text-slate-500 text-sm gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" /> Loading your real Firestore data...
        </div>
      </PortalShell>
    );
  }

  if (!user || !profile) {
    return (
      <PortalShell role={activeRole} title="Client & Buyer Portal" subtitle="Sign in required">
        <Card><CardContent className="p-8 text-center text-sm text-slate-600">Please sign in at <a href="/portal" className="text-blue-600 underline">/portal</a>.</CardContent></Card>
      </PortalShell>
    );
  }

  if (profile.role !== "admin" && profile.onboardingStatus !== "active_confirmed") {
    return (
      <PortalShell role={activeRole} title={`Welcome, ${profile.displayName}`} subtitle="Complete your onboarding to activate your tracker & document vault">
        <OnboardingGate
          user={profile}
          settings={settings}
          paymentConfig={paymentConfig}
          billingPlans={billingPlans}
          paymentProofs={paymentProofs}
          onRefresh={() => void loadWorkspace()}
        />
      </PortalShell>
    );
  }

  return (
    <PortalShell
      role={activeRole}
      title={activeRole === "hardware_buyer" ? "Hardware Buyer Order Tracker" : "Client Order & Project Tracker"}
      subtitle={`${profile.displayName} · Verified milestones, payment proofs, Non-GST invoices & My Documents vault`}
    >
      <div className="space-y-6">
        <CashfreeReturnHandler onVerified={() => void loadWorkspace()} />
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              <CardTitle>Approved Payment Milestones &amp; Dues</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {billingPlans.length === 0 ? (
              <p className="text-xs text-slate-500">No active milestone billing plans assigned yet.</p>
            ) : (
              billingPlans.map((plan) => (
                <div key={plan.id} className="space-y-2.5">
                  <div className="flex flex-wrap justify-between gap-2 rounded-xl bg-blue-50/60 border border-blue-200 px-4 py-3 text-xs">
                    <span className="font-bold text-slate-900 text-sm">{plan.itemTitle}</span>
                    <Badge variant="blue">Total: {formatINR(plan.finalAmount)}</Badge>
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
                                <AlertTriangle className="h-3 w-3" /> Late Fee {formatINR(calc.computedLateFee)}
                              </span>
                            ) : null}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-bold text-base text-slate-900">
                            {formatINR(inst.status === "paid" ? inst.amount : calc.totalPayable)}
                          </span>
                          {inst.status === "paid" ? (
                            <Badge variant="emerald">PAID</Badge>
                          ) : pendingProof ? (
                            <Badge variant="amber">PROOF PENDING</Badge>
                          ) : (
                            <Button size="sm" variant="cobalt" onClick={() => setPayingInst({ plan, inst })}>
                              Pay / Submit Proof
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
          <Card className="border-blue-300 shadow-lg">
            <CardHeader>
              <CardTitle>Complete Payment — {payingInst.inst.label}</CardTitle>
              <CardDescription>
                Exact Payable:{" "}
                <strong>
                  {formatINR(
                    calculateInstallmentLateFee(payingInst.inst, payingInst.plan.lateFeePolicy).totalPayable
                  )}
                </strong>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <SmartPaymentCheckout
                uid={profile.uid}
                amount={
                  calculateInstallmentLateFee(payingInst.inst, payingInst.plan.lateFeePolicy).totalPayable
                }
                noteRef={`${payingInst.plan.itemTitle} ${payingInst.inst.label}`}
                itemTitle={`${payingInst.plan.itemTitle} — ${payingInst.inst.label}`}
                purpose="installment"
                billingPlanId={payingInst.plan.id}
                installmentId={payingInst.inst.id}
                paymentConfig={paymentConfig}
                value={proofForm}
                onChange={setProofForm}
                submitting={submitting}
                submitLabel="Submit 12-Digit UTR for Verification"
                onSubmit={submitProof}
                onRazorpaySuccess={() => {
                  setPayingInst(null);
                  void loadWorkspace();
                }}
                onCancel={() => setPayingInst(null)}
              />
            </CardContent>
          </Card>
        ) : null}

        {projects.length === 0 ? (
          <Card>
            <CardContent className="p-8 text-center text-xs text-slate-500">
              No active orders or project trackers assigned to your account yet. Once Dubey IT Group kicks off your project or hardware assembly, real-time milestones will appear here.
            </CardContent>
          </Card>
        ) : (
          projects.map((project) => {
            const activeIndex = STAGES.indexOf(project.currentStage);
            return (
              <Card key={project.id}>
                <CardHeader>
                  <div className="flex flex-wrap justify-between gap-2">
                    <div>
                      <span className="font-mono text-xs font-semibold text-blue-700">{project.orderNumber}</span>
                      <CardTitle>{project.title}</CardTitle>
                      <CardDescription>{project.summary}</CardDescription>
                    </div>
                    <p className="text-xs font-semibold inline-flex items-center gap-1"><Clock className="h-3.5 w-3.5 text-blue-600" /> {formatDateIN(project.dueDate)}</p>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="grid gap-3 sm:grid-cols-4">
                    {STAGES.map((stage, idx) => (
                      <div key={stage} className={`rounded-xl border p-3 text-xs ${idx <= activeIndex ? "border-blue-500 bg-blue-50/70 text-blue-950" : "border-slate-200 bg-slate-50 text-slate-400"}`}>
                        <div className="flex items-center gap-1.5 font-semibold mb-1"><CheckCircle2 className="h-4 w-4" /> Step {idx + 1}</div>
                        <p>{stage}</p>
                      </div>
                    ))}
                  </div>
                  {project.deliverables?.length ? (
                    <div className="space-y-2">
                      {project.deliverables.map((d) => (
                        <div key={d.name} className="flex items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-xs">
                          <span className="inline-flex items-center gap-2 font-medium"><FileText className="h-4 w-4 text-blue-600" /> {d.name}</span>
                          <span className="text-slate-500">{d.type}</span>
                        </div>
                      ))}
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            );
          })
        )}

        <Card>
          <CardHeader><CardTitle>Non-GST Invoices &amp; Receipts ({payments.length})</CardTitle></CardHeader>
          <CardContent className="space-y-2.5">
            {payments.length === 0 ? (
              <p className="text-xs text-slate-500">No verified invoices yet.</p>
            ) : (
              payments.map((inv) => (
                <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs">
                  <div>
                    <p className="font-mono font-semibold text-blue-700">{inv.receiptNumber}</p>
                    <p className="font-medium text-slate-900">{inv.itemTitle}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-emerald-700">{formatINR(inv.amount)}</span>
                    <a href={`/api/receipts/${inv.receiptNumber}`} className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 px-2.5 font-semibold hover:bg-slate-50">
                      <Download className="h-3.5 w-3.5" /> PDF
                    </a>
                  </div>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        <MyDocumentsVault documents={documents} />
      </div>
    </PortalShell>
  );
}
