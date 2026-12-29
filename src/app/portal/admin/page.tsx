"use client";

import React, { useState } from "react";
import {
  UserPlus,
  ShieldCheck,
  BookOpen,
  LayoutDashboard,
  FileDown,
  Globe,
  Sliders,
  Handshake,
  ClipboardCheck,
  CreditCard,
  Bell,
  Settings,
} from "lucide-react";
import { PortalShell } from "@/components/portal/portal-shell";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { BillingPlanManager } from "@/components/admin/billing-plan-manager";
import { SyllabusDownloadsPanel } from "@/components/admin/syllabus-downloads-panel";
import { SiteCmsManager } from "@/components/admin/site-cms-manager";
import { ReferralManager } from "@/components/admin/referral-manager";
import { OnboardingAdminPanel } from "@/components/admin/onboarding-admin-panel";
import { PaymentSettingsPanel } from "@/components/admin/payment-settings-panel";
import { SEEDED_COURSES } from "@/data/courses";
import { cn } from "@/lib/utils";

type AdminTab =
  | "onboarding"
  | "payments"
  | "payment_settings"
  | "reminders"
  | "settings"
  | "billing"
  | "referrals"
  | "syllabus"
  | "cms"
  | "users";

export default function AdminDashboardPage() {
  const { toast } = useToast();
  const [activeTab, setActiveTab] = useState<AdminTab>("onboarding");

  const [newUser, setNewUser] = useState({
    displayName: "",
    email: "",
    password: "",
    role: "employee" as "employee" | "student" | "client" | "admin",
  });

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
        title: res.ok ? "User & Custom Claim Provisioned" : "Provisioning Failed",
        description: data.message || data.error,
        kind: res.ok ? "success" : "error",
      });
      if (res.ok) setNewUser({ displayName: "", email: "", password: "", role: "employee" });
    } catch {
      toast({ title: "Could not reach user provisioning API", kind: "error" });
    }
  }

  return (
    <PortalShell
      role="admin"
      title="Founder / Admin Command Center"
      subtitle="Zero-dummy-data live operations · Onboarding KYC, payment proof verification, custom billing, reminders, PDF vault & Super-CMS"
    >
      {/* Top-Level Admin Tab Navigation */}
      <div className="flex flex-wrap gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm">
        {[
          { id: "onboarding" as AdminTab, label: "Onboarding Queue", icon: ClipboardCheck },
          { id: "payments" as AdminTab, label: "Payment Verification", icon: CreditCard },
          { id: "payment_settings" as AdminTab, label: "Payment & Bank Settings", icon: Settings },
          { id: "reminders" as AdminTab, label: "Late Fees & Reminders", icon: Bell },
          { id: "settings" as AdminTab, label: "Booking Fees & Policy", icon: Sliders },
          { id: "billing" as AdminTab, label: "Billing Plans", icon: Sliders },
          { id: "referrals" as AdminTab, label: "Referrals", icon: Handshake },
          { id: "syllabus" as AdminTab, label: "Syllabus Leads", icon: FileDown },
          { id: "cms" as AdminTab, label: "Site Super-CMS", icon: Globe },
          { id: "users" as AdminTab, label: "Provision Staff", icon: LayoutDashboard },
        ].map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-all",
                activeTab === t.id
                  ? "bg-slate-900 text-white shadow-sm"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {activeTab === "onboarding" ? <OnboardingAdminPanel key="queue" initialSection="queue" /> : null}
      {activeTab === "payments" ? <OnboardingAdminPanel key="payments" initialSection="payments" /> : null}
      {activeTab === "payment_settings" ? <PaymentSettingsPanel /> : null}
      {activeTab === "reminders" ? <OnboardingAdminPanel key="reminders" initialSection="reminders" /> : null}
      {activeTab === "settings" ? <OnboardingAdminPanel key="settings" initialSection="settings" /> : null}
      {activeTab === "billing" ? <BillingPlanManager /> : null}
      {activeTab === "referrals" ? <ReferralManager /> : null}
      {activeTab === "syllabus" ? <SyllabusDownloadsPanel /> : null}
      {activeTab === "cms" ? <SiteCmsManager /> : null}

      {activeTab === "users" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="lg:col-span-6">
            <CardHeader>
              <div className="flex items-center gap-2">
                <UserPlus className="h-5 w-5 text-indigo-600" />
                <CardTitle>Provision User &amp; Custom Claim Role</CardTitle>
              </div>
              <CardDescription>
                Directly create Firebase Auth accounts with verified custom claims.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleProvisionUser} className="space-y-3">
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <Label>Full Name</Label>
                    <Input required value={newUser.displayName} onChange={(e) => setNewUser({ ...newUser, displayName: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label>Assigned Role</Label>
                    <select value={newUser.role} onChange={(e) => setNewUser({ ...newUser, role: e.target.value as "employee" | "student" | "client" | "admin" })} className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm">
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
                    <Input type="email" required value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label>Temp Password (min 8)</Label>
                    <Input type="password" required minLength={8} value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
                  </div>
                </div>
                <Button type="submit" className="w-full">Create Account &amp; Assign Role</Button>
              </form>
            </CardContent>
          </Card>

          <Card className="lg:col-span-6">
            <CardHeader>
              <CardTitle>System Readiness Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                <span className="inline-flex items-center gap-2 font-medium"><BookOpen className="h-4 w-4 text-indigo-600" /> Live Catalog Courses</span>
                <span className="font-bold">{SEEDED_COURSES.length}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl border border-slate-200 p-3">
                <span className="inline-flex items-center gap-2 font-medium"><ShieldCheck className="h-4 w-4 text-emerald-600" /> Auto-Admin Email Sync</span>
                <span className="font-mono text-emerald-700">Active</span>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-slate-600 leading-relaxed">
                Reminder Cron Endpoint: <code className="font-mono text-slate-900">/api/cron/payment-reminders</code><br />
                Protect with <code className="font-mono text-slate-900">Authorization: Bearer $CRON_SECRET</code> or <code className="font-mono text-slate-900">?secret=$CRON_SECRET</code> every 15–30 minutes.
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </PortalShell>
  );
}
