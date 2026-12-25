"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Plus, Trash2, Save, CheckCircle2, AlertCircle, CalendarClock, IndianRupee } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { SEEDED_COURSES } from "@/data/courses";
import { SEEDED_PRODUCTS } from "@/data/store";
import { DEMO_BILLING_PLANS, DEMO_CLIENTS, DEMO_STUDENTS } from "@/data/demo-portal";
import { formatDateIN, formatINR } from "@/lib/utils";
import type {
  BillingDiscountType,
  BillingInstallment,
  BillingPlan,
  BillingPlanType,
} from "@/types";

interface SelectableUser {
  uid: string;
  displayName: string;
  email: string;
  phone?: string;
  role: string;
}

export function BillingPlanManager() {
  const { toast } = useToast();
  const [plans, setPlans] = useState<BillingPlan[]>(DEMO_BILLING_PLANS);
  const [users, setUsers] = useState<SelectableUser[]>([
    ...DEMO_STUDENTS.map((s) => ({
      uid: s.uid,
      displayName: s.name,
      email: s.email,
      phone: s.phone,
      role: "student",
    })),
    ...DEMO_CLIENTS.map((c) => ({
      uid: c.uid,
      displayName: c.name,
      email: c.email,
      phone: c.phone,
      role: "client",
    })),
  ]);
  const [saving, setSaving] = useState(false);

  const [selectedUid, setSelectedUid] = useState<string>(DEMO_STUDENTS[0].uid);
  const [purposeType, setPurposeType] = useState<"course_fee" | "store_order" | "service_invoice">(
    "course_fee"
  );
  const [itemId, setItemId] = useState<string>(SEEDED_COURSES[0].id);
  const [itemTitle, setItemTitle] = useState<string>(SEEDED_COURSES[0].title);
  const [standardAmount, setStandardAmount] = useState<number>(SEEDED_COURSES[0].standardFee);
  const [discountType, setDiscountType] = useState<BillingDiscountType>("flat");
  const [discountValue, setDiscountValue] = useState<number>(0);
  const [planType, setPlanType] = useState<BillingPlanType>("emi");
  const [notes, setNotes] = useState<string>("");
  const [installments, setInstallments] = useState<BillingInstallment[]>([
    {
      id: "inst-1",
      label: "Admission Deposit",
      amount: 2000,
      dueDate: new Date().toISOString().slice(0, 10),
      status: "pending",
    },
    {
      id: "inst-2",
      label: "Upfront Payment",
      amount: 28000,
      dueDate: "2027-01-10",
      status: "pending",
    },
    {
      id: "inst-3",
      label: "Mid-Course Installment",
      amount: 15000,
      dueDate: "2027-02-15",
      status: "pending",
    },
  ]);

  useEffect(() => {
    fetch("/api/billing-plans", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.plans) && d.plans.length > 0) setPlans(d.plans);
      })
      .catch(() => {});

    fetch("/api/admin/users", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.users) && d.users.length > 0) {
          const filtered = d.users.filter(
            (u: SelectableUser) => u.role === "student" || u.role === "client"
          );
          if (filtered.length > 0) {
            setUsers(filtered);
            setSelectedUid(filtered[0].uid);
          }
        }
      })
      .catch(() => {});
  }, []);

  const selectedUser = useMemo(
    () => users.find((u) => u.uid === selectedUid) || users[0],
    [users, selectedUid]
  );

  const finalAmount = useMemo(() => {
    const std = Math.max(0, Number(standardAmount) || 0);
    const d = Math.max(0, Number(discountValue) || 0);
    if (discountType === "flat") return Math.max(0, std - Math.round(d));
    if (discountType === "percent") return Math.max(0, Math.round(std * (1 - Math.min(100, d) / 100)));
    return std;
  }, [standardAmount, discountType, discountValue]);

  const discountSavings = Math.max(0, standardAmount - finalAmount);
  const installmentSum = installments.reduce((s, i) => s + (Number(i.amount) || 0), 0);
  const sumMatches = installmentSum === finalAmount;

  function handleSelectCatalogItem(nextId: string, nextPurpose: typeof purposeType) {
    setItemId(nextId);
    if (nextPurpose === "course_fee") {
      const c = SEEDED_COURSES.find((x) => x.id === nextId);
      if (c) {
        setItemTitle(c.title);
        setStandardAmount(c.standardFee);
      }
    } else if (nextPurpose === "store_order") {
      const p = SEEDED_PRODUCTS.find((x) => x.id === nextId);
      if (p) {
        setItemTitle(p.name);
        setStandardAmount(p.price);
      }
    }
  }

  function autoBalanceFull() {
    setPlanType("full");
    setInstallments([
      {
        id: `inst-${Date.now()}`,
        label: "Full Approved Payment",
        amount: finalAmount,
        dueDate: new Date().toISOString().slice(0, 10),
        status: "pending",
      },
    ]);
  }

  function addInstallment() {
    const remaining = Math.max(0, finalAmount - installmentSum);
    setInstallments((prev) => [
      ...prev,
      {
        id: `inst-${Date.now()}-${prev.length + 1}`,
        label: `Installment ${prev.length + 1}`,
        amount: remaining,
        dueDate: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
        status: "pending",
      },
    ]);
  }

  function updateInstallment(id: string, patch: Partial<BillingInstallment>) {
    setInstallments((prev) => prev.map((i) => (i.id === id ? { ...i, ...patch } : i)));
  }

  function removeInstallment(id: string) {
    setInstallments((prev) => prev.filter((i) => i.id !== id));
  }

  async function handleSavePlan(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedUser) return;
    if (!sumMatches) {
      toast({
        title: "Installment sum mismatch",
        description: `Installments total ${formatINR(installmentSum)} must equal final approved amount ${formatINR(finalAmount)}.`,
        kind: "error",
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        uid: selectedUser.uid,
        userName: selectedUser.displayName,
        userEmail: selectedUser.email,
        userPhone: selectedUser.phone,
        userRole: (selectedUser.role === "client" ? "client" : "student") as "student" | "client",
        purposeType,
        itemId,
        itemTitle,
        standardAmount: Number(standardAmount),
        discountType,
        discountValue: Number(discountValue) || 0,
        finalAmount,
        planType,
        installments,
        active: true,
        notes: notes.trim() || undefined,
      };

      const res = await fetch("/api/billing-plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: "Could not save billing plan", description: data.error, kind: "error" });
        return;
      }

      setPlans((prev) => [data.plan as BillingPlan, ...prev]);
      toast({
        title: "Custom billing plan assigned!",
        description: `${selectedUser.displayName} now sees ${installments.length} approved installment(s) totaling ${formatINR(finalAmount)}.`,
        kind: "success",
      });
      setNotes("");
    } catch {
      toast({ title: "Network error saving plan", kind: "error" });
    } finally {
      setSaving(false);
    }
  }

  async function handleDeletePlan(id: string) {
    try {
      await fetch(`/api/billing-plans?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
        credentials: "include",
      });
      setPlans((prev) => prev.filter((p) => p.id !== id));
      toast({ title: "Billing plan removed", kind: "info" });
    } catch {
      toast({ title: "Could not delete plan", kind: "error" });
    }
  }

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <IndianRupee className="h-5 w-5 text-emerald-600" />
            <CardTitle>Custom Billing &amp; Fee Plan Manager (Admin-Only)</CardTitle>
          </div>
          <CardDescription>
            Assign a custom discount (flat ₹ or %) and exact payment schedule (Full, Partial, or
            Custom EMI) to any Student or Client. Server-side Razorpay validation enforces these
            exact amounts.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSavePlan} className="space-y-5">
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label>Select Student / Client</Label>
                <select
                  value={selectedUid}
                  onChange={(e) => setSelectedUid(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  {users.map((u) => (
                    <option key={u.uid} value={u.uid}>
                      {u.displayName} ({u.role.toUpperCase()})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Billing Category</Label>
                <select
                  value={purposeType}
                  onChange={(e) => {
                    const next = e.target.value as typeof purposeType;
                    setPurposeType(next);
                    if (next === "course_fee") handleSelectCatalogItem(SEEDED_COURSES[0].id, next);
                    else if (next === "store_order") handleSelectCatalogItem(SEEDED_PRODUCTS[0].id, next);
                    else {
                      setItemId(`proj-${Date.now()}`);
                      setItemTitle("Custom Software / IoT Project");
                      setStandardAmount(50000);
                    }
                  }}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="course_fee">Course Fee (Institute)</option>
                  <option value="store_order">Hardware / PC Order (Store)</option>
                  <option value="service_invoice">Project Invoice (Solutions)</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Select Item</Label>
                {purposeType === "course_fee" ? (
                  <select
                    value={itemId}
                    onChange={(e) => handleSelectCatalogItem(e.target.value, purposeType)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {SEEDED_COURSES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.shortTitle} ({formatINR(c.standardFee)})
                      </option>
                    ))}
                  </select>
                ) : purposeType === "store_order" ? (
                  <select
                    value={itemId}
                    onChange={(e) => handleSelectCatalogItem(e.target.value, purposeType)}
                    className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  >
                    {SEEDED_PRODUCTS.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({formatINR(p.price)})
                      </option>
                    ))}
                  </select>
                ) : (
                  <Input
                    required
                    value={itemTitle}
                    onChange={(e) => setItemTitle(e.target.value)}
                    placeholder="Project / Invoice title"
                  />
                )}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-4">
              <div className="space-y-1.5">
                <Label>Standard Price (₹)</Label>
                <Input
                  type="number"
                  min={100}
                  required
                  value={standardAmount}
                  onChange={(e) => setStandardAmount(Number(e.target.value))}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Custom Discount Type</Label>
                <select
                  value={discountType}
                  onChange={(e) => setDiscountType(e.target.value as BillingDiscountType)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="none">No Discount</option>
                  <option value="flat">Flat ₹ Off</option>
                  <option value="percent">Percentage (%) Off</option>
                </select>
              </div>

              <div className="space-y-1.5">
                <Label>Discount Value {discountType === "percent" ? "(%)" : "(₹)"}</Label>
                <Input
                  type="number"
                  min={0}
                  max={discountType === "percent" ? 100 : standardAmount}
                  disabled={discountType === "none"}
                  value={discountType === "none" ? 0 : discountValue}
                  onChange={(e) => setDiscountValue(Number(e.target.value))}
                />
              </div>

              <div className="space-y-1.5">
                <Label>Schedule Type</Label>
                <select
                  value={planType}
                  onChange={(e) => {
                    const next = e.target.value as BillingPlanType;
                    setPlanType(next);
                    if (next === "full") autoBalanceFull();
                  }}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                >
                  <option value="full">Full Payment</option>
                  <option value="partial">Partial / Milestones</option>
                  <option value="emi">Custom EMI Installments</option>
                </select>
              </div>
            </div>

            {/* Live Discount Summary */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/70 p-4 flex flex-wrap items-center justify-between gap-4 text-sm">
              <div className="flex flex-wrap gap-6">
                <div>
                  <p className="text-[11px] uppercase text-slate-500">Standard</p>
                  <p className="font-semibold text-slate-900">{formatINR(standardAmount)}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase text-emerald-700">Admin Discount</p>
                  <p className="font-semibold text-emerald-700">- {formatINR(discountSavings)}</p>
                </div>
                <div>
                  <p className="text-[11px] uppercase text-indigo-700">Final Payable</p>
                  <p className="text-lg font-bold text-indigo-900">{formatINR(finalAmount)}</p>
                </div>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold">
                {sumMatches ? (
                  <span className="inline-flex items-center gap-1 text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" /> Installments Match Exact Total
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 text-rose-700">
                    <AlertCircle className="h-4 w-4" /> Sum: {formatINR(installmentSum)} (Diff:{" "}
                    {formatINR(finalAmount - installmentSum)})
                  </span>
                )}
              </div>
            </div>

            {/* Installment Builder */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Label className="text-sm font-bold text-slate-900">
                  Payment Schedule Installments
                </Label>
                <div className="flex gap-2">
                  <Button type="button" variant="outline" size="sm" onClick={autoBalanceFull}>
                    Reset to Single Full
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={addInstallment}>
                    <Plus className="h-3.5 w-3.5" /> Add Installment
                  </Button>
                </div>
              </div>

              <div className="space-y-2.5">
                {installments.map((inst, idx) => (
                  <div
                    key={inst.id}
                    className="grid gap-2.5 sm:grid-cols-12 items-center rounded-xl border border-slate-200 bg-slate-50/70 p-3"
                  >
                    <div className="sm:col-span-5">
                      <Input
                        placeholder={`Installment ${idx + 1} label`}
                        value={inst.label}
                        onChange={(e) => updateInstallment(inst.id, { label: e.target.value })}
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        type="number"
                        min={1}
                        placeholder="Amount ₹"
                        value={inst.amount}
                        onChange={(e) =>
                          updateInstallment(inst.id, { amount: Number(e.target.value) })
                        }
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <Input
                        type="date"
                        value={inst.dueDate}
                        onChange={(e) => updateInstallment(inst.id, { dueDate: e.target.value })}
                      />
                    </div>
                    <div className="sm:col-span-1 flex justify-end">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        disabled={installments.length <= 1}
                        onClick={() => removeInstallment(inst.id)}
                      >
                        <Trash2 className="h-4 w-4 text-rose-500" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-12 items-end">
              <div className="md:col-span-8 space-y-1.5">
                <Label>Internal / Student Note (optional)</Label>
                <Input
                  placeholder="e.g., Merit scholarship approved after counseling call"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
              <div className="md:col-span-4">
                <Button
                  type="submit"
                  variant="emerald"
                  disabled={saving || !sumMatches}
                  className="w-full h-10"
                >
                  <Save className="h-4 w-4" />
                  {saving ? "Saving Plan..." : "Assign Billing Plan"}
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Active Assigned Billing Plans */}
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <CalendarClock className="h-5 w-5 text-indigo-600" />
            <CardTitle>Active Assigned Billing Plans ({plans.length})</CardTitle>
          </div>
          <CardDescription>
            Users ONLY see the exact installments assigned here inside `/portal/student` or
            `/portal/client`.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {plans.length === 0 ? (
            <p className="text-sm text-slate-500">No custom billing plans assigned yet.</p>
          ) : (
            plans.map((plan) => {
              const paidCount = plan.installments.filter((i) => i.status === "paid").length;
              return (
                <div
                  key={plan.id}
                  className="rounded-xl border border-slate-200 bg-slate-50/50 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex flex-wrap items-center gap-2 mb-1">
                        <span className="font-bold text-slate-900">{plan.userName}</span>
                        <Badge variant={plan.userRole === "client" ? "blue" : "default"}>
                          {plan.userRole.toUpperCase()}
                        </Badge>
                        <Badge variant="emerald">{plan.planType.toUpperCase()}</Badge>
                        {plan.discountType !== "none" && plan.discountValue > 0 ? (
                          <Badge variant="amber">
                            Discount:{" "}
                            {plan.discountType === "flat"
                              ? formatINR(plan.discountValue)
                              : `${plan.discountValue}%`}{" "}
                            off
                          </Badge>
                        ) : null}
                      </div>
                      <p className="text-xs text-slate-600">{plan.itemTitle}</p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Standard: {formatINR(plan.standardAmount)} → Approved Final:{" "}
                        <strong className="text-indigo-700">{formatINR(plan.finalAmount)}</strong> ·{" "}
                        {paidCount}/{plan.installments.length} paid
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => handleDeletePlan(plan.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" /> Remove
                    </Button>
                  </div>

                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {plan.installments.map((inst) => (
                      <div
                        key={inst.id}
                        className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="font-semibold text-slate-900">{inst.label}</p>
                          <p className="text-[11px] text-slate-500">
                            Due {formatDateIN(inst.dueDate)}
                          </p>
                        </div>
                        <div className="text-right">
                          <p className="font-bold text-slate-900">{formatINR(inst.amount)}</p>
                          <span
                            className={`text-[10px] font-semibold uppercase ${
                              inst.status === "paid" ? "text-emerald-600" : "text-amber-600"
                            }`}
                          >
                            {inst.status}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </CardContent>
      </Card>
    </div>
  );
}
