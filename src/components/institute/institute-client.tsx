"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  Clock,
  Download,
  CheckCircle2,
  ChevronDown,
  ShieldCheck,
  Sparkles,
  Users,
  BookOpen,
  Star,
  MapPin,
  Lock,
  CreditCard,
} from "lucide-react";
import { PortalNavbar } from "@/components/shared/portal-navbar";
import { GroupFooter } from "@/components/shared/group-footer";
import { FaqSection } from "@/components/shared/faq-section";
import { RazorpayPayButton } from "@/components/shared/razorpay-pay-button";
import { InquiryForm } from "@/components/shared/inquiry-form";
import { SyllabusAuthModal } from "@/components/shared/syllabus-auth-modal";
import { useAuth } from "@/components/providers/auth-provider";
import { useToast } from "@/components/ui/toast";
import { trackEvent } from "@/lib/analytics";
import { FeedbackShowcase } from "@/components/shared/feedback-showcase";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { BUSINESS } from "@/config/business";
import { formatINR, cn } from "@/lib/utils";
import type { Course, FAQItem, FeedbackItem } from "@/types";

export function InstituteClient({
  courses: rawCourses,
  faqs: rawFaqs,
  feedbackItems = [],
}: {
  courses: Course[];
  faqs: FAQItem[];
  feedbackItems?: FeedbackItem[];
}) {
  const courses = useMemo(() => rawCourses.filter((c) => c.isVisible !== false), [rawCourses]);
  const faqs = useMemo(() => rawFaqs.filter((f) => f.isVisible !== false), [rawFaqs]);
  const { user } = useAuth();
  const { toast } = useToast();

  const [filter, setFilter] = useState<"all" | "flagship" | "specialist">("all");
  const [selectedCourseId, setSelectedCourseId] = useState<string>(courses[0]?.id || "");
  const [expandedModules, setExpandedModules] = useState<Record<string, boolean>>({ m1: true });
  const [studentForm, setStudentForm] = useState({ name: "", email: "", phone: "" });
  const [syllabusModal, setSyllabusModal] = useState<{ open: boolean; slug: string; title: string }>({
    open: false,
    slug: "",
    title: "",
  });

  const filteredCourses = useMemo(() => {
    if (filter === "all") return courses;
    return courses.filter((c) => c.category === filter);
  }, [courses, filter]);

  const activeCourse = useMemo(
    () => courses.find((c) => c.id === selectedCourseId) || courses[0],
    [courses, selectedCourseId]
  );

  const flagshipHeroCourse = courses[0];

  async function performSyllabusDownload(slug: string) {
    try {
      const res = await fetch(`/api/syllabus/${encodeURIComponent(slug)}`, {
        method: "GET",
        credentials: "include",
      });
      if (res.status === 401) {
        const target = courses.find((c) => c.slug === slug || c.id === slug);
        setSyllabusModal({
          open: true,
          slug,
          title: target?.shortTitle || slug,
        });
        toast({
          title: "Sign in required",
          description: "Please log in to download the official syllabus PDF.",
          kind: "info",
        });
        return;
      }
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        toast({
          title: "Download failed",
          description: err.error || "Could not generate syllabus PDF.",
          kind: "error",
        });
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `DubeyIT-${slug}-syllabus.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      trackEvent("syllabus_download", { course_slug: slug });
      toast({
        title: "Syllabus PDF downloaded",
        description: "Your download has been logged with your account.",
        kind: "success",
      });
    } catch {
      toast({
        title: "Network error",
        description: "Unable to download syllabus PDF right now.",
        kind: "error",
      });
    }
  }

  function requestSyllabusDownload(course: Course) {
    if (!user) {
      setSyllabusModal({
        open: true,
        slug: course.slug,
        title: course.shortTitle,
      });
      return;
    }
    void performSyllabusDownload(course.slug);
  }

  // Handle redirect return from /portal?redirect=/institute&action=syllabus&slug=...
  useEffect(() => {
    if (!user || typeof window === "undefined") return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("action") === "syllabus") {
      const slug = params.get("slug");
      if (slug) {
        void performSyllabusDownload(slug);
        params.delete("action");
        params.delete("slug");
        const nextUrl = `${window.location.pathname}${params.toString() ? `?${params.toString()}` : ""}${window.location.hash}`;
        window.history.replaceState({}, "", nextUrl);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  function toggleModule(modId: string) {
    setExpandedModules((prev) => ({ ...prev, [modId]: !prev[modId] }));
  }

  if (!activeCourse) return null;

  return (
    <div className="min-h-screen flex flex-col bg-slate-50">
      <PortalNavbar
        brandTitle="Dubey IT Institute"
        brandHref="/institute"
        accent="indigo"
        items={[
          { label: "Courses", href: "#courses" },
          { label: "Syllabus", href: "#syllabus" },
          { label: "Batches", href: "#batches" },
          { label: "Enroll", href: "#enroll" },
        ]}
        ctaLabel={user ? "My Portal" : "Student Login"}
        ctaHref={user ? "/portal/student" : "/portal"}
      />

      {/* Hero Section */}
      <section className="relative overflow-hidden bg-navy-950 text-white py-16 sm:py-20">
        <div className="pointer-events-none absolute inset-0 bg-grid-dark opacity-70" />
        <div className="pointer-events-none absolute -top-24 right-0 h-80 w-80 rounded-full bg-indigo-600/30 blur-[100px]" />
        <div className="pointer-events-none absolute bottom-0 left-0 h-72 w-72 rounded-full bg-cyan-500/20 blur-[90px]" />

        <div className="container relative z-10 grid gap-10 lg:grid-cols-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.45 }}
            className="lg:col-span-7 space-y-5"
          >
            <div className="inline-flex items-center gap-2 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-200">
              <Sparkles className="h-3.5 w-3.5 text-cyan-300" />
              Hybrid Cohorts · Thane West Lab + Live Online Pan-India
            </div>

            <h1 className="text-3xl sm:text-5xl font-bold tracking-tight leading-[1.1]">
              Build Career-Ready Skills in{" "}
              <span className="bg-gradient-to-r from-indigo-300 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
                AI, Embedded IoT &amp; Full-Stack
              </span>
            </h1>

            <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
              Learn directly from founder <strong className="text-white">{BUSINESS.founder}</strong>{" "}
              and specialist trainers. Every lecture features verified two-step attendance, topic
              sign-off tracking, automated weekly parent updates, and official PDF fee receipts.
            </p>

            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="#courses"
                className="inline-flex h-11 items-center justify-center rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white shadow-lg shadow-indigo-600/25 hover:bg-indigo-500 transition-all"
              >
                Explore {courses.length} Programs
              </a>
              <a
                href="#enroll"
                className="inline-flex h-11 items-center justify-center rounded-xl border border-slate-700 bg-slate-900/80 px-6 text-sm font-semibold text-slate-100 hover:bg-slate-800 transition-all"
              >
                Direct Enrollment
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                Udyam MSME: {BUSINESS.registrations.udyam}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-cyan-400" />
                Patlipada, G. B. Road, Thane West
              </span>
            </div>
          </motion.div>

          {/* Featured Flagship Highlight Card — Direct Standard Price Only */}
          {flagshipHeroCourse ? (
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, delay: 0.1 }}
              className="lg:col-span-5"
            >
              <div className="rounded-2xl border border-indigo-400/25 bg-slate-900/80 p-6 backdrop-blur-lg shadow-2xl space-y-4">
                <div className="flex items-center justify-between">
                  <Badge variant="dark" className="border-indigo-400/40 text-indigo-200">
                    Flagship Cohort
                  </Badge>
                  <span className="text-xs font-mono text-emerald-300">
                    {flagshipHeroCourse.seatsLeft} Seats Left
                  </span>
                </div>
                <h2 className="text-xl font-bold text-white">{flagshipHeroCourse.title}</h2>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {flagshipHeroCourse.tagline}
                </p>
                <div className="rounded-xl border border-slate-800 bg-navy-950/70 p-4 flex items-center justify-between">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-slate-400">
                      Standard Program Fee
                    </p>
                    <p className="text-2xl font-bold text-cyan-300">
                      {formatINR(flagshipHeroCourse.standardFee)}
                    </p>
                  </div>
                  <div className="text-right text-[11px] text-slate-400">
                    <p>{flagshipHeroCourse.duration}</p>
                    <p className="text-slate-300 font-medium">{flagshipHeroCourse.totalHours}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                  Transparent direct pricing · Official Non-GST PDF receipt
                </div>
                <button
                  type="button"
                  onClick={() => requestSyllabusDownload(flagshipHeroCourse)}
                  className="flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-white text-navy-950 text-sm font-semibold hover:bg-slate-100 transition-colors"
                >
                  {user ? <Download className="h-4 w-4" /> : <Lock className="h-4 w-4 text-indigo-600" />}
                  {user ? "Download Syllabus PDF" : "Login to Download Syllabus PDF"}
                </button>
              </div>
            </motion.div>
          ) : null}
        </div>
      </section>

      {/* Accountability Strip */}
      <section className="border-b border-slate-200 bg-white py-6">
        <div className="container grid gap-4 sm:grid-cols-3 text-xs sm:text-sm">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <CheckCircle2 className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-slate-900">2-Step Attendance Sign-Off</p>
              <p className="text-xs text-slate-500">Faculty marks Present → Student ticks topics</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-cyan-50 text-cyan-600">
              <Star className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-slate-900">Per-Lecture Rating &amp; Feedback</p>
              <p className="text-xs text-slate-500">Immutable quality audit on every session</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <p className="font-semibold text-slate-900">Sunday 7 PM Parent Reports</p>
              <p className="text-xs text-slate-500">Auto-sent via Email &amp; WhatsApp Cloud API</p>
            </div>
          </div>
        </div>
      </section>

      {/* Course Catalog */}
      <section id="courses" className="py-16">
        <div className="container">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <Badge variant="default" className="mb-2">
                Direct Standard Pricing
              </Badge>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                Complete Course Directory
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Select any program to inspect its module-by-module syllabus, download its PDF, or enroll directly.
              </p>
            </div>

            <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm self-start">
              {[
                { key: "all", label: `All (${courses.length})` },
                { key: "flagship", label: `Founder-Led (${courses.filter((c) => c.category === "flagship").length})` },
                { key: "specialist", label: `Specialist (${courses.filter((c) => c.category === "specialist").length})` },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setFilter(tab.key as "all" | "flagship" | "specialist")}
                  className={cn(
                    "rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all",
                    filter === tab.key
                      ? "bg-indigo-600 text-white shadow-sm"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredCourses.map((course) => {
              const isSelected = course.id === activeCourse.id;
              return (
                <div
                  key={course.id}
                  id={course.slug}
                  className={cn(
                    "flex flex-col rounded-2xl border bg-white p-6 transition-all shadow-sm hover:shadow-md",
                    isSelected
                      ? "border-indigo-500 ring-2 ring-indigo-500/15"
                      : "border-slate-200"
                  )}
                >
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <Badge variant={course.category === "flagship" ? "default" : "slate"}>
                      {course.instructorType}
                    </Badge>
                    <span className="text-[11px] font-mono text-slate-500">{course.duration}</span>
                  </div>

                  <h3 className="text-lg font-bold text-slate-900 leading-snug">
                    {course.shortTitle}
                  </h3>
                  <p className="mt-1.5 text-xs text-slate-600 leading-relaxed flex-1">
                    {course.tagline}
                  </p>

                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {course.tools.slice(0, 4).map((tool) => (
                      <span
                        key={tool}
                        className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                      >
                        {tool}
                      </span>
                    ))}
                    {course.tools.length > 4 ? (
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-medium text-slate-500">
                        +{course.tools.length - 4} more
                      </span>
                    ) : null}
                  </div>

                  <div className="mt-5 pt-4 border-t border-slate-100 flex items-end justify-between">
                    <div>
                      <p className="text-[10px] uppercase text-slate-400">Standard Fee</p>
                      <p className="text-lg font-bold text-indigo-700">
                        {formatINR(course.standardFee)}
                      </p>
                    </div>
                    <Button
                      size="sm"
                      variant={isSelected ? "default" : "outline"}
                      onClick={() => {
                        setSelectedCourseId(course.id);
                        setExpandedModules({ [course.modules[0]?.id || "m1"]: true });
                        document.getElementById("syllabus")?.scrollIntoView({ behavior: "smooth" });
                      }}
                    >
                      {isSelected ? "Selected" : "View Syllabus"}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Interactive Syllabus Explorer */}
      <section id="syllabus" className="py-16 bg-white border-y border-slate-200">
        <div className="container grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-6">
            <div>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <Badge variant="default">{activeCourse.instructorType}</Badge>
                <Badge variant="emerald">{activeCourse.level}</Badge>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                {activeCourse.title}
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {activeCourse.description}
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <Clock className="h-4 w-4 text-indigo-600 mb-1" />
                <p className="font-semibold text-slate-900">{activeCourse.totalHours}</p>
                <p className="text-slate-500">{activeCourse.duration}</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                <Calendar className="h-4 w-4 text-cyan-600 mb-1" />
                <p className="font-semibold text-slate-900">{activeCourse.nextBatchDate}</p>
                <p className="text-slate-500">{activeCourse.seatsLeft} seats left</p>
              </div>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 col-span-2 sm:col-span-1">
                <BookOpen className="h-4 w-4 text-emerald-600 mb-1" />
                <p className="font-semibold text-slate-900">{activeCourse.modules.length} Modules</p>
                <p className="text-slate-500">Live + Lab Projects</p>
              </div>
            </div>

            <div className="space-y-3">
              {activeCourse.modules
                .filter((m) => m.isVisible !== false)
                .map((mod) => {
                const open = Boolean(expandedModules[mod.id]);
                return (
                  <div
                    key={mod.id}
                    className="rounded-xl border border-slate-200 bg-slate-50/50 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => toggleModule(mod.id)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left hover:bg-slate-100/70 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-indigo-600 text-xs font-bold text-white">
                          {mod.moduleNumber}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-semibold text-slate-900 truncate">
                            {mod.title}
                          </p>
                          <p className="text-[11px] text-slate-500">{mod.durationWeeks}</p>
                        </div>
                      </div>
                      <ChevronDown
                        className={cn(
                          "h-4 w-4 shrink-0 text-slate-500 transition-transform",
                          open && "rotate-180 text-indigo-600"
                        )}
                      />
                    </button>
                    <AnimatePresence initial={false}>
                      {open ? (
                        <motion.div
                          initial={{ height: 0, opacity: 0 }}
                          animate={{ height: "auto", opacity: 1 }}
                          exit={{ height: 0, opacity: 0 }}
                          transition={{ duration: 0.18 }}
                        >
                          <div className="px-4 pb-4 pt-2 border-t border-slate-200/70 bg-white space-y-2">
                            <ul className="space-y-1.5 text-xs sm:text-sm text-slate-700">
                              {mod.topics.map((topic) => (
                                <li key={topic} className="flex items-start gap-2">
                                  <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0 mt-0.5" />
                                  <span>{topic}</span>
                                </li>
                              ))}
                            </ul>
                            {mod.outcome ? (
                              <p className="mt-2 rounded-lg bg-indigo-50 px-3 py-2 text-xs text-indigo-900">
                                <strong>Outcome:</strong> {mod.outcome}
                              </p>
                            ) : null}
                          </div>
                        </motion.div>
                      ) : null}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => requestSyllabusDownload(activeCourse)}
                className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-900 hover:bg-slate-50 transition-colors"
              >
                {user ? (
                  <Download className="h-4 w-4 text-indigo-600" />
                ) : (
                  <Lock className="h-4 w-4 text-indigo-600" />
                )}
                {user ? "Download Branded Syllabus PDF" : "Login to Download Syllabus"}
              </button>
              <a
                href={BUSINESS.whatsappUrl(
                  `Hi Dubey IT Institute, I want syllabus & batch info for ${activeCourse.title}.`
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 transition-colors"
              >
                Chat on WhatsApp
              </a>
            </div>
          </div>

          {/* Direct Standard Fee Enrollment Panel (NO public discounts or calculators) */}
          <div id="enroll" className="lg:col-span-5">
            <div className="sticky top-24 rounded-2xl border border-indigo-200 bg-white p-6 shadow-lg space-y-5">
              <div className="flex items-center gap-2.5">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
                  <CreditCard className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">Direct Program Enrollment</h3>
                  <p className="text-xs text-slate-500">Official Non-GST PDF receipt (`DIT-YYYY-XXXX`)</p>
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="course-select" className="text-xs font-semibold text-slate-700">
                  Selected Program
                </label>
                <select
                  id="course-select"
                  value={activeCourse.id}
                  onChange={(e) => setSelectedCourseId(e.target.value)}
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.shortTitle} ({c.duration}) — {formatINR(c.standardFee)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 space-y-2 text-xs">
                <div className="flex justify-between text-slate-600">
                  <span>Duration</span>
                  <span className="font-medium text-slate-900">{activeCourse.duration}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Mode</span>
                  <span className="font-medium text-slate-900">{activeCourse.mode}</span>
                </div>
                <div className="flex justify-between pt-2.5 border-t border-slate-200 text-base font-bold text-slate-900">
                  <span>Standard Course Fee</span>
                  <span className="text-indigo-700">{formatINR(activeCourse.standardFee)}</span>
                </div>
              </div>

              <div className="space-y-3">
                <Input
                  placeholder="Student full name"
                  value={studentForm.name}
                  onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <Input
                    type="email"
                    placeholder="Email for receipt"
                    value={studentForm.email}
                    onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
                  />
                  <Input
                    placeholder="WhatsApp (+91)"
                    value={studentForm.phone}
                    onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
                  />
                </div>
              </div>

              <RazorpayPayButton
                label={`Enroll Now · Pay ${formatINR(activeCourse.standardFee)}`}
                purposeType="course_fee"
                itemId={activeCourse.id}
                itemTitle={activeCourse.shortTitle}
                amount={activeCourse.standardFee}
                totalFee={activeCourse.standardFee}
                payerUid={user?.uid}
                payerName={studentForm.name || user?.displayName || "Prospective Student"}
                payerEmail={studentForm.email || user?.email || "student@dubeyitgroup.in"}
                payerPhone={studentForm.phone || undefined}
                size="lg"
                className="w-full"
              />

              <p className="text-[11px] text-center text-slate-500 leading-relaxed">
                Public checkout is billed at the direct standard fee. Have an Admin-approved fee
                plan?{" "}
                <Link href="/portal/student" className="text-indigo-600 font-semibold hover:underline">
                  Pay inside Student Portal →
                </Link>
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Upcoming Batches Table */}
      <section id="batches" className="py-16">
        <div className="container">
          <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Upcoming Live Cohorts</h2>
              <p className="text-sm text-slate-600 mt-1">
                Attend in-person at Patlipada, Thane West or join interactively online from anywhere in India.
              </p>
            </div>
            <Link href="/portal" className="text-sm font-semibold text-indigo-600 hover:underline">
              Existing Student? Login →
            </Link>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500 border-b border-slate-200">
                <tr>
                  <th className="px-5 py-3.5">Program</th>
                  <th className="px-5 py-3.5">Schedule</th>
                  <th className="px-5 py-3.5">Start Date</th>
                  <th className="px-5 py-3.5">Standard Fee</th>
                  <th className="px-5 py-3.5">Availability</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {courses.slice(0, 6).map((course) => (
                  <tr key={course.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-4 font-semibold text-slate-900">{course.shortTitle}</td>
                    <td className="px-5 py-4 text-slate-600 text-xs">{course.schedule}</td>
                    <td className="px-5 py-4 font-mono text-xs text-slate-700">{course.nextBatchDate}</td>
                    <td className="px-5 py-4 font-semibold text-indigo-700">
                      {formatINR(course.standardFee)}
                    </td>
                    <td className="px-5 py-4">
                      <Badge variant={course.seatsLeft <= 7 ? "amber" : "emerald"}>
                        {course.seatsLeft} seats left
                      </Badge>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setSelectedCourseId(course.id);
                          document.getElementById("enroll")?.scrollIntoView({ behavior: "smooth" });
                        }}
                      >
                        Enroll
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Free Counseling Inquiry Section */}
      <section className="py-16 bg-white border-t border-slate-200">
        <div className="container max-w-2xl">
          <div className="text-center mb-8">
            <h2 className="text-2xl font-bold text-slate-900">Request a Free Counseling Call</h2>
            <p className="text-sm text-slate-600 mt-1.5">
              Confused between AI/ML, Embedded IoT, or Full-Stack? Talk directly with {BUSINESS.founder}.
            </p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-slate-50/60 p-6 sm:p-8 shadow-sm">
            <InquiryForm
              source="institute"
              defaultSubject={`Counseling: ${activeCourse.shortTitle}`}
              submitLabel="Book Free Counseling Callback"
            />
          </div>
        </div>
      </section>

      <FeedbackShowcase
        items={feedbackItems}
        verticalFilter="Institute"
        title="Student Audio, Video & Text Reviews"
        subtitle="Verified learners sharing honest feedback on our live coding, STM32/ESP32 lab sessions, and 2-step attendance system."
      />
      <FaqSection faqs={faqs} />
      <GroupFooter portalName={BUSINESS.entities.institute} currentPath="/institute" />

      <SyllabusAuthModal
        open={syllabusModal.open}
        courseSlug={syllabusModal.slug}
        courseTitle={syllabusModal.title}
        onClose={() => setSyllabusModal((prev) => ({ ...prev, open: false }))}
        onAuthenticatedDownload={(slug) => {
          void performSyllabusDownload(slug);
        }}
      />
    </div>
  );
}
