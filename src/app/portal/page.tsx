"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  GraduationCap,
  Briefcase,
  Users,
  Cpu,
  Handshake,
  Loader2,
  ArrowLeft,
  CheckCircle2,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { getRoleDashboardPath } from "@/lib/utils";
import { BUSINESS, COMPLIANCE_LINKS } from "@/config/business";
import type { UserRole } from "@/types";

type SignupRole = Exclude<UserRole, "admin">;

function UnifiedPortalLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { signInEmail, signUpEmail, signInGoogle } = useAuth();

  const redirectPath = searchParams.get("redirect");
  const action = searchParams.get("action");
  const slug = searchParams.get("slug");
  const signupPreset = searchParams.get("signup");

  function resolvePostLoginUrl(role: UserRole) {
    if (redirectPath && redirectPath.startsWith("/")) {
      const url = new URL(redirectPath, "http://local");
      if (action) url.searchParams.set("action", action);
      if (slug) url.searchParams.set("slug", slug);
      return `${url.pathname}${url.search}`;
    }
    return getRoleDashboardPath(role);
  }

  const [mode, setMode] = useState<"login" | "signup">(signupPreset ? "signup" : "login");
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signupRole, setSignupRole] = useState<SignupRole>(
    signupPreset === "partner"
      ? "partner"
      : signupPreset === "client"
        ? "client"
        : signupPreset === "hardware_buyer"
          ? "hardware_buyer"
          : signupPreset === "employee"
            ? "employee"
            : "student"
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const user =
        mode === "login"
          ? await signInEmail(email, password)
          : await signUpEmail(name, email, password, signupRole, phone);
      toast({
        title: `Welcome, ${user.displayName}`,
        description:
          user.role === "admin"
            ? "Opening Founder Admin Command Center..."
            : `Redirecting to your ${user.role.replace("_", " ")} portal...`,
        kind: "success",
      });
      router.push(resolvePostLoginUrl(user.role));
    } catch (err) {
      toast({
        title: "Authentication failed",
        description: err instanceof Error ? err.message : "Invalid email or password.",
        kind: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setLoading(true);
    try {
      const user = await signInGoogle(signupRole);
      router.push(resolvePostLoginUrl(user.role));
    } catch (err) {
      toast({
        title: "Google Sign-In failed",
        description: err instanceof Error ? err.message : "Try again.",
        kind: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-navy-950 text-white flex flex-col justify-center py-10 px-4 relative overflow-hidden">
      <div className="pointer-events-none fixed inset-0 bg-grid-dark opacity-70" />
      <div className="pointer-events-none fixed top-0 left-1/2 -translate-x-1/2 h-96 w-[700px] rounded-full bg-indigo-600/20 blur-[120px]" />

      <div className="relative z-10 w-full max-w-4xl mx-auto">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-white mb-6 transition-colors"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> Back to Dubey IT Group Gateway
        </Link>

        <div className="grid gap-8 lg:grid-cols-12 items-start">
          {/* Login / Signup Card */}
          <div className="lg:col-span-6 rounded-2xl border border-slate-700/80 bg-white p-6 sm:p-8 text-slate-900 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Unified Portal</h1>
                <p className="text-xs text-slate-500 mt-1">
                  Secure Firebase Auth · Role-isolated real-data workspaces
                </p>
              </div>
              <ShieldCheck className="h-7 w-7 text-indigo-600 shrink-0" />
            </div>

            <div className="grid grid-cols-2 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMode("login")}
                className={`rounded-md py-1.5 text-xs font-semibold transition-all ${
                  mode === "login" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => setMode("signup")}
                className={`rounded-md py-1.5 text-xs font-semibold transition-all ${
                  mode === "signup" ? "bg-white text-slate-900 shadow-sm" : "text-slate-600"
                }`}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {mode === "signup" ? (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="full-name">Full Name *</Label>
                    <Input
                      id="full-name"
                      required
                      placeholder="Your full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="phone">Mobile / WhatsApp *</Label>
                    <Input
                      id="phone"
                      required
                      placeholder="+91 9XXXXXXXXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="acct-type">Select Portal Role *</Label>
                    <select
                      id="acct-type"
                      value={signupRole}
                      onChange={(e) => setSignupRole(e.target.value as SignupRole)}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="student">Student (Dubey IT Institute)</option>
                      <option value="client">Client (IT Services / Corporate)</option>
                      <option value="hardware_buyer">Hardware Buyer (Kits &amp; Custom PCs)</option>
                      <option value="employee">Employee / Trainer</option>
                      <option value="partner">Referral Partner (Refer &amp; Earn)</option>
                    </select>
                  </div>
                </>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="email">Email Address *</Label>
                <Input
                  id="email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="password">Password *</Label>
                <Input
                  id="password"
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={loading} className="w-full h-11">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                {mode === "login" ? "Sign In Securely" : "Register Account"}
              </Button>
            </form>

            <div className="relative py-1">
              <div className="border-t border-slate-200" />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-2 text-[10px] uppercase text-slate-400">
                Or continue with
              </span>
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={handleGoogle}
              className="w-full h-10"
            >
              Continue with Google
            </Button>
          </div>

          {/* Transparent Onboarding Flow Overview (No Fake Demo Logins) */}
          <div className="lg:col-span-6 rounded-2xl border border-slate-700/70 bg-slate-900/75 p-6 sm:p-8 backdrop-blur space-y-5">
            <div>
              <h2 className="text-lg font-bold text-white">Verified Self-Service Onboarding</h2>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                Every account uses real Firebase authentication and strict per-user data isolation.
                Zero dummy data or unauthorized access.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              {[
                { step: "1", title: "Register & Select Portal Role", desc: "Choose Student, Client, Hardware Buyer, Employee/Trainer, or Referral Partner." },
                { step: "2", title: "Admin Approval Gate", desc: "Founder reviews and approves your account registration." },
                { step: "3", title: "Detailed KYC & Booking Fee", desc: "Upload ID/documents securely to Firebase Storage and pay booking fee (Online/UPI or Cash)." },
                { step: "4", title: "Custom Schedule & Verification", desc: "Receive your exact negotiated fee schedule, submit payment proof, and unlock your dashboard." },
                { step: "5", title: "Lifetime Document Vault", desc: "Auto-generated Admission/Onboarding Form, Receipts, Syllabus & Confirmation Pack PDFs saved permanently." },
              ].map((s) => (
                <div key={s.step} className="flex items-start gap-3 rounded-xl border border-slate-800 bg-navy-950/60 p-3">
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-[11px] font-bold text-white">
                    {s.step}
                  </span>
                  <div>
                    <p className="font-semibold text-white">{s.title}</p>
                    <p className="text-slate-400 mt-0.5">{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-2 text-[11px] text-slate-300">
              <span className="inline-flex items-center gap-1.5"><GraduationCap className="h-3.5 w-3.5 text-indigo-400" /> Institute</span>
              <span className="inline-flex items-center gap-1.5"><Briefcase className="h-3.5 w-3.5 text-sky-400" /> IT Clients</span>
              <span className="inline-flex items-center gap-1.5"><Cpu className="h-3.5 w-3.5 text-emerald-400" /> Hardware</span>
              <span className="inline-flex items-center gap-1.5"><Users className="h-3.5 w-3.5 text-amber-400" /> Faculty</span>
              <span className="inline-flex items-center gap-1.5"><Handshake className="h-3.5 w-3.5 text-cyan-400" /> Partners</span>
              <span className="inline-flex items-center gap-1.5"><CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" /> Verified</span>
            </div>
          </div>
        </div>

        <footer className="mt-10 border-t border-slate-800/80 pt-5 flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
          <p>© {new Date().getFullYear()} {BUSINESS.registeredLine}</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {COMPLIANCE_LINKS.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-slate-300 hover:text-white underline underline-offset-2 transition-colors"
              >
                {link.label}
              </Link>
            ))}
          </div>
        </footer>
      </div>
    </div>
  );
}

export default function UnifiedPortalLoginPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-navy-950" />}>
      <UnifiedPortalLoginContent />
    </Suspense>
  );
}
