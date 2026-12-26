"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2, CalendarCheck2, ShieldCheck } from "lucide-react";
import { PortalShell } from "@/components/portal/portal-shell";
import { OnboardingGate } from "@/components/onboarding/onboarding-gate";
import { MyDocumentsVault } from "@/components/portal/my-documents-vault";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { useAuth } from "@/components/providers/auth-provider";
import { DEFAULT_ONBOARDING_SETTINGS } from "@/lib/billing-math";
import type {
  AppUser,
  BillingPlan,
  OnboardingSettings,
  PaymentProofSubmission,
  UserVaultDocument,
} from "@/types";

export default function EmployeeDashboardPage() {
  const { user, loading: authLoading } = useAuth();
  const [loadingData, setLoadingData] = useState(true);
  const [profile, setProfile] = useState<AppUser | null>(null);
  const [settings, setSettings] = useState<OnboardingSettings>(DEFAULT_ONBOARDING_SETTINGS);
  const [billingPlans, setBillingPlans] = useState<BillingPlan[]>([]);
  const [paymentProofs, setPaymentProofs] = useState<PaymentProofSubmission[]>([]);
  const [documents, setDocuments] = useState<UserVaultDocument[]>([]);

  const loadWorkspace = useCallback(async () => {
    setLoadingData(true);
    try {
      const res = await fetch("/api/onboarding/me", { credentials: "include" });
      if (!res.ok) return;
      const d = await res.json();
      if (d.user) setProfile(d.user);
      if (d.settings) setSettings(d.settings);
      if (Array.isArray(d.billingPlans)) setBillingPlans(d.billingPlans);
      if (Array.isArray(d.paymentProofs)) setPaymentProofs(d.paymentProofs);
      if (Array.isArray(d.documents)) setDocuments(d.documents);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading) void loadWorkspace();
  }, [authLoading, loadWorkspace]);

  if (authLoading || loadingData) {
    return (
      <PortalShell role="employee" title="Faculty & Employee Workspace" subtitle="Loading your live account...">
        <div className="flex items-center justify-center py-20 text-slate-500 text-sm gap-2">
          <Loader2 className="h-5 w-5 animate-spin text-amber-600" /> Loading live workspace...
        </div>
      </PortalShell>
    );
  }

  if (!user || !profile) {
    return (
      <PortalShell role="employee" title="Faculty & Employee Workspace" subtitle="Authentication required">
        <Card><CardContent className="p-8 text-center text-sm text-slate-600">Please sign in at <a href="/portal" className="text-indigo-600 underline">/portal</a>.</CardContent></Card>
      </PortalShell>
    );
  }

  if (profile.role !== "admin" && profile.onboardingStatus !== "active_confirmed") {
    return (
      <PortalShell role="employee" title={`Welcome, ${profile.displayName}`} subtitle="Complete your Employee / Trainer KYC to unlock your workspace">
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
      role="employee"
      title={`Faculty Workspace · ${profile.displayName}`}
      subtitle="Verified live account — zero mock attendance or fabricated student records"
    >
      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <CalendarCheck2 className="h-5 w-5 text-amber-600" />
              <CardTitle>Assigned Batches &amp; Attendance</CardTitle>
            </div>
            <CardDescription>Real batches assigned to your UID appear here.</CardDescription>
          </CardHeader>
          <CardContent className="text-xs text-slate-500">
            {profile.assignedBatchIds?.length
              ? `Assigned Batches: ${profile.assignedBatchIds.join(", ")}`
              : "No batches assigned yet. Admin will link your batches inside Firestore."}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-5 w-5 text-emerald-600" />
              <CardTitle>Verified Profile</CardTitle>
            </div>
          </CardHeader>
          <CardContent className="text-xs text-slate-600 space-y-1">
            <p><strong>Email:</strong> {profile.email}</p>
            {profile.phone ? <p><strong>Phone:</strong> {profile.phone}</p> : null}
            <p><strong>Status:</strong> Active &amp; KYC Verified</p>
          </CardContent>
        </Card>
      </div>

      <MyDocumentsVault documents={documents} />
    </PortalShell>
  );
}
