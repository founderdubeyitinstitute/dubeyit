"use client";

import React, { useState } from "react";
import {
  UserPlus,
  IndianRupee,
  Send,
  Download,
  ShieldCheck,
  Users,
  BookOpen,
  Receipt,
  LayoutDashboard,
  FileDown,
  Globe,
  Sliders,
  Handshake,
} from "lucide-react";
import { PortalShell } from "@/components/portal/portal-shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { BillingPlanManager } from "@/components/admin/billing-plan-manager";
import { SyllabusDownloadsPanel } from "@/components/admin/syllabus-downloads-panel";
import { SiteCmsManager } from "@/components/admin/site-cms-manager";
import { ReferralManager } from "@/components/admin/referral-manager";
import { DEMO_PAYMENTS, DEMO_STUDENTS } from "@/data/demo-portal";
import { SEEDED_COURSES } from "@/data/courses";
import { formatDateIN, formatINR, cn } from "@/lib/utils";
import type { PaymentRecord } from "@/types";

type AdminTab = "overview" | "billing" | "referrals" | "syllabus" | "cms";

export default function AdminDashboardPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<AdminTab>("overview");
  const [payments, setPayments] = useState<PaymentRecord[]>(DEMO_PAYMENTS);
  const [sendingReport, setSendingReport] = useState<string | null>(null);

  const [manualPay, setManualPay] = useState({
    payerName: "Rohan Patil",
    payerEmail: "rohan.student@demo.local",
    itemTitle: "Admission Fee — AI/ML Mastery",
    amount: "2000",
    totalFee: "45000",
    method: "upi_manual" as "upi_manual" | "cash" | "bank_transfer",
  });

  const [newUser, setNewUser] = useState({
    displayName: "",
    email: "",
    password: "",
    role: "employee" as "employee" | "student" | "client" | "admin",
  });

  const totalCollected = payments.reduce((sum, p) => sum + p.amount, 0);

  function recordManualPayment(e: React.FormEvent) {
    e.preventDefault();
    const amt = Number(manualPay.amount) || 0;
    const tot = Number(manualPay.totalFee) || amt;
    const receiptNo = `DIT-${new Date().getFullYear()}-${String(150 + payments.length).padStart(4, "0")}`;
    const record: PaymentRecord = {
      id: `pay-man-${Date.now()}`,
      receiptNumber: receiptNo,
      uid: "manual-entry",
      payerName: manualPay.payerName,
      payerEmail: manualPay.payerEmail,
      purposeType: "course_fee",
      itemTitle: manualPay.itemTitle,
      amount: amt,
      totalFee: tot,
      balanceRemaining: Math.max(0, tot - amt),
      method: manualPay.method,
      status: "paid",
      notes: "Manual offline/UPI entry logged by Admin",
      createdAt: new Date().toISOString(),
    };
    setPayments((prev) => [record, ...prev]);
    toast({
      title: `Receipt ${receiptNo} generated!`,
      description: `Recorded ${formatINR(amt)} via ${manualPay.method.replace("_", " ").toUpperCase()}.`,
      kind: "success",
    });
  }

  async function handleProvisionUser(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newUser),
      });
      const data = await res.json();
      toast({
        title: res.ok ? "User & Custom Claim Provisioned" : "Provisioning Preview",
        description: data.message || data.error || "Configure Firebase Admin SDK for live user creation.",
        kind: res.ok ? "success" : "info",
      });
      if (res.ok) setNewUser({ displayName: "", email: "", password: "", role: "employee" });
    } catch {
      toast({ title: "Could not reach user provisioning API", kind: "error" });
    }
  }

  async function triggerParentReport(student: (typeof DEMO_STUDENTS)[number]) {
    setSendingReport(student.uid);
    try {
      const res = await fetch("/api/cron/weekly-parent-report", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentUid: student.uid,
          studentName: student.name,
          parentName: student.parentName,
          parentEmail: student.parentEmail,
          parentWhatsapp: student.parentWhatsapp,
          courseTitle: student.courseTitle,
          attendancePct: 88,
          topicsCovered: ["RAG Chunking & Vector DB", "LLM Structured Outputs"],
          pendingFee: student.totalFee - student.paidFee,
        }),
      });
      const data = await res.json();
      toast({
        title: `Weekly Report Triggered for ${student.parentName}`,
        description: data.message || "Email (Resend) & WhatsApp Cloud API dispatched.",
        kind: "success",
      });
    } catch {
      toast({ title: "Error sending report", kind: "error" });
    } finally {
      setSendingReport(null);
    }
  }

  return (
    <PortalShell
      role="admin"
      title="Founder / Admin Command Center"
      subtitle="Full RBAC control · Custom billing plans, syllabus download leads, live Site CMS & finance hub"
    >
      {/* Top-Level Admin Tab Navigation */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        {[
          { id: "overview" as AdminTab, label: "Overview & Finance", icon: LayoutDashboard },
          { id: "billing" as AdminTab, label: "Billing & Fee Plans", icon: Sliders },
          { id: "referrals" as AdminTab, label: "Referrals & Payouts", icon: Handshake },
          { id: "syllabus" as AdminTab, label: "Syllabus Leads", icon: FileDown },
          { id: "cms" as AdminTab, label: "Site Super-CMS", icon: Globe },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs sm:text-sm font-semibold transition-all",
                activeTab === t.id
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <Icon className="h-4 w-4" />
              {t.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: Overview & Finance */}
      {activeTab === "overview" ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500">Collected Revenue</p>
                  <p className="text-2xl font-bold text-emerald-700 mt-1">{formatINR(totalCollected)}</p>
                </div>
                <IndianRupee className="h-8 w-8 text-emerald-100 fill-emerald-600/20" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500">Active Courses</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{SEEDED_COURSES.length}</p>
                </div>
                <BookOpen className="h-8 w-8 text-indigo-600/30" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500">Active Cohort Students</p>
                  <p className="text-2xl font-bold text-slate-900 mt-1">{DEMO_STUDENTS.length}</p>
                </div>
                <Users className="h-8 w-8 text-cyan-600/30" />
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5 flex items-center justify-between">
                <div>
                  <p className="text-xs text-slate-500">Security Posture</p>
                  <p className="text-sm font-bold text-emerald-700 mt-1">RBAC + Rules Active</p>
                </div>
                <ShieldCheck className="h-8 w-8 text-emerald-600/40" />
              </CardContent>
            </Card>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-6">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <Receipt className="h-5 w-5 text-emerald-600" />
                  <CardTitle>Record Manual UPI / Cash Payment</CardTitle>
                </div>
                <CardDescription>
                  Log offline deposits and instantly issue an official Non-GST PDF receipt.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={recordManualPayment} className="space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Payer Name</Label>
                      <Input
                        required
                        value={manualPay.payerName}
                        onChange={(e) => setManualPay({ ...manualPay, payerName: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Payer Email</Label>
                      <Input
                        type="email"
                        required
                        value={manualPay.payerEmail}
                        onChange={(e) => setManualPay({ ...manualPay, payerEmail: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="space-y-1">
                    <Label>Description / Purpose</Label>
                    <Input
                      required
                      value={manualPay.itemTitle}
                      onChange={(e) => setManualPay({ ...manualPay, itemTitle: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="space-y-1">
                      <Label>Paid (₹)</Label>
                      <Input
                        type="number"
                        required
                        value={manualPay.amount}
                        onChange={(e) => setManualPay({ ...manualPay, amount: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Total Fee (₹)</Label>
                      <Input
                        type="number"
                        required
                        value={manualPay.totalFee}
                        onChange={(e) => setManualPay({ ...manualPay, totalFee: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Method</Label>
                      <select
                        value={manualPay.method}
                        onChange={(e) =>
                          setManualPay({
                            ...manualPay,
                            method: e.target.value as "upi_manual" | "cash" | "bank_transfer",
                          })
                        }
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-2 text-xs"
                      >
                        <option value="upi_manual">UPI Manual</option>
                        <option value="cash">Cash</option>
                        <option value="bank_transfer">Bank Transfer</option>
                      </select>
                    </div>
                  </div>
                  <Button type="submit" variant="emerald" className="w-full">
                    Generate Official Receipt &amp; Save
                  </Button>
                </form>
              </CardContent>
            </Card>

            <Card className="lg:col-span-6">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <UserPlus className="h-5 w-5 text-indigo-600" />
                  <CardTitle>Provision User &amp; Custom Claim Role</CardTitle>
                </div>
                <CardDescription>
                  Creates Firebase Auth credentials + sets tamper-proof Custom Claim role server-side.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleProvisionUser} className="space-y-3">
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Full Name</Label>
                      <Input
                        required
                        placeholder="Faculty / Staff name"
                        value={newUser.displayName}
                        onChange={(e) => setNewUser({ ...newUser, displayName: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Assigned Role</Label>
                      <select
                        value={newUser.role}
                        onChange={(e) =>
                          setNewUser({
                            ...newUser,
                            role: e.target.value as "employee" | "student" | "client" | "admin",
                          })
                        }
                        className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                      >
                        <option value="employee">Teacher / Employee</option>
                        <option value="student">Student</option>
                        <option value="client">Client</option>
                        <option value="admin">Admin</option>
                      </select>
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <Label>Email</Label>
                      <Input
                        type="email"
                        required
                        placeholder="trainer@dubeyitgroup.in"
                        value={newUser.email}
                        onChange={(e) => setNewUser({ ...newUser, email: e.target.value })}
                      />
                    </div>
                    <div className="space-y-1">
                      <Label>Temp Password (min 8)</Label>
                      <Input
                        type="password"
                        required
                        minLength={8}
                        placeholder="••••••••"
                        value={newUser.password}
                        onChange={(e) => setNewUser({ ...newUser, password: e.target.value })}
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full">
                    Create Account &amp; Assign Role
                  </Button>
                </form>
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Parent Notification Center (Sunday 7:00 PM IST Cron)</CardTitle>
              <CardDescription>
                Automated Cloud Function runs every Sunday at 19:00 IST. Trigger manual Email + WhatsApp updates below.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {DEMO_STUDENTS.map((s) => (
                <div
                  key={s.uid}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs"
                >
                  <div>
                    <p className="font-bold text-slate-900 text-sm">
                      {s.name}{" "}
                      <span className="font-normal text-slate-500">· Parent: {s.parentName}</span>
                    </p>
                    <p className="text-slate-600 mt-0.5">
                      {s.parentEmail} · {s.parentWhatsapp} · Due:{" "}
                      <strong className="text-amber-700">{formatINR(s.totalFee - s.paidFee)}</strong>
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={sendingReport === s.uid}
                    onClick={() => triggerParentReport(s)}
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sendingReport === s.uid ? "Sending..." : "Send Weekly Report"}
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Immutable Transaction Ledger</CardTitle>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 text-slate-500 uppercase">
                  <tr>
                    <th className="py-2.5 pr-4">Receipt #</th>
                    <th className="py-2.5 pr-4">Payer</th>
                    <th className="py-2.5 pr-4">Item</th>
                    <th className="py-2.5 pr-4">Method</th>
                    <th className="py-2.5 pr-4">Amount</th>
                    <th className="py-2.5 text-right">PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {payments.map((p) => (
                    <tr key={p.id}>
                      <td className="py-3 pr-4 font-mono font-semibold text-indigo-700">
                        {p.receiptNumber}
                      </td>
                      <td className="py-3 pr-4 font-medium text-slate-900">{p.payerName}</td>
                      <td className="py-3 pr-4 text-slate-600 max-w-xs truncate">{p.itemTitle}</td>
                      <td className="py-3 pr-4">
                        <Badge variant="slate">{p.method.replace("_", " ").toUpperCase()}</Badge>
                      </td>
                      <td className="py-3 pr-4 font-bold text-emerald-700">
                        {formatINR(p.amount)}
                        <span className="block text-[10px] font-normal text-slate-400">
                          {formatDateIN(p.createdAt)}
                        </span>
                      </td>
                      <td className="py-3 text-right">
                        <a
                          href={`/api/receipts/${p.receiptNumber}`}
                          className="inline-flex h-7 items-center gap-1 rounded border border-slate-300 px-2 hover:bg-slate-50"
                        >
                          <Download className="h-3 w-3" /> PDF
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {/* TAB 2: Custom Billing & Fee Plan Manager */}
      {activeTab === "billing" ? <BillingPlanManager /> : null}

      {/* TAB 3: Referral & Affiliate Partner Manager */}
      {activeTab === "referrals" ? <ReferralManager /> : null}

      {/* TAB 4: Auth-Gated Syllabus Download Leads */}
      {activeTab === "syllabus" ? <SyllabusDownloadsPanel /> : null}

      {/* TAB 5: Full Site-Wide Super-CMS */}
      {activeTab === "cms" ? <SiteCmsManager /> : null}
    </PortalShell>
  );
}
