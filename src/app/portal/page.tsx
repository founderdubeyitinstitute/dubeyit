"use client";

import React, { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ShieldCheck,
  GraduationCap,
  Briefcase,
  Users,
  UserCog,
  Handshake,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { getRoleDashboardPath } from "@/lib/utils";
import type { UserRole } from "@/types";

function UnifiedPortalLoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { toast } = useToast();
  const { signInEmail, signUpEmail, signInGoogle, enterDemoRole, firebaseReady } = useAuth();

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
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [signupRole, setSignupRole] = useState<"student" | "client" | "partner">(
    signupPreset === "partner" ? "partner" : signupPreset === "client" ? "client" : "student"
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const user =
        mode === "login"
          ? await signInEmail(email, password)
          : await signUpEmail(name, email, password, signupRole);
      toast({
        title: `Welcome, ${user.displayName}`,
        description: redirectPath
          ? "Redirecting you back..."
          : `Redirecting to your ${user.role} workspace...`,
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
      const user = await signInGoogle();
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

  function openDemo(role: UserRole) {
    enterDemoRole(role);
    router.push(resolvePostLoginUrl(role));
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
          {/* Login Card */}
          <div className="lg:col-span-6 rounded-2xl border border-slate-700/80 bg-white p-6 sm:p-8 text-slate-900 shadow-2xl space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Unified Portal Login</h1>
                <p className="text-xs text-slate-500 mt-1">
                  Auto-routes to Student, Faculty, Client or Admin dashboard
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
                    <Label htmlFor="full-name">Full Name</Label>
                    <Input
                      id="full-name"
                      required
                      placeholder="Your full name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="acct-type">Account Type</Label>
                    <select
                      id="acct-type"
                      value={signupRole}
                      onChange={(e) => setSignupRole(e.target.value as "student" | "client" | "partner")}
                      className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                    >
                      <option value="student">Student (Dubey IT Institute)</option>
                      <option value="client">Client (Store / IT Solutions)</option>
                      <option value="partner">Referral Partner (Refer &amp; Earn)</option>
                    </select>
                  </div>
                </>
              ) : null}

              <div className="space-y-1.5">
                <Label htmlFor="email">Email Address</Label>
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
                <Label htmlFor="password">Password</Label>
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
                {mode === "login" ? "Sign In securely" : "Create Account"}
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

          {/* Role Preview Panel */}
          <div className="lg:col-span-6 space-y-4">
            <div className="rounded-2xl border border-slate-700/70 bg-slate-900/75 p-6 backdrop-blur space-y-4">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-white">Role-Based Workspace Preview</h2>
                <Badge variant="dark" className="border-amber-400/40 text-amber-200">
                  {firebaseReady ? "Live Auth" : "Demo Ready"}
                </Badge>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Firebase Custom Claims (<code className="font-mono text-cyan-300">role: admin | student | client | employee | partner</code>) strictly enforce access via Middleware and <code className="font-mono text-cyan-300">firestore.rules</code>. Explore each dashboard below:
              </p>

              <div className="grid gap-3 sm:grid-cols-2">
                {[
                  {
                    role: "student" as UserRole,
                    title: "Student Dashboard",
                    desc: "2-step attendance sign-off, ratings, fee receipts & parent settings",
                    icon: GraduationCap,
                    color: "text-indigo-400",
                  },
                  {
                    role: "employee" as UserRole,
                    title: "Faculty / Employee",
                    desc: "Geo clock-in/out, mark student attendance & view ratings",
                    icon: Users,
                    color: "text-amber-400",
                  },
                  {
                    role: "client" as UserRole,
                    title: "Client Tracker",
                    desc: "Live order/project pipeline, deliverables & Non-GST invoices",
                    icon: Briefcase,
                    color: "text-sky-400",
                  },
                  {
                    role: "admin" as UserRole,
                    title: "Admin Command Center",
                    desc: "RBAC provisioning, billing plans, Super-CMS & referral approvals",
                    icon: UserCog,
                    color: "text-emerald-400",
                  },
                  {
                    role: "partner" as UserRole,
                    title: "Referral Partner",
                    desc: "Unique REF-CODE links, clicks, pending vs eligible earnings & payouts",
                    icon: Handshake,
                    color: "text-cyan-400",
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={item.role}
                      type="button"
                      onClick={() => openDemo(item.role)}
                      className="text-left rounded-xl border border-slate-700/80 bg-navy-950/70 p-4 hover:border-indigo-400/60 hover:bg-slate-800/80 transition-all"
                    >
                      <Icon className={`h-5 w-5 mb-2 ${item.color}`} />
                      <p className="text-sm font-bold text-white">{item.title}</p>
                      <p className="text-[11px] text-slate-400 mt-1 leading-relaxed">{item.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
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
