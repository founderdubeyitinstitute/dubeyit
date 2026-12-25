"use client";

import React, { useState } from "react";
import Link from "next/link";
import { X, Lock, Download, Loader2, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";

interface SyllabusAuthModalProps {
  open: boolean;
  courseSlug: string;
  courseTitle: string;
  onClose: () => void;
  onAuthenticatedDownload: (slug: string) => void;
}

export function SyllabusAuthModal({
  open,
  courseSlug,
  courseTitle,
  onClose,
  onAuthenticatedDownload,
}: SyllabusAuthModalProps) {
  const { signInEmail, signUpEmail, signInGoogle } = useAuth();
  const { toast } = useToast();
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      if (mode === "login") {
        await signInEmail(email, password);
      } else {
        await signUpEmail(name, email, password, "student");
      }
      toast({
        title: "Signed in! Starting download...",
        description: `Downloading ${courseTitle} syllabus PDF.`,
        kind: "success",
      });
      onClose();
      onAuthenticatedDownload(courseSlug);
    } catch (err) {
      toast({
        title: "Authentication failed",
        description: err instanceof Error ? err.message : "Please verify your email and password.",
        kind: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogle() {
    setLoading(true);
    try {
      await signInGoogle();
      toast({
        title: "Signed in with Google!",
        description: `Downloading ${courseTitle} syllabus PDF.`,
        kind: "success",
      });
      onClose();
      onAuthenticatedDownload(courseSlug);
    } catch (err) {
      toast({
        title: "Google Sign-In failed",
        description: err instanceof Error ? err.message : "Please try again.",
        kind: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <AnimatePresence>
      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="absolute inset-0 bg-slate-950/65 backdrop-blur-sm"
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.18 }}
            className="relative z-10 w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl space-y-5"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex items-start gap-3 pr-6">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900">Sign In to Download Syllabus</h3>
                <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                  Create a free Student account or sign in to unlock the branded PDF syllabus for{" "}
                  <strong className="text-slate-700">{courseTitle}</strong>.
                </p>
              </div>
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
                Create Free Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-3">
              {mode === "signup" ? (
                <div className="space-y-1">
                  <Label htmlFor="syl-name">Full Name</Label>
                  <Input
                    id="syl-name"
                    required
                    placeholder="Your full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </div>
              ) : null}
              <div className="space-y-1">
                <Label htmlFor="syl-email">Email Address</Label>
                <Input
                  id="syl-email"
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor="syl-pass">Password</Label>
                <Input
                  id="syl-pass"
                  type="password"
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>

              <Button type="submit" disabled={loading} className="w-full h-10">
                {loading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Download className="h-4 w-4" />
                )}
                {mode === "login" ? "Sign In & Download PDF" : "Sign Up & Download PDF"}
              </Button>
            </form>

            <div className="relative">
              <div className="border-t border-slate-200" />
              <span className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 bg-white px-2 text-[10px] uppercase text-slate-400">
                Or
              </span>
            </div>

            <Button
              type="button"
              variant="outline"
              disabled={loading}
              onClick={handleGoogle}
              className="w-full h-9 text-xs"
            >
              Continue with Google
            </Button>

            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-500" /> Instant verified access
              </span>
              <Link
                href={`/portal?redirect=/institute&action=syllabus&slug=${encodeURIComponent(courseSlug)}`}
                className="font-medium text-indigo-600 hover:underline"
              >
                Open full login page →
              </Link>
            </div>
          </motion.div>
        </div>
      ) : null}
    </AnimatePresence>
  );
}
