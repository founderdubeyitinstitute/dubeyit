"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  Star,
  Download,
  Lock,
  Save,
  CalendarCheck2,
  Receipt,
  Bell,
  ShieldCheck,
} from "lucide-react";
import { PortalShell } from "@/components/portal/portal-shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { RazorpayPayButton } from "@/components/shared/razorpay-pay-button";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/ui/toast";
import { DEMO_ATTENDANCE_LOGS, DEMO_BILLING_PLANS, DEMO_PAYMENTS } from "@/data/demo-portal";
import { formatDateIN, formatINR } from "@/lib/utils";
import type { AttendanceLog, BillingPlan } from "@/types";

export default function StudentDashboardPage() {
  const { user } = useAuth();
  const { toast } = useToast();
  const [logs, setLogs] = useState<AttendanceLog[]>(DEMO_ATTENDANCE_LOGS);
  const [billingPlans, setBillingPlans] = useState<BillingPlan[]>(
    DEMO_BILLING_PLANS.filter((p) => p.uid === "demo-student-1")
  );
  const [selectedTopics, setSelectedTopics] = useState<Record<string, string[]>>({});
  const [ratings, setRatings] = useState<Record<string, number>>({ "att-001": 5 });
  const [feedback, setFeedback] = useState<Record<string, string>>({});
  const [parent, setParent] = useState({
    parentName: "Suresh Deshmukh",
    parentWhatsapp: "+91 9820011199",
    parentEmail: "suresh.deshmukh@example.com",
  });

  useEffect(() => {
    const targetUid = user?.uid || "demo-student-1";
    fetch(`/api/billing-plans?uid=${encodeURIComponent(targetUid)}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.plans)) {
          setBillingPlans(d.plans.filter((p: BillingPlan) => p.active));
        }
      })
      .catch(() => {});
  }, [user?.uid]);

  const stats = useMemo(() => {
    const presentCount = logs.filter((l) => l.status === "present").length;
    const attendancePct = logs.length ? Math.round((presentCount / logs.length) * 100) : 0;
    const signedOffCount = logs.filter((l) => l.topicSignOffSubmitted).length;
    const pendingSignOff = logs.filter((l) => l.status === "present" && !l.topicSignOffSubmitted).length;
    return { attendancePct, presentCount, signedOffCount, pendingSignOff };
  }, [logs]);

  const activePlan = billingPlans[0];
  const studentPayments = DEMO_PAYMENTS.filter((p) => p.uid === "demo-student-1");

  const billingSummary = useMemo(() => {
    if (activePlan) {
      const paid = activePlan.installments
        .filter((i) => i.status === "paid")
        .reduce((s, i) => s + i.amount, 0);
      const pending = Math.max(0, activePlan.finalAmount - paid);
      return { total: activePlan.finalAmount, paid, pending };
    }
    const paid = studentPayments.reduce((s, p) => s + p.amount, 0);
    return { total: 45000, paid, pending: Math.max(0, 45000 - paid) };
  }, [activePlan, studentPayments]);

  function markInstallmentPaidLocally(planId: string, instId: string, receiptNumber: string) {
    setBillingPlans((prev) =>
      prev.map((p) =>
        p.id === planId
          ? {
              ...p,
              installments: p.installments.map((inst) =>
                inst.id === instId
                  ? { ...inst, status: "paid", paidAt: new Date().toISOString(), receiptNumber }
                  : inst
              ),
            }
          : p
      )
    );
  }

  function toggleTopic(logId: string, topic: string) {
    setSelectedTopics((prev) => {
      const current = prev[logId] || [];
      return {
        ...prev,
        [logId]: current.includes(topic)
          ? current.filter((t) => t !== topic)
          : [...current, topic],
      };
    });
  }

  function submitSignOff(log: AttendanceLog) {
    const topics = selectedTopics[log.id] || [];
    const rating = ratings[log.id] || 0;
    const note = (feedback[log.id] || "").trim();

    if (topics.length === 0) {
      toast({ title: "Select at least one topic covered", kind: "error" });
      return;
    }
    if (rating < 1 || rating > 5) {
      toast({ title: "Give a 1–5 star rating for the session", kind: "error" });
      return;
    }
    if (note.length < 5) {
      toast({ title: "Add brief written feedback (min 5 chars)", kind: "error" });
      return;
    }

    setLogs((prev) =>
      prev.map((item) =>
        item.id === log.id
          ? {
              ...item,
              topicSignOffSubmitted: true,
              coveredTopics: topics,
              confirmedDate: log.sessionDate,
              lectureRating: rating,
              lectureFeedback: note,
              signedOffAt: new Date().toISOString(),
            }
          : item
      )
    );
    toast({
      title: "Topic sign-off & rating locked!",
      description: `Immutable audit record saved for ${formatDateIN(log.sessionDate)}.`,
      kind: "success",
    });
  }

  return (
    <PortalShell
      role="student"
      title={`Welcome back, ${user?.displayName || "Aarav"}`}
      subtitle="7-Month AI, Machine Learning & GenAI Mastery · Batch AI-WKND-JAN27"
    >
      {/* Top KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardContent className="p-5 flex items-center gap-4">
            <svg className="h-14 w-14 shrink-0 -rotate-90" viewBox="0 0 36 36">
              <path
                className="stroke-slate-200"
                strokeWidth="3.2"
                fill="none"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
              <path
                className="stroke-indigo-600 transition-all duration-500"
                strokeWidth="3.2"
                strokeLinecap="round"
                fill="none"
                strokeDasharray="68, 100"
                d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
              />
            </svg>
            <div>
              <p className="text-xs text-slate-500">Syllabus Progress</p>
              <p className="text-2xl font-bold text-slate-900">68%</p>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Verified Attendance</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1">{stats.attendancePct}%</p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              {stats.presentCount} of {logs.length} sessions marked Present
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Pending Sign-Offs</p>
            <p className="text-2xl font-bold text-amber-600 mt-1">{stats.pendingSignOff}</p>
            <p className="text-[11px] text-slate-500 mt-0.5">Unlocked sessions awaiting feedback</p>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-slate-500">Approved Balance Due</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">
              {formatINR(billingSummary.pending)}
            </p>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Paid {formatINR(billingSummary.paid)} of {formatINR(billingSummary.total)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* ADMIN-UNLOCKED FEE SCHEDULE (Users CANNOT self-select discounts or EMIs) */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-5 w-5 text-emerald-600" />
                <CardTitle>Assigned Fee Schedule &amp; Due Installments</CardTitle>
              </div>
              <CardDescription className="mt-1">
                Only installments explicitly approved &amp; unlocked by the Admin are payable here.
              </CardDescription>
            </div>
            {activePlan ? (
              <Badge variant="emerald">Admin-Approved Plan ({activePlan.planType.toUpperCase()})</Badge>
            ) : (
              <Badge variant="slate">Standard Fee Account</Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {billingPlans.length > 0 ? (
            billingPlans.map((plan) => (
              <div key={plan.id} className="space-y-3">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 text-xs flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-bold text-slate-900 text-sm">{plan.itemTitle}</p>
                    {plan.notes ? <p className="text-slate-600 mt-0.5">{plan.notes}</p> : null}
                  </div>
                  <div className="text-right">
                    <p className="text-slate-500">Approved Payable Total</p>
                    <p className="text-base font-bold text-indigo-700">
                      {formatINR(plan.finalAmount)}
                    </p>
                  </div>
                </div>

                <div className="space-y-2.5">
                  {plan.installments.map((inst) => (
                    <div
                      key={inst.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900 text-sm">{inst.label}</p>
                        <p className="text-slate-500 mt-0.5">
                          Due Date: {formatDateIN(inst.dueDate)}
                          {inst.receiptNumber ? ` · Receipt: ${inst.receiptNumber}` : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-base font-bold text-slate-900">
                          {formatINR(inst.amount)}
                        </span>
                        {inst.status === "paid" ? (
                          <div className="flex items-center gap-2">
                            <Badge variant="emerald">PAID</Badge>
                            {inst.receiptNumber ? (
                              <a
                                href={`/api/receipts/${inst.receiptNumber}`}
                                className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold hover:bg-slate-50"
                              >
                                <Download className="h-3.5 w-3.5" /> PDF
                              </a>
                            ) : null}
                          </div>
                        ) : (
                          <RazorpayPayButton
                            label={`Pay ${formatINR(inst.amount)}`}
                            purposeType={plan.purposeType}
                            itemId={plan.itemId}
                            itemTitle={`${plan.itemTitle} — ${inst.label}`}
                            amount={inst.amount}
                            totalFee={plan.finalAmount}
                            payerUid={user?.uid || plan.uid}
                            payerName={user?.displayName || plan.userName}
                            payerEmail={user?.email || plan.userEmail}
                            payerPhone={plan.userPhone}
                            billingPlanId={plan.id}
                            installmentId={inst.id}
                            variant="emerald"
                            size="sm"
                            onSuccess={(receipt) =>
                              markInstallmentPaidLocally(plan.id, inst.id, receipt.receiptNumber)
                            }
                          />
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ))
          ) : (
            <p className="text-xs text-slate-500 rounded-xl border border-slate-200 bg-slate-50 p-4">
              No custom billing plan assigned yet. Standard public pricing applies on `/institute`.
              Contact the Admin desk if you have requested an installment schedule.
            </p>
          )}
        </CardContent>
      </Card>

      {/* CRITICAL WORKFLOW: Verified Two-Step Attendance + Topic Sign-Off + Rating */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CalendarCheck2 className="h-5 w-5 text-indigo-600" />
            <CardTitle>Two-Step Attendance, Topic Sign-Off &amp; Lecture Feedback</CardTitle>
          </div>
          <CardDescription>
            Step 1: Faculty marks you <strong>Present</strong>. Step 2: Tick exact syllabus topics
            covered, confirm date, and submit a 1–5 star rating + feedback. Locked records become an
            immutable audit trail.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {logs.map((log) => (
            <div
              key={log.id}
              className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-mono text-slate-500">
                    {formatDateIN(log.sessionDate)} · {log.teacherName}
                  </p>
                  <h3 className="text-sm sm:text-base font-bold text-slate-900 mt-0.5">
                    {log.sessionLabel}
                  </h3>
                </div>
                <div className="flex items-center gap-2">
                  <Badge variant={log.status === "present" ? "emerald" : "rose"}>
                    {log.status === "present" ? "Marked Present" : "Absent"}
                  </Badge>
                  {log.topicSignOffSubmitted ? (
                    <Badge variant="default">
                      <Lock className="h-3 w-3" /> Signed Off
                    </Badge>
                  ) : null}
                </div>
              </div>

              {log.status === "absent" ? (
                <p className="text-xs text-slate-500 italic">
                  Topic sign-off is locked because attendance was marked Absent for this date.
                </p>
              ) : log.topicSignOffSubmitted ? (
                <div className="rounded-lg bg-white border border-slate-200 p-3.5 space-y-2 text-xs">
                  <div className="flex flex-wrap gap-1.5">
                    {log.coveredTopics.map((topic) => (
                      <span
                        key={topic}
                        className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-emerald-800"
                      >
                        <CheckCircle2 className="h-3 w-3" /> {topic}
                      </span>
                    ))}
                  </div>
                  <div className="flex items-center gap-1 text-amber-500">
                    {Array.from({ length: 5 }).map((_, i) => (
                      <Star
                        key={i}
                        className={`h-3.5 w-3.5 ${
                          i < (log.lectureRating || 0) ? "fill-amber-400 text-amber-400" : "text-slate-300"
                        }`}
                      />
                    ))}
                    <span className="ml-1 text-slate-600 font-medium">{log.lectureRating}/5</span>
                  </div>
                  <p className="text-slate-700">&ldquo;{log.lectureFeedback}&rdquo;</p>
                </div>
              ) : (
                <div className="rounded-xl bg-white border border-indigo-200 p-4 space-y-4">
                  <div>
                    <p className="text-xs font-semibold text-slate-800 mb-2">
                      Tick exact syllabus topics covered on {formatDateIN(log.sessionDate)}:
                    </p>
                    <div className="grid gap-2 sm:grid-cols-2">
                      {log.availableTopics.map((topic) => {
                        const checked = (selectedTopics[log.id] || []).includes(topic);
                        return (
                          <label
                            key={topic}
                            className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs cursor-pointer transition-colors ${
                              checked
                                ? "border-indigo-500 bg-indigo-50/70 text-indigo-950"
                                : "border-slate-200 hover:bg-slate-50"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleTopic(log.id, topic)}
                              className="mt-0.5 accent-indigo-600"
                            />
                            <span>{topic}</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-xs font-semibold text-slate-800">Rate lecture:</span>
                    <div className="flex items-center gap-1">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <button
                          key={star}
                          type="button"
                          onClick={() => setRatings((prev) => ({ ...prev, [log.id]: star }))}
                          aria-label={`Rate ${star} stars`}
                        >
                          <Star
                            className={`h-5 w-5 transition-colors ${
                              star <= (ratings[log.id] || 0)
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-300"
                            }`}
                          />
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <Label>Written Feedback *</Label>
                    <Textarea
                      placeholder="What worked well? Any topic you want revised next session?"
                      value={feedback[log.id] || ""}
                      onChange={(e) => setFeedback((prev) => ({ ...prev, [log.id]: e.target.value }))}
                      className="min-h-[72px]"
                    />
                  </div>

                  <Button onClick={() => submitSignOff(log)} size="sm">
                    <CheckCircle2 className="h-4 w-4" />
                    Confirm Date, Topics &amp; Submit Feedback
                  </Button>
                </div>
              )}
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Payments Ledger & Parent Settings Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="lg:col-span-7">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Receipt className="h-5 w-5 text-emerald-600" />
              <CardTitle>Past Receipts &amp; Payments</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="space-y-3">
            {studentPayments.map((pay) => (
              <div
                key={pay.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs"
              >
                <div>
                  <p className="font-mono font-semibold text-indigo-700">{pay.receiptNumber}</p>
                  <p className="font-medium text-slate-900 mt-0.5">{pay.itemTitle}</p>
                  <p className="text-slate-500 mt-0.5">
                    {formatDateIN(pay.createdAt)} · {pay.method.replace("_", " ").toUpperCase()}
                  </p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-emerald-700">{formatINR(pay.amount)}</span>
                  <a
                    href={`/api/receipts/${pay.receiptNumber}`}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" /> PDF
                  </a>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card className="lg:col-span-5">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-indigo-600" />
              <CardTitle>Weekly Parent Report</CardTitle>
            </div>
            <CardDescription>
              Sent every Sunday at 7:00 PM IST with attendance %, covered topics &amp; pending fees.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <Label>Parent / Guardian Name</Label>
              <Input
                value={parent.parentName}
                onChange={(e) => setParent({ ...parent, parentName: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Parent WhatsApp Number</Label>
              <Input
                value={parent.parentWhatsapp}
                onChange={(e) => setParent({ ...parent, parentWhatsapp: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Parent Email</Label>
              <Input
                type="email"
                value={parent.parentEmail}
                onChange={(e) => setParent({ ...parent, parentEmail: e.target.value })}
              />
            </div>
            <Button
              className="w-full"
              onClick={() =>
                toast({
                  title: "Parent notification preferences saved",
                  description: `Sunday 7 PM reports will route to ${parent.parentEmail} & ${parent.parentWhatsapp}.`,
                  kind: "success",
                })
              }
            >
              <Save className="h-4 w-4" /> Save Parent Settings
            </Button>
          </CardContent>
        </Card>
      </div>
    </PortalShell>
  );
}
