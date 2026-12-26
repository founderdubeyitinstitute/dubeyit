"use client";

import React, { useState } from "react";
import {
  Clock,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  Send,
  Loader2,
  IndianRupee,
  AlertTriangle,
  Building2,
  Phone,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { FileUploadField } from "@/components/onboarding/file-upload-field";
import { useToast } from "@/components/ui/toast";
import { calculateInstallmentLateFee } from "@/lib/billing-math";
import { SEEDED_COURSES } from "@/data/courses";
import { BUSINESS } from "@/config/business";
import { formatDateIN, formatINR } from "@/lib/utils";
import type {
  AppUser,
  BillingInstallment,
  BillingPlan,
  OnboardingSettings,
  PaymentMode,
  PaymentProofSubmission,
} from "@/types";

interface OnboardingGateProps {
  user: AppUser;
  settings: OnboardingSettings;
  billingPlans: BillingPlan[];
  paymentProofs: PaymentProofSubmission[];
  onRefresh: () => void;
}

export function OnboardingGate({
  user,
  settings,
  billingPlans,
  paymentProofs,
  onRefresh,
}: OnboardingGateProps) {
  const { toast } = useToast();
  const status = user.onboardingStatus || "registered_pending_approval";
  const role = user.role;
  const roleKey = (user.requestedRole || role) as keyof OnboardingSettings["bookingFees"];
  const bookingFeeRequired =
    typeof user.bookingFeeRequired === "number"
      ? user.bookingFeeRequired
      : settings.bookingFees[roleKey] ?? 0;

  // KYC form state (generic map supporting all 5 role schemas cleanly)
  const [kyc, setKyc] = useState<Record<string, string | boolean>>({
    fullName: user.displayName || "",
    email: user.email || "",
    mobile: user.phone || "",
    whatsapp: user.phone || "",
    gender: "Male",
    preferredBatchMode: "Hybrid",
    preferredTiming: "Weekend Morning",
    selectedCourse: SEEDED_COURSES[0]?.title || "",
    primaryNetwork: "College",
    declarationAccepted: false,
  });
  const [docs, setDocs] = useState<Record<string, string>>({});
  const [waiverReason, setWaiverReason] = useState("");
  const [requestingWaiver, setRequestingWaiver] = useState(false);
  const docsOptional = Boolean(user.kycDocsOptional);
  const waiverStatus = user.kycDocsWaiverStatus || "none";
  const [bookingPay, setBookingPay] = useState<{
    paymentMode: PaymentMode;
    transactionId: string;
    screenshotUrl: string;
    remarks: string;
  }>({
    paymentMode: "upi",
    transactionId: "",
    screenshotUrl: "",
    remarks: "",
  });
  const [submitting, setSubmitting] = useState(false);

  // Installment proof modal state
  const [activeInstallment, setActiveInstallment] = useState<{
    plan: BillingPlan;
    inst: BillingInstallment;
  } | null>(null);
  const [instPay, setInstPay] = useState<{
    paymentMode: PaymentMode;
    transactionId: string;
    screenshotUrl: string;
    remarks: string;
  }>({
    paymentMode: "upi",
    transactionId: "",
    screenshotUrl: "",
    remarks: "",
  });

  function setField(key: string, val: string | boolean) {
    setKyc((prev) => ({ ...prev, [key]: val }));
  }

  function setDocUrl(key: string, url: string) {
    setDocs((prev) => ({ ...prev, [key]: url }));
  }

  async function handleRequestDocWaiver() {
    if (waiverReason.trim().length < 5) {
      toast({
        title: "Enter a brief reason",
        description: "Please explain briefly why you need documents made optional (min 5 chars).",
        kind: "error",
      });
      return;
    }
    setRequestingWaiver(true);
    try {
      const res = await fetch("/api/onboarding/doc-waiver", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ reason: waiverReason.trim() }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({ title: "Request failed", description: d.error, kind: "error" });
        return;
      }
      toast({
        title: "Waiver request sent to Admin!",
        description: d.message,
        kind: "success",
      });
      setWaiverReason("");
      onRefresh();
    } catch {
      toast({ title: "Network error sending request", kind: "error" });
    } finally {
      setRequestingWaiver(false);
    }
  }

  async function handleKycSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!kyc.declarationAccepted) {
      toast({ title: "Please accept the declaration checkbox", kind: "error" });
      return;
    }

    // Validate compulsory documents unless Admin approved a waiver (`kycDocsOptional === true`)
    if (!docsOptional) {
      const requiredKeys: Record<string, string[]> = {
        student: ["passportPhotoUrl", "aadhaarFrontUrl", "aadhaarBackUrl", "marksheetOrIdUrl"],
        client: ["companyProofUrl"],
        hardware_buyer: ["idProofUrl"],
        employee: ["aadhaarFrontUrl", "panCardUrl", "resumeUrl", "qualificationCertUrl"],
        partner: ["idProofUrl"],
      };
      const missing = (requiredKeys[role] || []).filter((k) => !docs[k]);
      if (missing.length > 0) {
        toast({
          title: "Compulsory documents missing",
          description:
            "Upload all marked (*) documents, OR send a Document Waiver Request below so Admin can make them optional.",
          kind: "error",
        });
        return;
      }
    }

    if (
      bookingFeeRequired > 0 &&
      bookingPay.paymentMode !== "cash" &&
      bookingPay.paymentMode !== "razorpay" &&
      bookingPay.transactionId.trim().length < 4 &&
      !bookingPay.screenshotUrl
    ) {
      toast({
        title: "Payment proof required",
        description:
          "Enter Transaction ID/UTR or upload a payment screenshot (or select Cash if paying in person).",
        kind: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/onboarding/kyc", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          kycData: {
            ...kyc,
            documents: docs,
          },
          bookingPayment:
            bookingFeeRequired > 0
              ? {
                  ...bookingPay,
                  paidAt: new Date().toISOString(),
                }
              : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Submission failed", description: data.error, kind: "error" });
        return;
      }
      toast({
        title: "KYC & Booking Details Submitted!",
        description: data.message,
        kind: "success",
      });
      onRefresh();
    } catch {
      toast({ title: "Network error submitting KYC", kind: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  async function handleInstallmentProofSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!activeInstallment) return;

    const { plan, inst } = activeInstallment;
    const calc = calculateInstallmentLateFee(inst, plan.lateFeePolicy);

    if (
      instPay.paymentMode !== "cash" &&
      instPay.paymentMode !== "razorpay" &&
      instPay.transactionId.trim().length < 4 &&
      !instPay.screenshotUrl
    ) {
      toast({
        title: "Payment proof required",
        description: "Provide Transaction ID/UTR or upload screenshot (or select Cash).",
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
          billingPlanId: plan.id,
          installmentId: inst.id,
          itemTitle: `${plan.itemTitle} — ${inst.label}`,
          baseAmount: inst.amount,
          lateFeeAmount: calc.computedLateFee,
          totalAmount: calc.totalPayable,
          paymentMode: instPay.paymentMode,
          transactionId: instPay.transactionId,
          screenshotUrl: instPay.screenshotUrl,
          paidAt: new Date().toISOString(),
          remarks: instPay.remarks,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Could not submit proof", description: data.error, kind: "error" });
        return;
      }
      toast({ title: "Payment proof submitted!", description: data.message, kind: "success" });
      setActiveInstallment(null);
      setInstPay({ paymentMode: "upi", transactionId: "", screenshotUrl: "", remarks: "" });
      onRefresh();
    } catch {
      toast({ title: "Network error submitting payment proof", kind: "error" });
    } finally {
      setSubmitting(false);
    }
  }

  // Stage 1: Pending Admin Approval
  if (status === "registered_pending_approval") {
    return (
      <Card className="border-amber-200 bg-amber-50/40">
        <CardContent className="p-8 text-center space-y-4 max-w-xl mx-auto">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
            <Clock className="h-7 w-7" />
          </div>
          <Badge variant="amber">Step 1 of 4 · Pending Admin Approval</Badge>
          <h2 className="text-2xl font-bold text-slate-900">
            Account Registered — Pending Admin Approval
          </h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Thank you for registering as{" "}
            <strong className="capitalize">{role.replace("_", " ")}</strong> ({user.email}). Our
            founder has been notified and will approve your account shortly so you can complete your
            onboarding &amp; KYC form.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Button variant="outline" onClick={onRefresh}>
              Refresh Status
            </Button>
            <a
              href={BUSINESS.whatsappUrl(
                `Hello Vikas sir, I just registered on the Dubey IT Portal as ${role.replace("_", " ")} (${user.email}). Please approve my account.`
              )}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700"
            >
              <Phone className="h-4 w-4" /> Ping on WhatsApp
            </a>
          </div>
        </CardContent>
      </Card>
    );
  }

  // Rejected state
  if (status === "rejected") {
    return (
      <Card className="border-rose-200 bg-rose-50/50">
        <CardContent className="p-8 text-center space-y-3 max-w-xl mx-auto">
          <XCircle className="h-12 w-12 text-rose-600 mx-auto" />
          <h2 className="text-xl font-bold text-rose-950">Registration Not Approved</h2>
          <p className="text-sm text-rose-800">
            {user.rejectionReason || "Please contact Dubey IT Group directly for clarification."}
          </p>
          <a
            href={BUSINESS.whatsappUrl(`Hello Dubey IT Group, my account (${user.email}) needs assistance.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-slate-900 px-5 text-sm font-semibold text-white"
          >
            Contact Support
          </a>
        </CardContent>
      </Card>
    );
  }

  // Stage 3: KYC Submitted — Under Review
  if (status === "kyc_submitted") {
    const latestBookingProof = paymentProofs.find((p) => p.purpose === "booking_fee");
    return (
      <Card className="border-indigo-200 bg-indigo-50/40">
        <CardContent className="p-8 text-center space-y-4 max-w-xl mx-auto">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-700">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <Badge variant="default">Step 3 of 4 · KYC Under Verification</Badge>
          <h2 className="text-2xl font-bold text-slate-900">KYC &amp; Booking Received</h2>
          <p className="text-sm text-slate-600 leading-relaxed">
            Your detailed onboarding form is under review by {BUSINESS.founder}.{" "}
            {role === "employee" || role === "partner"
              ? "Once verified, your full dashboard will unlock."
              : "Once verified, Admin will assign your personalized payment structure and notify you via Email & WhatsApp."}
          </p>
          {latestBookingProof ? (
            <div className="rounded-xl border border-indigo-200 bg-white p-4 text-left text-xs space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-slate-900">Booking Fee Submission</span>
                <Badge variant={latestBookingProof.status === "approved" ? "emerald" : "amber"}>
                  {latestBookingProof.status.toUpperCase()}
                </Badge>
              </div>
              <p className="text-slate-600">
                Amount: <strong>{formatINR(latestBookingProof.totalAmount)}</strong> · Mode:{" "}
                {latestBookingProof.paymentMode.toUpperCase()}
                {latestBookingProof.transactionId ? ` · UTR: ${latestBookingProof.transactionId}` : ""}
              </p>
            </div>
          ) : null}
          <Button variant="outline" onClick={onRefresh}>
            Refresh Status
          </Button>
        </CardContent>
      </Card>
    );
  }

  // Stage 4 & 5: Payment Plan Assigned / Proof Submitted
  if (status === "payment_plan_assigned" || status === "payment_submitted") {
    return (
      <div className="space-y-6">
        <Card className="border-emerald-200 bg-emerald-50/40">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                <CardTitle>
                  {status === "payment_submitted"
                    ? "Payment Proof Submitted — Pending Admin Verification"
                    : "Slot Booked! Complete Payment to Activate Your Account"}
                </CardTitle>
              </div>
              <Badge variant={status === "payment_submitted" ? "amber" : "emerald"}>
                {status === "payment_submitted" ? "AWAITING VERIFICATION" : "PLAN ASSIGNED"}
              </Badge>
            </div>
            <CardDescription>
              Below is your exact Admin-approved payment schedule. Pay via UPI/Bank Transfer (or
              select Cash if paying in person) and submit your proof.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Bank / UPI Details Box */}
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-xs grid gap-3 sm:grid-cols-2">
              <div>
                <p className="font-bold text-slate-900 flex items-center gap-1.5 mb-1">
                  <Building2 className="h-4 w-4 text-indigo-600" /> Official Bank Details
                </p>
                <p>Account Name: <strong>{settings.bankDetails.accountName}</strong></p>
                <p>Bank: {settings.bankDetails.bankName} {settings.bankDetails.branch ? `(${settings.bankDetails.branch})` : ""}</p>
                {settings.bankDetails.accountNumber ? (
                  <p className="font-mono">A/C: {settings.bankDetails.accountNumber}</p>
                ) : null}
                {settings.bankDetails.ifsc ? (
                  <p className="font-mono">IFSC: {settings.bankDetails.ifsc}</p>
                ) : null}
              </div>
              <div>
                <p className="font-bold text-slate-900 mb-1">UPI Payment ID</p>
                <p className="font-mono text-sm font-bold text-emerald-700">
                  {settings.bankDetails.upiId}
                </p>
                <p className="text-[11px] text-slate-500 mt-1">
                  For online/UPI payments enter UTR or upload screenshot. Paying in cash? Just select
                  &ldquo;Cash&rdquo; — Admin will approve after receiving cash.
                </p>
              </div>
            </div>

            {billingPlans.map((plan) => (
              <div key={plan.id} className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white border border-slate-200 px-4 py-3">
                  <div>
                    <p className="text-sm font-bold text-slate-900">{plan.itemTitle}</p>
                    {plan.notes ? <p className="text-xs text-slate-600">{plan.notes}</p> : null}
                  </div>
                  <Badge variant="default">Total Approved: {formatINR(plan.finalAmount)}</Badge>
                </div>

                {plan.installments.map((inst) => {
                  const calc = calculateInstallmentLateFee(inst, plan.lateFeePolicy);
                  const pendingProof = paymentProofs.find(
                    (p) => p.billingPlanId === plan.id && p.installmentId === inst.id && p.status === "pending"
                  );

                  return (
                    <div
                      key={inst.id}
                      className="rounded-xl border border-slate-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-slate-900">{inst.label}</p>
                        <p className="text-slate-500">
                          Due: <strong>{formatDateIN(inst.dueDate)}</strong>
                          {calc.isOverdue && inst.status !== "paid" ? (
                            <span className="ml-2 inline-flex items-center gap-1 text-rose-600 font-semibold">
                              <AlertTriangle className="h-3 w-3" /> Overdue ({calc.overdueDays}d)
                            </span>
                          ) : null}
                        </p>
                        {calc.computedLateFee > 0 && inst.status !== "paid" ? (
                          <p className="text-rose-700 font-medium">
                            Base {formatINR(inst.amount)} + Late Fee {formatINR(calc.computedLateFee)} ={" "}
                            <strong>{formatINR(calc.totalPayable)}</strong>
                          </p>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="text-base font-bold text-slate-900">
                          {formatINR(inst.status === "paid" ? inst.amount : calc.totalPayable)}
                        </span>
                        {inst.status === "paid" ? (
                          <Badge variant="emerald">PAID</Badge>
                        ) : pendingProof ? (
                          <Badge variant="amber">PROOF PENDING ({pendingProof.paymentMode.toUpperCase()})</Badge>
                        ) : (
                          <Button
                            size="sm"
                            variant="emerald"
                            onClick={() => setActiveInstallment({ plan, inst })}
                          >
                            Submit Payment / Proof
                          </Button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </CardContent>
        </Card>

        {/* Inline Payment Proof Submission Form */}
        {activeInstallment ? (
          <Card className="border-indigo-300 shadow-lg">
            <CardHeader>
              <CardTitle>
                Submit Payment Proof — {activeInstallment.inst.label}
              </CardTitle>
              <CardDescription>
                Total Payable:{" "}
                <strong>
                  {formatINR(
                    calculateInstallmentLateFee(
                      activeInstallment.inst,
                      activeInstallment.plan.lateFeePolicy
                    ).totalPayable
                  )}
                </strong>
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleInstallmentProofSubmit} className="space-y-4">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Payment Mode *</Label>
                    <select
                      value={instPay.paymentMode}
                      onChange={(e) =>
                        setInstPay({ ...instPay, paymentMode: e.target.value as PaymentMode })
                      }
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                      <option value="imps">IMPS Bank Transfer</option>
                      <option value="neft">NEFT / RTGS Bank Transfer</option>
                      <option value="cash">Cash (Pending Admin Approval)</option>
                    </select>
                  </div>
                  {instPay.paymentMode !== "cash" ? (
                    <div className="space-y-1">
                      <Label>Transaction ID / UTR Number</Label>
                      <Input
                        placeholder="e.g., 436281920384"
                        value={instPay.transactionId}
                        onChange={(e) =>
                          setInstPay({ ...instPay, transactionId: e.target.value })
                        }
                      />
                    </div>
                  ) : null}
                </div>

                {instPay.paymentMode !== "cash" ? (
                  <FileUploadField
                    label="Payment Screenshot (Required if no UTR entered)"
                    uid={user.uid}
                    folder="payment_proofs"
                    fieldKey={`inst_${activeInstallment.inst.id}`}
                    value={instPay.screenshotUrl}
                    onChange={(url) => setInstPay({ ...instPay, screenshotUrl: url })}
                  />
                ) : (
                  <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                    Cash selected — no screenshot or UTR needed. Admin will approve this entry after
                    receiving your cash payment.
                  </p>
                )}

                <div className="space-y-1">
                  <Label>Remarks (Optional)</Label>
                  <Input
                    placeholder="Any note for Admin verification"
                    value={instPay.remarks}
                    onChange={(e) => setInstPay({ ...instPay, remarks: e.target.value })}
                  />
                </div>

                <div className="flex gap-2">
                  <Button type="submit" variant="emerald" disabled={submitting}>
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                    Submit for Verification
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setActiveInstallment(null)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        ) : null}
      </div>
    );
  }

  // Stage 2: Detailed Role-Specific KYC Form + Mandatory Booking Fee Payment
  return (
    <Card className="border-indigo-200">
      <CardHeader>
        <Badge variant="default" className="w-fit mb-2">
          Step 2 of 4 · Complete Onboarding &amp; KYC
        </Badge>
        <CardTitle className="text-2xl">
          {role === "student"
            ? "Student Admission & KYC Form"
            : role === "client"
              ? "Client / Corporate Onboarding & KYC Form"
              : role === "hardware_buyer"
                ? "Hardware Buyer Onboarding & KYC Form"
                : role === "employee"
                  ? "Employee / Trainer KYC & Payout Setup"
                  : "Referral Partner KYC & Payout Setup"}
        </CardTitle>
        <CardDescription>
          Fill accurate details and upload clear documents directly to encrypted Firebase Storage.
          {bookingFeeRequired > 0
            ? ` A refundable/adjustable booking fee of ${formatINR(bookingFeeRequired)} is required before submitting.`
            : ""}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleKycSubmit} className="space-y-6">
          {/* STUDENT KYC FIELDS */}
          {role === "student" ? (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-1">
                  <Label>Full Name *</Label>
                  <Input required value={String(kyc.fullName || "")} onChange={(e) => setField("fullName", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Date of Birth *</Label>
                  <Input type="date" required value={String(kyc.dob || "")} onChange={(e) => setField("dob", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Gender *</Label>
                  <select className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" value={String(kyc.gender || "Male")} onChange={(e) => setField("gender", e.target.value)}>
                    <option>Male</option>
                    <option>Female</option>
                    <option>Other</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Mobile Number *</Label>
                  <Input required placeholder="+91 9XXXXXXXXX" value={String(kyc.mobile || "")} onChange={(e) => setField("mobile", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>WhatsApp Number *</Label>
                  <Input required placeholder="+91 9XXXXXXXXX" value={String(kyc.whatsapp || "")} onChange={(e) => setField("whatsapp", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Email *</Label>
                  <Input type="email" required value={String(kyc.email || "")} onChange={(e) => setField("email", e.target.value)} />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1">
                  <Label>Current Address *</Label>
                  <Textarea required className="min-h-[68px]" value={String(kyc.currentAddress || "")} onChange={(e) => setField("currentAddress", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Permanent Address *</Label>
                  <Textarea required className="min-h-[68px]" value={String(kyc.permanentAddress || "")} onChange={(e) => setField("permanentAddress", e.target.value)} />
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-1">
                  <Label>Father / Mother / Guardian Name *</Label>
                  <Input required value={String(kyc.guardianName || "")} onChange={(e) => setField("guardianName", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Guardian Phone *</Label>
                  <Input required value={String(kyc.guardianPhone || "")} onChange={(e) => setField("guardianPhone", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Emergency Contact *</Label>
                  <Input required value={String(kyc.emergencyContact || "")} onChange={(e) => setField("emergencyContact", e.target.value)} />
                </div>
                <div className="space-y-1">
                  <Label>Highest Qualification *</Label>
                  <Input required placeholder="e.g., B.E. Final Year / BSc IT" value={String(kyc.highestQualification || "")} onChange={(e) => setField("highestQualification", e.target.value)} />
                </div>
                <div className="space-y-1 md:col-span-2">
                  <Label>College / Company Name *</Label>
                  <Input required value={String(kyc.collegeOrCompany || "")} onChange={(e) => setField("collegeOrCompany", e.target.value)} />
                </div>
                <div className="space-y-1 md:col-span-1">
                  <Label>Selected Course *</Label>
                  <select className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" value={String(kyc.selectedCourse || "")} onChange={(e) => setField("selectedCourse", e.target.value)}>
                    {SEEDED_COURSES.map((c) => (
                      <option key={c.id} value={c.title}>
                        {c.shortTitle}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Preferred Mode *</Label>
                  <select className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" value={String(kyc.preferredBatchMode || "Hybrid")} onChange={(e) => setField("preferredBatchMode", e.target.value)}>
                    <option value="Online">Live Online</option>
                    <option value="Offline">Offline (Thane West)</option>
                    <option value="Hybrid">Hybrid</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <Label>Preferred Timing *</Label>
                  <Input required placeholder="e.g., Weekend Morning / Evening" value={String(kyc.preferredTiming || "")} onChange={(e) => setField("preferredTiming", e.target.value)} />
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 border-t border-slate-100 pt-4">
                <FileUploadField label="Passport Photo" uid={user.uid} folder="kyc_docs" fieldKey="passport_photo" value={docs.passportPhotoUrl} onChange={(u) => setDocUrl("passportPhotoUrl", u)} required={!docsOptional} accept="image/*" />
                <FileUploadField label="Aadhaar Card (Front)" uid={user.uid} folder="kyc_docs" fieldKey="aadhaar_front" value={docs.aadhaarFrontUrl} onChange={(u) => setDocUrl("aadhaarFrontUrl", u)} required={!docsOptional} />
                <FileUploadField label="Aadhaar Card (Back)" uid={user.uid} folder="kyc_docs" fieldKey="aadhaar_back" value={docs.aadhaarBackUrl} onChange={(u) => setDocUrl("aadhaarBackUrl", u)} required={!docsOptional} />
                <FileUploadField label="PAN Card" uid={user.uid} folder="kyc_docs" fieldKey="pan_card" value={docs.panCardUrl} onChange={(u) => setDocUrl("panCardUrl", u)} />
                <FileUploadField label="Latest Marksheet / College ID" uid={user.uid} folder="kyc_docs" fieldKey="marksheet_id" value={docs.marksheetOrIdUrl} onChange={(u) => setDocUrl("marksheetOrIdUrl", u)} required={!docsOptional} />
              </div>
            </>
          ) : null}

          {/* CLIENT KYC FIELDS */}
          {role === "client" ? (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-1"><Label>Organization / Company Name *</Label><Input required value={String(kyc.organizationName || "")} onChange={(e) => setField("organizationName", e.target.value)} /></div>
                <div className="space-y-1"><Label>Contact Person Name *</Label><Input required value={String(kyc.contactPersonName || kyc.fullName || "")} onChange={(e) => setField("contactPersonName", e.target.value)} /></div>
                <div className="space-y-1"><Label>Designation *</Label><Input required value={String(kyc.designation || "")} onChange={(e) => setField("designation", e.target.value)} /></div>
                <div className="space-y-1"><Label>Mobile *</Label><Input required value={String(kyc.mobile || "")} onChange={(e) => setField("mobile", e.target.value)} /></div>
                <div className="space-y-1"><Label>WhatsApp *</Label><Input required value={String(kyc.whatsapp || "")} onChange={(e) => setField("whatsapp", e.target.value)} /></div>
                <div className="space-y-1"><Label>Email *</Label><Input type="email" required value={String(kyc.email || "")} onChange={(e) => setField("email", e.target.value)} /></div>
                <div className="space-y-1"><Label>Company / Personal PAN *</Label><Input required value={String(kyc.pan || "")} onChange={(e) => setField("pan", e.target.value.toUpperCase())} /></div>
                <div className="space-y-1"><Label>GSTIN (Optional)</Label><Input value={String(kyc.gstin || "")} onChange={(e) => setField("gstin", e.target.value.toUpperCase())} /></div>
                <div className="space-y-1"><Label>Service / Project Type *</Label><Input required placeholder="Web App / AI RAG / IoT / Workshop" value={String(kyc.serviceType || "")} onChange={(e) => setField("serviceType", e.target.value)} /></div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1"><Label>Billing Address *</Label><Textarea required value={String(kyc.billingAddress || "")} onChange={(e) => setField("billingAddress", e.target.value)} /></div>
                <div className="space-y-1"><Label>Scope / Brief Summary *</Label><Textarea required value={String(kyc.projectBrief || "")} onChange={(e) => setField("projectBrief", e.target.value)} /></div>
              </div>
              <FileUploadField label="Authorized ID / Company Proof" uid={user.uid} folder="kyc_docs" fieldKey="company_proof" value={docs.companyProofUrl} onChange={(u) => setDocUrl("companyProofUrl", u)} required={!docsOptional} />
            </>
          ) : null}

          {/* HARDWARE BUYER KYC FIELDS */}
          {role === "hardware_buyer" ? (
            <>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1"><Label>Full Name / Institution Name *</Label><Input required value={String(kyc.fullNameOrInstitution || kyc.fullName || "")} onChange={(e) => setField("fullNameOrInstitution", e.target.value)} /></div>
                <div className="space-y-1"><Label>GSTIN (Optional)</Label><Input value={String(kyc.gstin || "")} onChange={(e) => setField("gstin", e.target.value.toUpperCase())} /></div>
                <div className="space-y-1"><Label>Mobile *</Label><Input required value={String(kyc.mobile || "")} onChange={(e) => setField("mobile", e.target.value)} /></div>
                <div className="space-y-1"><Label>WhatsApp *</Label><Input required value={String(kyc.whatsapp || "")} onChange={(e) => setField("whatsapp", e.target.value)} /></div>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div className="space-y-1"><Label>Delivery Address *</Label><Textarea required value={String(kyc.deliveryAddress || "")} onChange={(e) => setField("deliveryAddress", e.target.value)} /></div>
                <div className="space-y-1"><Label>Billing Address *</Label><Textarea required value={String(kyc.billingAddress || "")} onChange={(e) => setField("billingAddress", e.target.value)} /></div>
              </div>
              <div className="space-y-1"><Label>Hardware Requirement / Configuration Notes *</Label><Textarea required value={String(kyc.requirementNotes || "")} onChange={(e) => setField("requirementNotes", e.target.value)} /></div>
              <FileUploadField label="ID Proof Upload" uid={user.uid} folder="kyc_docs" fieldKey="id_proof" value={docs.idProofUrl} onChange={(u) => setDocUrl("idProofUrl", u)} required={!docsOptional} />
            </>
          ) : null}

          {/* EMPLOYEE / TRAINER KYC FIELDS */}
          {role === "employee" ? (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-1"><Label>Full Name *</Label><Input required value={String(kyc.fullName || "")} onChange={(e) => setField("fullName", e.target.value)} /></div>
                <div className="space-y-1"><Label>Role / Expertise *</Label><Input required value={String(kyc.roleExpertise || "")} onChange={(e) => setField("roleExpertise", e.target.value)} /></div>
                <div className="space-y-1"><Label>Emergency Contact *</Label><Input required value={String(kyc.emergencyContact || "")} onChange={(e) => setField("emergencyContact", e.target.value)} /></div>
                <div className="space-y-1"><Label>Mobile *</Label><Input required value={String(kyc.mobile || "")} onChange={(e) => setField("mobile", e.target.value)} /></div>
                <div className="space-y-1"><Label>WhatsApp *</Label><Input required value={String(kyc.whatsapp || "")} onChange={(e) => setField("whatsapp", e.target.value)} /></div>
                <div className="space-y-1"><Label>UPI ID *</Label><Input required value={String(kyc.upiId || "")} onChange={(e) => setField("upiId", e.target.value)} /></div>
                <div className="space-y-1"><Label>Bank Account Number *</Label><Input required value={String(kyc.bankAccountNumber || "")} onChange={(e) => setField("bankAccountNumber", e.target.value)} /></div>
                <div className="space-y-1"><Label>IFSC Code *</Label><Input required value={String(kyc.ifsc || "")} onChange={(e) => setField("ifsc", e.target.value.toUpperCase())} /></div>
              </div>
              <div className="space-y-1"><Label>Full Address *</Label><Textarea required value={String(kyc.address || "")} onChange={(e) => setField("address", e.target.value)} /></div>
              <div className="grid gap-4 sm:grid-cols-2">
                <FileUploadField label="Aadhaar Card" uid={user.uid} folder="kyc_docs" fieldKey="aadhaar" value={docs.aadhaarFrontUrl} onChange={(u) => setDocUrl("aadhaarFrontUrl", u)} required={!docsOptional} />
                <FileUploadField label="PAN Card" uid={user.uid} folder="kyc_docs" fieldKey="pan" value={docs.panCardUrl} onChange={(u) => setDocUrl("panCardUrl", u)} required={!docsOptional} />
                <FileUploadField label="Resume (PDF)" uid={user.uid} folder="kyc_docs" fieldKey="resume" value={docs.resumeUrl} onChange={(u) => setDocUrl("resumeUrl", u)} required={!docsOptional} />
                <FileUploadField label="Qualification Certificate" uid={user.uid} folder="kyc_docs" fieldKey="qualification" value={docs.qualificationCertUrl} onChange={(u) => setDocUrl("qualificationCertUrl", u)} required={!docsOptional} />
              </div>
            </>
          ) : null}

          {/* REFERRAL PARTNER KYC FIELDS */}
          {role === "partner" ? (
            <>
              <div className="grid gap-4 md:grid-cols-3">
                <div className="space-y-1"><Label>Full Name *</Label><Input required value={String(kyc.fullName || "")} onChange={(e) => setField("fullName", e.target.value)} /></div>
                <div className="space-y-1"><Label>Mobile *</Label><Input required value={String(kyc.mobile || "")} onChange={(e) => setField("mobile", e.target.value)} /></div>
                <div className="space-y-1"><Label>WhatsApp *</Label><Input required value={String(kyc.whatsapp || "")} onChange={(e) => setField("whatsapp", e.target.value)} /></div>
                <div className="space-y-1"><Label>City *</Label><Input required value={String(kyc.city || "")} onChange={(e) => setField("city", e.target.value)} /></div>
                <div className="space-y-1">
                  <Label>Primary Network *</Label>
                  <select className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm" value={String(kyc.primaryNetwork || "College")} onChange={(e) => setField("primaryNetwork", e.target.value)}>
                    <option>College</option>
                    <option>Corporate</option>
                    <option>Social</option>
                    <option>Freelancer / Agency</option>
                    <option>Other</option>
                  </select>
                </div>
                <div className="space-y-1"><Label>UPI ID for Payouts *</Label><Input required value={String(kyc.upiId || "")} onChange={(e) => setField("upiId", e.target.value)} /></div>
                <div className="space-y-1"><Label>Bank Account Name *</Label><Input required value={String(kyc.bankAccountName || "")} onChange={(e) => setField("bankAccountName", e.target.value)} /></div>
                <div className="space-y-1"><Label>Bank Account Number *</Label><Input required value={String(kyc.bankAccountNumber || "")} onChange={(e) => setField("bankAccountNumber", e.target.value)} /></div>
                <div className="space-y-1"><Label>IFSC Code *</Label><Input required value={String(kyc.ifsc || "")} onChange={(e) => setField("ifsc", e.target.value.toUpperCase())} /></div>
              </div>
              <FileUploadField label="PAN / Aadhaar Upload" uid={user.uid} folder="kyc_docs" fieldKey="partner_id" value={docs.idProofUrl} onChange={(u) => setDocUrl("idProofUrl", u)} required={!docsOptional} />
            </>
          ) : null}

          {/* DOCUMENT WAIVER REQUEST (Applies to ALL 5 roles when docs are compulsory) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 space-y-2.5 text-xs">
            {docsOptional ? (
              <div className="flex items-center gap-2 text-emerald-800 font-semibold">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                Admin approved your document waiver — KYC document uploads are now optional for your account. You can submit this form now and upload documents later.
              </div>
            ) : waiverStatus === "pending" ? (
              <div className="flex flex-wrap items-center justify-between gap-2 text-amber-900">
                <span className="inline-flex items-center gap-2 font-semibold">
                  <Clock className="h-4 w-4 text-amber-600 shrink-0" />
                  Document waiver request is pending Admin approval ({user.kycDocsWaiverReason || "requested"}).
                </span>
                <Button type="button" size="sm" variant="outline" onClick={onRefresh}>
                  Refresh Status
                </Button>
              </div>
            ) : (
              <>
                <p className="font-semibold text-slate-800">
                  Unable to upload compulsory documents right now?
                </p>
                <p className="text-slate-600">
                  Send a quick request to Admin to remove the compulsory status so you can submit
                  this form immediately and share documents later.
                  {waiverStatus === "rejected" ? (
                    <span className="ml-1 text-rose-600 font-medium">(Previous request was rejected — you may request again.)</span>
                  ) : null}
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Input
                    value={waiverReason}
                    onChange={(e) => setWaiverReason(e.target.value)}
                    placeholder="Reason (e.g., will bring Aadhaar & marksheet tomorrow at office)"
                    className="flex-1 text-xs"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={requestingWaiver}
                    onClick={() => void handleRequestDocWaiver()}
                  >
                    {requestingWaiver ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
                    Request Optional Status
                  </Button>
                </div>
              </>
            )}
          </div>

          {/* MANDATORY BOOKING FEE PAYMENT SECTION (Editable by Admin) */}
          {bookingFeeRequired > 0 ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-emerald-950 flex items-center gap-1.5">
                    <IndianRupee className="h-4 w-4 text-emerald-700" />
                    Seat / Onboarding Booking Fee Required Before Submission
                  </h4>
                  <p className="text-xs text-emerald-900/80 mt-0.5">
                    Pay via UPI/Bank Transfer (attach UTR or screenshot) OR select <strong>Cash</strong> (Admin approves after receiving cash).
                  </p>
                </div>
                <Badge variant="emerald" className="text-sm px-3 py-1">
                  {formatINR(bookingFeeRequired)}
                </Badge>
              </div>

              <div className="rounded-xl bg-white border border-emerald-200 p-3 text-xs flex flex-wrap justify-between gap-2">
                <span>
                  UPI: <strong className="font-mono text-emerald-700">{settings.bankDetails.upiId}</strong>
                </span>
                <span>
                  Bank: <strong>{settings.bankDetails.bankName}</strong>{" "}
                  {settings.bankDetails.accountNumber ? `(${settings.bankDetails.accountNumber} · ${settings.bankDetails.ifsc})` : ""}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1">
                  <Label>Payment Mode *</Label>
                  <select
                    value={bookingPay.paymentMode}
                    onChange={(e) =>
                      setBookingPay({ ...bookingPay, paymentMode: e.target.value as PaymentMode })
                    }
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    <option value="upi">UPI (GPay / PhonePe / Paytm)</option>
                    <option value="imps">IMPS Transfer</option>
                    <option value="neft">NEFT / RTGS Transfer</option>
                    <option value="cash">Cash (Admin will approve after receipt)</option>
                  </select>
                </div>
                {bookingPay.paymentMode !== "cash" ? (
                  <div className="space-y-1">
                    <Label>Transaction ID / UTR (or upload screenshot below)</Label>
                    <Input
                      placeholder="e.g., 436281920384"
                      value={bookingPay.transactionId}
                      onChange={(e) =>
                        setBookingPay({ ...bookingPay, transactionId: e.target.value })
                      }
                    />
                  </div>
                ) : null}
              </div>

              {bookingPay.paymentMode !== "cash" ? (
                <FileUploadField
                  label="Booking Fee Payment Screenshot"
                  uid={user.uid}
                  folder="payment_proofs"
                  fieldKey="booking_fee"
                  value={bookingPay.screenshotUrl}
                  onChange={(url) => setBookingPay({ ...bookingPay, screenshotUrl: url })}
                />
              ) : (
                <p className="text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2.5">
                  Cash selected — you can submit now. Admin will approve your booking fee after confirming cash receipt.
                </p>
              )}

              <div className="space-y-1">
                <Label>Payment Remarks (Optional)</Label>
                <Input
                  placeholder="Optional note (e.g. paid from father's UPI / handed cash at Thane office)"
                  value={bookingPay.remarks}
                  onChange={(e) => setBookingPay({ ...bookingPay, remarks: e.target.value })}
                />
              </div>
            </div>
          ) : null}

          <label className="flex items-start gap-2.5 text-xs text-slate-700 cursor-pointer rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <input
              type="checkbox"
              required
              checked={Boolean(kyc.declarationAccepted)}
              onChange={(e) => setField("declarationAccepted", e.target.checked)}
              className="mt-0.5 accent-indigo-600"
            />
            <span>
              I declare that all submitted personal, academic/business, and payment details are true
              and accurate. I agree to Dubey IT Group&apos;s verification policies and Non-GST
              invoicing terms.
            </span>
          </label>

          <Button type="submit" size="lg" disabled={submitting} className="w-full h-12">
            {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
            {bookingFeeRequired > 0
              ? `Submit KYC & Booking Fee (${formatINR(bookingFeeRequired)})`
              : "Submit Onboarding & KYC Form"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
