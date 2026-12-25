"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, FileText, Download, ExternalLink, Clock, ShieldCheck } from "lucide-react";
import { PortalShell } from "@/components/portal/portal-shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RazorpayPayButton } from "@/components/shared/razorpay-pay-button";
import { useAuth } from "@/components/providers/auth-provider";
import { DEMO_BILLING_PLANS, DEMO_CLIENT_PROJECTS, DEMO_PAYMENTS } from "@/data/demo-portal";
import { formatDateIN, formatINR } from "@/lib/utils";
import type { BillingPlan, ProjectStage } from "@/types";

const STAGES: ProjectStage[] = [
  "Requirement Confirmed",
  "In Development / Hardware Assembly",
  "Testing & QA",
  "Delivered",
];

export default function ClientDashboardPage() {
  const { user } = useAuth();
  const [billingPlans, setBillingPlans] = useState<BillingPlan[]>(
    DEMO_BILLING_PLANS.filter((p) => p.uid === "demo-client-1")
  );

  useEffect(() => {
    const targetUid = user?.uid || "demo-client-1";
    fetch(`/api/billing-plans?uid=${encodeURIComponent(targetUid)}`, { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.plans)) {
          setBillingPlans(d.plans.filter((p: BillingPlan) => p.active));
        }
      })
      .catch(() => {});
  }, [user?.uid]);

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

  const clientInvoices = DEMO_PAYMENTS.filter((p) => p.uid === "demo-client-1");

  return (
    <PortalShell
      role="client"
      title="Client Order & Project Tracker"
      subtitle={`${user?.displayName || "Apex Precision Works"} · Real-time build milestones, Admin-approved billing & Non-GST invoices`}
    >
      <div className="space-y-6">
        {/* Admin-Approved Milestone / Installment Billing Plans */}
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-blue-600" />
              <CardTitle>Approved Payment Milestones &amp; Dues</CardTitle>
            </div>
            <CardDescription>
              Pay only the exact invoice milestones unlocked by the Admin desk. Every verified
              payment generates a downloadable Non-GST PDF invoice.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {billingPlans.length > 0 ? (
              billingPlans.map((plan) => (
                <div key={plan.id} className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-blue-50/60 border border-blue-200 px-4 py-3 text-xs">
                    <div>
                      <p className="font-bold text-slate-900 text-sm">{plan.itemTitle}</p>
                      {plan.notes ? <p className="text-slate-600 mt-0.5">{plan.notes}</p> : null}
                    </div>
                    <Badge variant="blue">Total: {formatINR(plan.finalAmount)}</Badge>
                  </div>

                  {plan.installments.map((inst) => (
                    <div
                      key={inst.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs"
                    >
                      <div>
                        <p className="font-bold text-slate-900 text-sm">{inst.label}</p>
                        <p className="text-slate-500 mt-0.5">
                          Due: {formatDateIN(inst.dueDate)}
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
                            variant="cobalt"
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
              ))
            ) : (
              <p className="text-xs text-slate-500">
                No active milestone billing plans assigned yet.
              </p>
            )}
          </CardContent>
        </Card>

        {DEMO_CLIENT_PROJECTS.map((project) => {
          const activeIndex = STAGES.indexOf(project.currentStage);
          const remaining = Math.max(0, project.totalAmount - project.paidAmount);

          return (
            <Card key={project.id}>
              <CardHeader>
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="font-mono text-xs font-semibold text-blue-700">
                        {project.orderNumber}
                      </span>
                      <Badge variant="blue">{project.type.toUpperCase()}</Badge>
                    </div>
                    <CardTitle>{project.title}</CardTitle>
                    <CardDescription className="mt-1">{project.summary}</CardDescription>
                  </div>
                  <div className="text-right text-xs">
                    <p className="text-slate-500">Target Delivery</p>
                    <p className="font-semibold text-slate-900 inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-blue-600" />
                      {formatDateIN(project.dueDate)}
                    </p>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="space-y-6">
                {/* Visual Pipeline Stepper */}
                <div className="grid gap-3 sm:grid-cols-4">
                  {STAGES.map((stage, idx) => {
                    const completed = idx <= activeIndex;
                    return (
                      <div
                        key={stage}
                        className={`rounded-xl border p-3 text-xs ${
                          completed
                            ? "border-blue-500 bg-blue-50/70 text-blue-950"
                            : "border-slate-200 bg-slate-50 text-slate-400"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-semibold mb-1">
                          <CheckCircle2
                            className={`h-4 w-4 ${completed ? "text-blue-600" : "text-slate-300"}`}
                          />
                          <span>Step {idx + 1}</span>
                        </div>
                        <p className="leading-snug">{stage}</p>
                      </div>
                    );
                  })}
                </div>

                {/* Deliverables + Status Notes */}
                <div className="grid gap-5 lg:grid-cols-2">
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Deliverables &amp; Shared Files
                    </h4>
                    {project.deliverables.map((d) => (
                      <div
                        key={d.name}
                        className="flex items-center justify-between rounded-lg border border-slate-200 bg-white px-3.5 py-2.5 text-xs"
                      >
                        <span className="inline-flex items-center gap-2 font-medium text-slate-800">
                          <FileText className="h-4 w-4 text-blue-600" />
                          {d.name}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">{d.type}</span>
                      </div>
                    ))}
                    {project.previewUrl ? (
                      <a
                        href={project.previewUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline pt-1"
                      >
                        Open Staging Preview <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    ) : null}
                  </div>

                  <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Latest Engineer Notes
                    </h4>
                    <div className="space-y-2">
                      {project.statusNotes.map((n, i) => (
                        <div key={i} className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                          <p className="font-semibold text-slate-900">
                            {n.author} · <span className="font-normal text-slate-500">{n.date}</span>
                          </p>
                          <p className="text-slate-700 mt-1">{n.note}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Summary Row */}
                <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4">
                  <div className="flex flex-wrap gap-5 text-xs">
                    <div>
                      <span className="text-slate-500">Total Value:</span>{" "}
                      <strong className="text-slate-900">{formatINR(project.totalAmount)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Paid:</span>{" "}
                      <strong className="text-emerald-700">{formatINR(project.paidAmount)}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Pending Balance:</span>{" "}
                      <strong className="text-amber-700">{formatINR(remaining)}</strong>
                    </div>
                  </div>
                  {remaining === 0 ? (
                    <Badge variant="emerald">Fully Paid</Badge>
                  ) : (
                    <Badge variant="amber">Pay via Approved Milestones Above</Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}

        {/* Invoices */}
        <Card>
          <CardHeader>
            <CardTitle>Non-GST Invoices &amp; Payment Receipts</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {clientInvoices.map((inv) => (
              <div
                key={inv.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3.5 text-xs"
              >
                <div>
                  <p className="font-mono font-semibold text-blue-700">{inv.receiptNumber}</p>
                  <p className="font-medium text-slate-900 mt-0.5">{inv.itemTitle}</p>
                  <p className="text-slate-500">{formatDateIN(inv.createdAt)}</p>
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-sm font-bold text-emerald-700">{formatINR(inv.amount)}</span>
                  <a
                    href={`/api/receipts/${inv.receiptNumber}`}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold hover:bg-slate-50"
                  >
                    <Download className="h-3.5 w-3.5" /> Invoice PDF
                  </a>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </PortalShell>
  );
}
