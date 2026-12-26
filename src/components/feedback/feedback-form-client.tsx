"use client";

import React, { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Star,
  Send,
  CheckCircle2,
  ShieldCheck,
  Loader2,
  ArrowLeft,
  Link2,
} from "lucide-react";
import { PortalNavbar } from "@/components/shared/portal-navbar";
import { GroupFooter } from "@/components/shared/group-footer";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import { BUSINESS } from "@/config/business";
import { cn } from "@/lib/utils";
import type { FeedbackSubmission } from "@/types";

const ROLE_OPTIONS: { value: FeedbackSubmission["role"]; label: string; hint: string }[] = [
  { value: "Student", label: "Student", hint: "Institute cohort or bootcamp learner" },
  { value: "Client", label: "Client", hint: "Software, AI, or IoT project client" },
  { value: "Hardware Buyer", label: "Hardware Buyer", hint: "Arduino/ESP32/STM32 kit or PC buyer" },
  { value: "College / Corporate", label: "College / Corporate", hint: "Workshop, FDP, or lab partner" },
];

export function FeedbackFormClient() {
  const { toast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [hoverRating, setHoverRating] = useState<number>(0);

  const [form, setForm] = useState<{
    name: string;
    role: FeedbackSubmission["role"];
    roleDetail: string;
    rating: number;
    quote: string;
    mediaUrl: string;
  }>({
    name: "",
    role: "Student",
    roleDetail: "",
    rating: 5,
    quote: "",
    mediaUrl: "",
  });

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (form.quote.trim().length < 15) {
      toast({
        title: "Please share a little more detail",
        description: "Write at least 15 characters about your genuine experience.",
        kind: "error",
      });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Could not submit review",
          description: data.error || "Please check your details and try again.",
          kind: "error",
        });
        return;
      }
      setSubmitted(true);
      toast({
        title: "Review submitted for verification!",
        description: data.message || "Thank you for sharing your genuine experience.",
        kind: "success",
      });
    } catch {
      toast({
        title: "Network error",
        description: "Unable to submit your review right now. Please try again.",
        kind: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PortalNavbar
        brandTitle="Verified Feedback"
        brandHref="/feedback"
        accent="indigo"
        items={[
          { label: "Home", href: "/" },
          { label: "Institute", href: "/institute" },
          { label: "Store", href: "/store" },
          { label: "Services", href: "/services" },
        ]}
        ctaLabel="Portal"
        ctaHref="/portal"
      />

      <main className="flex-1 py-12 sm:py-16">
        <div className="container max-w-2xl">
          <div className="mb-6">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-700 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Dubey IT Group
            </Link>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="rounded-3xl border border-slate-200 bg-white p-6 sm:p-10 shadow-sm"
          >
            <div className="space-y-2.5 mb-8">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-emerald-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                100% Genuine Reviews · Admin Verified
              </span>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                Share Your Real Experience
              </h1>
              <p className="text-sm text-slate-600 leading-relaxed">
                Learned in a live cohort, purchased a hardware kit or PC, or built a project with{" "}
                <strong className="text-slate-900">{BUSINESS.parentBrand}</strong>? Your honest
                feedback helps future students and clients make informed decisions.
              </p>
            </div>

            {submitted ? (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-8 text-center space-y-4">
                <CheckCircle2 className="h-12 w-12 text-emerald-600 mx-auto" />
                <h2 className="text-xl font-bold text-emerald-950">
                  Thank You for Your Review!
                </h2>
                <p className="text-sm text-emerald-900/90 max-w-md mx-auto leading-relaxed">
                  Your submission has been saved as <strong>Pending Verification</strong>. Once{" "}
                  {BUSINESS.founder} reviews and approves it in the Admin Portal, it will appear
                  live on our website.
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-2">
                  <Link
                    href="/"
                    className="inline-flex h-10 items-center justify-center rounded-xl bg-emerald-600 px-5 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
                  >
                    Return to Home
                  </Link>
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                      setSubmitted(false);
                      setForm({
                        name: "",
                        role: "Student",
                        roleDetail: "",
                        rating: 5,
                        quote: "",
                        mediaUrl: "",
                      });
                    }}
                  >
                    Submit Another Review
                  </Button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="fb-name">Full Name *</Label>
                    <Input
                      id="fb-name"
                      required
                      placeholder="Your full name"
                      value={form.name}
                      onChange={(e) => setForm({ ...form, name: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="fb-role-detail">City / Course / Project (Optional)</Label>
                    <Input
                      id="fb-role-detail"
                      placeholder="e.g., Thane West · AI/ML Cohort"
                      value={form.roleDetail}
                      onChange={(e) => setForm({ ...form, roleDetail: e.target.value })}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Your Role *</Label>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {ROLE_OPTIONS.map((opt) => {
                      const active = form.role === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setForm({ ...form, role: opt.value })}
                          className={cn(
                            "rounded-xl border px-3.5 py-2.5 text-left transition-all",
                            active
                              ? "border-indigo-500 bg-indigo-50 ring-2 ring-indigo-500/15"
                              : "border-slate-200 bg-white hover:bg-slate-50"
                          )}
                        >
                          <p
                            className={cn(
                              "text-sm font-semibold",
                              active ? "text-indigo-900" : "text-slate-900"
                            )}
                          >
                            {opt.label}
                          </p>
                          <p className="text-[11px] text-slate-500">{opt.hint}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Rating (1–5 Stars) *</Label>
                  <div className="flex items-center gap-2">
                    {[1, 2, 3, 4, 5].map((star) => {
                      const filled = star <= (hoverRating || form.rating);
                      return (
                        <button
                          key={star}
                          type="button"
                          aria-label={`Rate ${star} star${star > 1 ? "s" : ""}`}
                          onMouseEnter={() => setHoverRating(star)}
                          onMouseLeave={() => setHoverRating(0)}
                          onClick={() => setForm({ ...form, rating: star })}
                          className="p-1 transition-transform hover:scale-110"
                        >
                          <Star
                            className={cn(
                              "h-8 w-8 transition-colors",
                              filled
                                ? "fill-amber-400 text-amber-400"
                                : "text-slate-300"
                            )}
                          />
                        </button>
                      );
                    })}
                    <span className="ml-2 text-sm font-semibold text-slate-700">
                      {form.rating} / 5
                    </span>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="fb-quote">Your Written Review *</Label>
                  <Textarea
                    id="fb-quote"
                    required
                    minLength={15}
                    className="min-h-[120px]"
                    placeholder="Share honestly what worked well, what you built or learned, and anything that could be better..."
                    value={form.quote}
                    onChange={(e) => setForm({ ...form, quote: e.target.value })}
                  />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="fb-media" className="inline-flex items-center gap-1.5">
                    <Link2 className="h-3.5 w-3.5 text-slate-500" />
                    Optional Audio or Video Review Link
                  </Label>
                  <Input
                    id="fb-media"
                    type="url"
                    placeholder="https://youtu.be/... or direct MP3 / MP4 link (optional)"
                    value={form.mediaUrl}
                    onChange={(e) => setForm({ ...form, mediaUrl: e.target.value })}
                  />
                  <p className="text-[11px] text-slate-500">
                    Supports YouTube, Vimeo, direct MP4 video, or MP3/WAV voice note links.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-[11px] text-slate-600 flex items-start gap-2">
                  <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    We never publish fake or anonymous testimonials. Your review is stored as{" "}
                    <strong>pending</strong> and only goes live after manual verification by our
                    Admin team.
                  </span>
                </div>

                <Button type="submit" disabled={submitting} size="lg" className="w-full h-12">
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  Submit Verified Review
                </Button>
              </form>
            )}
          </motion.div>
        </div>
      </main>

      <GroupFooter portalName={BUSINESS.parentBrand} currentPath="/feedback" />
    </div>
  );
}
