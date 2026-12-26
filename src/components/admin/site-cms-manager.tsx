"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Save,
  Plus,
  Trash2,
  ExternalLink,
  Home,
  BookOpen,
  Cpu,
  Briefcase,
  Globe,
  Loader2,
  Eye,
  EyeOff,
  Mic,
  Video,
  MessageSquareQuote,
  CheckCircle2,
  XCircle,
  Copy,
  RefreshCw,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/components/ui/toast";
import { DEFAULT_CONTACT_CMS, DEFAULT_HOMEPAGE_CMS } from "@/data/site-content";
import { INSTITUTE_FAQS, SEEDED_COURSES } from "@/data/courses";
import { SEEDED_PRODUCTS, STORE_FAQS } from "@/data/store";
import { SEEDED_PORTFOLIO, SEEDED_SERVICES, SERVICES_FAQS } from "@/data/services";
import { CORPORATE_FAQS, SEEDED_CORPORATE_PROGRAMS } from "@/data/corporate";
import { cn } from "@/lib/utils";
import type {
  ContactCMS,
  CorporateCMS,
  Course,
  CoursesCMS,
  FeedbackItem,
  FeedbackMediaType,
  FeedbackSubmission,
  HomepageCMS,
  HomepageSectionVisibility,
  Product,
  ServicesCMS,
  SiteContentSection,
  StoreCMS,
} from "@/types";

type CmsTab = "homepage" | "courses" | "store" | "services";

function VisibilityToggle({
  visible,
  onToggle,
  label,
}: {
  visible: boolean;
  onToggle: () => void;
  label?: string;
}) {
  return (
    <button
      type="button"
      onClick={onToggle}
      title={visible ? "Click to hide from public site" : "Click to show on public site"}
      className={cn(
        "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-all",
        visible
          ? "border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
          : "border-slate-300 bg-slate-200/80 text-slate-600 hover:bg-slate-300/70"
      )}
    >
      {visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
      {label || (visible ? "Visible" : "Hidden")}
    </button>
  );
}

export function SiteCmsManager() {
  const { toast } = useToast();
  const [tab, setTab] = useState<CmsTab>("homepage");
  const [saving, setSaving] = useState(false);

  const [homepage, setHomepage] = useState<HomepageCMS>(DEFAULT_HOMEPAGE_CMS);
  const [coursesCms, setCoursesCms] = useState<CoursesCMS>({
    courses: SEEDED_COURSES,
    faqs: INSTITUTE_FAQS,
  });
  const [storeCms, setStoreCms] = useState<StoreCMS>({
    products: SEEDED_PRODUCTS,
    faqs: STORE_FAQS,
  });
  const [servicesCms, setServicesCms] = useState<ServicesCMS>({
    services: SEEDED_SERVICES,
    portfolio: SEEDED_PORTFOLIO,
    faqs: SERVICES_FAQS,
  });
  const [corporateCms, setCorporateCms] = useState<CorporateCMS>({
    programs: SEEDED_CORPORATE_PROGRAMS,
    faqs: CORPORATE_FAQS,
  });
  const [contactCms, setContactCms] = useState<ContactCMS>(DEFAULT_CONTACT_CMS);
  const [editingCourseIdx, setEditingCourseIdx] = useState<number>(0);
  const [submissions, setSubmissions] = useState<FeedbackSubmission[]>([]);
  const [loadingSubmissions, setLoadingSubmissions] = useState(false);
  const [moderatingId, setModeratingId] = useState<string | null>(null);

  async function loadFeedbackSubmissions() {
    setLoadingSubmissions(true);
    try {
      const res = await fetch("/api/feedback", { credentials: "include" });
      if (!res.ok) return;
      const d = await res.json();
      if (Array.isArray(d.submissions)) setSubmissions(d.submissions);
    } catch {
      // ignore transient network errors
    } finally {
      setLoadingSubmissions(false);
    }
  }

  useEffect(() => {
    fetch("/api/cms")
      .then((r) => r.json())
      .then((d) => {
        if (d.homepage) setHomepage(d.homepage);
        if (d.courses) setCoursesCms(d.courses);
        if (d.store) setStoreCms(d.store);
        if (d.services) setServicesCms(d.services);
        if (d.corporate) setCorporateCms(d.corporate);
        if (d.contact) setContactCms(d.contact);
      })
      .catch(() => {});
    void loadFeedbackSubmissions();
  }, []);

  async function moderateSubmission(id: string, action: "approve" | "reject") {
    setModeratingId(id);
    try {
      const res = await fetch("/api/feedback", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ id, action }),
      });
      const result = await res.json();
      if (!res.ok) {
        toast({ title: "Moderation failed", description: result.error, kind: "error" });
        return;
      }
      setSubmissions((prev) =>
        prev.map((s) => (s.id === id ? { ...s, status: result.status } : s))
      );
      if (action === "approve" && result.publishedItem) {
        setHomepage((prev) => ({
          ...prev,
          feedbackItems: [
            result.publishedItem as FeedbackItem,
            ...(prev.feedbackItems || []).filter((f) => f.id !== result.publishedItem.id),
          ],
        }));
      }
      toast({
        title: action === "approve" ? "Review approved & published live!" : "Review rejected",
        description: result.message,
        kind: "success",
      });
    } catch {
      toast({ title: "Network error moderating feedback", kind: "error" });
    } finally {
      setModeratingId(null);
    }
  }

  function copyFeedbackLink() {
    const url = `${window.location.origin}/feedback`;
    void navigator.clipboard?.writeText(url);
    toast({ title: "Copied /feedback link!", description: url, kind: "success" });
  }

  async function saveSection(section: SiteContentSection, data: unknown) {
    setSaving(true);
    try {
      const res = await fetch("/api/cms", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ section, data }),
      });
      const result = await res.json();
      if (!res.ok) {
        toast({ title: "CMS Save Failed", description: result.error, kind: "error" });
        return;
      }
      toast({
        title: `Saved "${section}" CMS!`,
        description: result.message || "Public site updated immediately.",
        kind: "success",
      });
    } catch {
      toast({ title: "Network error saving CMS", kind: "error" });
    } finally {
      setSaving(false);
    }
  }

  function toggleSection(key: keyof HomepageSectionVisibility) {
    const current = homepage.sectionVisibility?.[key] !== false;
    setHomepage({
      ...homepage,
      sectionVisibility: {
        ...homepage.sectionVisibility,
        [key]: !current,
      },
    });
  }

  function addCourse() {
    const newCourse: Course = {
      id: `course-${Date.now()}`,
      slug: `new-program-${coursesCms.courses.length + 1}`,
      title: "New Engineering Program",
      shortTitle: "New Program",
      category: "specialist",
      instructorType: "Founder-Led",
      instructorName: "Vikas Ashok Dubey",
      tagline: "Short summary shown on course cards.",
      description: "Full description displayed in the syllabus explorer.",
      duration: "3 Months",
      totalHours: "90 Hours Live",
      schedule: "6 hrs/week (Hybrid)",
      mode: "Hybrid (Thane + Live Online)",
      standardFee: 18000,
      admissionFee: 2000,
      installmentMonths: 3,
      level: "Beginner Friendly",
      highlights: ["Live practical labs"],
      tools: ["Python"],
      modules: [
        {
          id: "m1",
          moduleNumber: 1,
          title: "Foundations Module",
          durationWeeks: "3 Weeks",
          topics: ["Core concepts", "Hands-on exercise"],
          isVisible: true,
        },
      ],
      nextBatchDate: "Upcoming",
      seatsLeft: 12,
      published: true,
      isVisible: true,
      displayOrder: coursesCms.courses.length + 1,
      accentColor: "indigo",
    };
    setCoursesCms((prev) => ({ ...prev, courses: [...prev.courses, newCourse] }));
    setEditingCourseIdx(coursesCms.courses.length);
  }

  function addProduct() {
    const newProd: Product = {
      id: `prod-${Date.now()}`,
      slug: `hardware-item-${storeCms.products.length + 1}`,
      name: "New Hardware Kit / System",
      category: "embedded-kit",
      categoryLabel: "Embedded Kits",
      shortDescription: "Pre-tested hardware kit ready for dispatch.",
      description: "Full description of the hardware kit.",
      price: 2999,
      inStock: true,
      stockCount: 10,
      badge: "New",
      specs: ["Bench tested before shipping"],
      contents: ["Main board + sensors"],
      warranty: "6 Months Testing Replacement",
      leadTime: "24–48 hrs",
      published: true,
      isVisible: true,
    };
    setStoreCms((prev) => ({ ...prev, products: [...prev.products, newProd] }));
  }

  function addFeedbackItem(type: FeedbackMediaType) {
    const nextItem: FeedbackItem = {
      id: `fb-${Date.now()}`,
      name: "Reviewer Name",
      role: "Student / Client · City",
      vertical: "Institute",
      rating: 5,
      type,
      quote: "Share their verified experience or transcript here.",
      mediaUrl: "",
      duration: type === "text" ? undefined : "01:00",
      verified: true,
      isVisible: true,
    };
    setHomepage({
      ...homepage,
      feedbackItems: [...(homepage.feedbackItems || []), nextItem],
    });
  }

  const activeCourse = coursesCms.courses[editingCourseIdx] || coursesCms.courses[0];
  const feedbackItems = homepage.feedbackItems || [];

  return (
    <div className="space-y-6">
      {/* CMS Tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "homepage" as CmsTab, label: "Homepage & Feedback", icon: Home },
            { id: "courses" as CmsTab, label: "Courses & Syllabus", icon: BookOpen },
            { id: "store" as CmsTab, label: "Hardware Store", icon: Cpu },
            { id: "services" as CmsTab, label: "Services, Corporate & Contact", icon: Briefcase },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={cn(
                  "inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-all",
                  tab === item.id
                    ? "bg-indigo-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {item.label}
              </button>
            );
          })}
        </div>

        <Link
          href={
            tab === "homepage"
              ? "/"
              : tab === "courses"
                ? "/institute"
                : tab === "store"
                  ? "/store"
                  : "/services"
          }
          target="_blank"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <Globe className="h-3.5 w-3.5 text-indigo-600" />
          Live Preview
          <ExternalLink className="h-3 w-3" />
        </Link>
      </div>

      {/* ================= HOMEPAGE SUPER-CMS ================= */}
      {tab === "homepage" ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Homepage Super-CMS (`/`)</CardTitle>
                <CardDescription>
                  Toggle section visibility (`Eye`), edit hero text, 4 portal cards, Audio/Video/Text feedback wall, counters, founder bio &amp; FAQs.
                </CardDescription>
              </div>
              <Button variant="emerald" disabled={saving} onClick={() => saveSection("homepage", homepage)}>
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                Save Homepage
              </Button>
            </div>
          </CardHeader>
          <CardContent className="space-y-6">
            {/* Master Section Visibility Controls */}
            <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4 space-y-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-indigo-900">
                Section Visibility Controls (Instant Show / Hide)
              </p>
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { key: "hero", label: "Hero Header" },
                    { key: "portalCards", label: "4 Portal Cards" },
                    { key: "ecosystemPreview", label: "Ecosystem Preview" },
                    { key: "impactStrip", label: "Impact Counters" },
                    { key: "founder", label: "Founder Spotlight" },
                    { key: "techStack", label: "Tech Stack Marquee" },
                    { key: "feedback", label: "Audio/Video/Text Feedback" },
                    { key: "faqs", label: "FAQ Accordion" },
                    { key: "ctaBanner", label: "Final CTA Banner" },
                  ] as { key: keyof HomepageSectionVisibility; label: string }[]
                ).map((s) => (
                  <VisibilityToggle
                    key={s.key}
                    label={s.label}
                    visible={homepage.sectionVisibility?.[s.key] !== false}
                    onToggle={() => toggleSection(s.key)}
                  />
                ))}
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Hero Trust Badge</Label>
                <Input
                  value={homepage.heroBadge}
                  onChange={(e) => setHomepage({ ...homepage, heroBadge: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Hero Title Prefix</Label>
                <Input
                  value={homepage.heroTitlePrefix}
                  onChange={(e) => setHomepage({ ...homepage, heroTitlePrefix: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Hero Highlight Text</Label>
                <Input
                  value={homepage.heroTitleHighlight}
                  onChange={(e) => setHomepage({ ...homepage, heroTitleHighlight: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label>Hero Subheadline</Label>
                <Input
                  value={homepage.heroSubtitle}
                  onChange={(e) => setHomepage({ ...homepage, heroSubtitle: e.target.value })}
                />
              </div>
            </div>

            {/* 4 Portal Card Controls */}
            <div className="space-y-3 border-t border-slate-100 pt-5">
              <h4 className="text-sm font-bold text-slate-900">4 Portal Selector Cards</h4>
              <div className="grid gap-4 md:grid-cols-2">
                {homepage.portalCards.map((card, idx) => (
                  <div
                    key={card.id}
                    className={cn(
                      "rounded-xl border p-4 space-y-2.5",
                      card.isVisible === false ? "border-dashed border-slate-300 bg-slate-100/60 opacity-75" : "border-slate-200 bg-slate-50/70"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="default">{card.id.toUpperCase()}</Badge>
                      <VisibilityToggle
                        visible={card.isVisible !== false}
                        onToggle={() => {
                          const next = [...homepage.portalCards];
                          next[idx] = { ...card, isVisible: card.isVisible === false };
                          setHomepage({ ...homepage, portalCards: next });
                        }}
                      />
                    </div>
                    <Input
                      value={card.title}
                      onChange={(e) => {
                        const next = [...homepage.portalCards];
                        next[idx] = { ...card, title: e.target.value };
                        setHomepage({ ...homepage, portalCards: next });
                      }}
                    />
                    <Textarea
                      value={card.description}
                      className="min-h-[60px] text-xs"
                      onChange={(e) => {
                        const next = [...homepage.portalCards];
                        next[idx] = { ...card, description: e.target.value };
                        setHomepage({ ...homepage, portalCards: next });
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Editable Impact Metrics / Trust Counters */}
            <div className="space-y-3 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Impact &amp; Trust Counters ({homepage.impactStats.length})
                  </h4>
                  <p className="text-xs text-slate-500">
                    Display 100% factual credentials now, and update real student/project counts manually as they grow. Leave Headline empty to animate numeric Value + Suffix.
                  </p>
                </div>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {homepage.impactStats.map((stat, idx) => (
                  <div
                    key={stat.id}
                    className={cn(
                      "rounded-xl border p-4 space-y-2.5",
                      stat.isVisible === false
                        ? "border-dashed border-slate-300 bg-slate-100/70 opacity-75"
                        : "border-slate-200 bg-slate-50/60"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <Badge variant="default">METRIC {idx + 1}</Badge>
                      <VisibilityToggle
                        visible={stat.isVisible !== false}
                        onToggle={() => {
                          const next = [...homepage.impactStats];
                          next[idx] = { ...stat, isVisible: stat.isVisible === false };
                          setHomepage({ ...homepage, impactStats: next });
                        }}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2 space-y-1">
                        <Label className="text-[10px]">Display Headline (e.g. 224 Hours, 100% Live)</Label>
                        <Input
                          value={stat.displayValue || ""}
                          placeholder="e.g., 224 Hours"
                          className="text-xs font-semibold"
                          onChange={(e) => {
                            const next = [...homepage.impactStats];
                            next[idx] = { ...stat, displayValue: e.target.value };
                            setHomepage({ ...homepage, impactStats: next });
                          }}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px]">Numeric Value</Label>
                        <Input
                          type="number"
                          value={stat.value}
                          className="text-xs"
                          onChange={(e) => {
                            const next = [...homepage.impactStats];
                            next[idx] = { ...stat, value: Number(e.target.value) };
                            setHomepage({ ...homepage, impactStats: next });
                          }}
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <div className="col-span-2 space-y-1">
                        <Label className="text-[10px]">Metric Label</Label>
                        <Input
                          value={stat.label}
                          className="text-xs"
                          onChange={(e) => {
                            const next = [...homepage.impactStats];
                            next[idx] = { ...stat, label: e.target.value };
                            setHomepage({ ...homepage, impactStats: next });
                          }}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-[10px]">Suffix</Label>
                        <Input
                          value={stat.suffix}
                          placeholder="+ / %"
                          className="text-xs"
                          onChange={(e) => {
                            const next = [...homepage.impactStats];
                            next[idx] = { ...stat, suffix: e.target.value };
                            setHomepage({ ...homepage, impactStats: next });
                          }}
                        />
                      </div>
                    </div>
                    <Input
                      value={stat.description}
                      placeholder="Short factual description"
                      className="text-xs"
                      onChange={(e) => {
                        const next = [...homepage.impactStats];
                        next[idx] = { ...stat, description: e.target.value };
                        setHomepage({ ...homepage, impactStats: next });
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* Multi-format Feedback Wall CMS + Pending Submissions Queue */}
            <div id="cms-feedback" className="space-y-4 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">
                    Feedback Moderation &amp; Published Reviews ({feedbackItems.length})
                  </h4>
                  <p className="text-xs text-slate-500">
                    Share <code>/feedback</code> on WhatsApp. Reviews appear publicly ONLY after you approve them here.
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button type="button" size="sm" variant="outline" onClick={copyFeedbackLink}>
                    <Copy className="h-3.5 w-3.5" /> Copy /feedback Link
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => void loadFeedbackSubmissions()}>
                    <RefreshCw className={cn("h-3.5 w-3.5", loadingSubmissions && "animate-spin")} /> Refresh Queue
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => addFeedbackItem("text")}>
                    <MessageSquareQuote className="h-3.5 w-3.5" /> + Text
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => addFeedbackItem("audio")}>
                    <Mic className="h-3.5 w-3.5" /> + Audio
                  </Button>
                  <Button type="button" size="sm" variant="outline" onClick={() => addFeedbackItem("video")}>
                    <Video className="h-3.5 w-3.5" /> + Video
                  </Button>
                </div>
              </div>

              {/* Pending User Submissions Queue (`feedback_submissions`) */}
              <div className="rounded-xl border border-amber-200 bg-amber-50/50 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-bold uppercase tracking-wider text-amber-900">
                    Pending Review Queue ({submissions.filter((s) => s.status === "pending").length} pending · {submissions.length} total)
                  </p>
                </div>
                {submissions.length === 0 ? (
                  <p className="text-xs text-amber-900/75">
                    No submissions yet. Share <code>/feedback</code> with real students, hardware buyers, or clients to collect verified reviews.
                  </p>
                ) : (
                  <div className="space-y-2.5">
                    {submissions.map((sub) => (
                      <div
                        key={sub.id}
                        className="rounded-lg border border-amber-200 bg-white p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-bold text-slate-900">{sub.name}</span>
                            <Badge variant={sub.status === "approved" ? "emerald" : sub.status === "rejected" ? "slate" : "amber"}>
                              {sub.status.toUpperCase()}
                            </Badge>
                            <span className="text-[11px] text-slate-500">
                              {sub.role}{sub.roleDetail ? ` · ${sub.roleDetail}` : ""} · {sub.rating}/5★ · {sub.type}
                            </span>
                          </div>
                          <p className="text-xs text-slate-700 leading-relaxed">&ldquo;{sub.quote}&rdquo;</p>
                          {sub.mediaUrl ? (
                            <a
                              href={sub.mediaUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-block text-[11px] font-mono text-indigo-600 hover:underline truncate max-w-md"
                            >
                              {sub.mediaUrl}
                            </a>
                          ) : null}
                        </div>
                        {sub.status === "pending" ? (
                          <div className="flex items-center gap-2 shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              variant="emerald"
                              disabled={moderatingId === sub.id}
                              onClick={() => void moderateSubmission(sub.id, "approve")}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" /> Approve &amp; Publish
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="outline"
                              disabled={moderatingId === sub.id}
                              onClick={() => void moderateSubmission(sub.id, "reject")}
                            >
                              <XCircle className="h-3.5 w-3.5 text-rose-500" /> Reject
                            </Button>
                          </div>
                        ) : null}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {feedbackItems.map((fb, idx) => (
                  <div
                    key={fb.id}
                    className={cn(
                      "rounded-xl border p-4 space-y-2.5",
                      fb.isVisible === false ? "border-dashed border-slate-300 bg-slate-100/70 opacity-75" : "border-slate-200 bg-slate-50/60"
                    )}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge variant="default">{fb.type.toUpperCase()}</Badge>
                        <select
                          value={fb.vertical}
                          className="h-7 rounded border border-slate-300 bg-white px-2 text-xs"
                          onChange={(e) => {
                            const next = [...feedbackItems];
                            next[idx] = { ...fb, vertical: e.target.value as FeedbackItem["vertical"] };
                            setHomepage({ ...homepage, feedbackItems: next });
                          }}
                        >
                          <option value="Institute">Institute</option>
                          <option value="Store">Store</option>
                          <option value="Services">Services</option>
                          <option value="Corporate">Corporate</option>
                        </select>
                      </div>
                      <div className="flex items-center gap-2">
                        <VisibilityToggle
                          visible={fb.isVisible !== false}
                          onToggle={() => {
                            const next = [...feedbackItems];
                            next[idx] = { ...fb, isVisible: fb.isVisible === false };
                            setHomepage({ ...homepage, feedbackItems: next });
                          }}
                        />
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setHomepage({
                              ...homepage,
                              feedbackItems: feedbackItems.filter((_, i) => i !== idx),
                            })
                          }
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                    </div>
                    <div className="grid gap-2 md:grid-cols-3">
                      <Input
                        value={fb.name}
                        placeholder="Reviewer Name"
                        className="text-xs"
                        onChange={(e) => {
                          const next = [...feedbackItems];
                          next[idx] = { ...fb, name: e.target.value };
                          setHomepage({ ...homepage, feedbackItems: next });
                        }}
                      />
                      <Input
                        value={fb.role}
                        placeholder="Role · City"
                        className="text-xs"
                        onChange={(e) => {
                          const next = [...feedbackItems];
                          next[idx] = { ...fb, role: e.target.value };
                          setHomepage({ ...homepage, feedbackItems: next });
                        }}
                      />
                      {fb.type !== "text" ? (
                        <Input
                          value={fb.mediaUrl || ""}
                          placeholder={fb.type === "video" ? "YouTube / MP4 URL" : "Audio MP3/WAV URL"}
                          className="text-xs font-mono"
                          onChange={(e) => {
                            const next = [...feedbackItems];
                            next[idx] = { ...fb, mediaUrl: e.target.value };
                            setHomepage({ ...homepage, feedbackItems: next });
                          }}
                        />
                      ) : (
                        <Input
                          type="number"
                          min={1}
                          max={5}
                          value={fb.rating}
                          className="text-xs"
                          onChange={(e) => {
                            const next = [...feedbackItems];
                            next[idx] = { ...fb, rating: Math.min(5, Math.max(1, Number(e.target.value))) };
                            setHomepage({ ...homepage, feedbackItems: next });
                          }}
                        />
                      )}
                    </div>
                    <Textarea
                      value={fb.quote}
                      className="min-h-[56px] text-xs"
                      onChange={(e) => {
                        const next = [...feedbackItems];
                        next[idx] = { ...fb, quote: e.target.value };
                        setHomepage({ ...homepage, feedbackItems: next });
                      }}
                    />
                  </div>
                ))}
              </div>
            </div>

            {/* FAQs */}
            <div className="space-y-3 border-t border-slate-100 pt-5">
              <div className="flex items-center justify-between">
                <h4 className="text-sm font-bold text-slate-900">Homepage FAQ Accordion</h4>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    setHomepage({
                      ...homepage,
                      faqs: [...homepage.faqs, { question: "New question?", answer: "Clear answer.", isVisible: true }],
                    })
                  }
                >
                  <Plus className="h-3.5 w-3.5" /> Add FAQ
                </Button>
              </div>
              {homepage.faqs.map((faq, idx) => (
                <div
                  key={idx}
                  className={cn(
                    "rounded-xl border p-3 space-y-2",
                    faq.isVisible === false ? "border-dashed border-slate-300 bg-slate-100/70 opacity-75" : "border-slate-200"
                  )}
                >
                  <div className="flex flex-wrap gap-2 items-center">
                    <Input
                      value={faq.question}
                      className="flex-1 text-xs font-semibold"
                      onChange={(e) => {
                        const next = [...homepage.faqs];
                        next[idx] = { ...faq, question: e.target.value };
                        setHomepage({ ...homepage, faqs: next });
                      }}
                    />
                    <VisibilityToggle
                      visible={faq.isVisible !== false}
                      onToggle={() => {
                        const next = [...homepage.faqs];
                        next[idx] = { ...faq, isVisible: faq.isVisible === false };
                        setHomepage({ ...homepage, faqs: next });
                      }}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() =>
                        setHomepage({
                          ...homepage,
                          faqs: homepage.faqs.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                    </Button>
                  </div>
                  <Textarea
                    value={faq.answer}
                    className="min-h-[52px] text-xs"
                    onChange={(e) => {
                      const next = [...homepage.faqs];
                      next[idx] = { ...faq, answer: e.target.value };
                      setHomepage({ ...homepage, faqs: next });
                    }}
                  />
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      ) : null}

      {/* ================= COURSES & SYLLABUS CMS ================= */}
      {tab === "courses" ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Courses &amp; Syllabus CMS (`/institute`)</CardTitle>
                <CardDescription>
                  Show/hide (`Eye`), add, edit, or delete courses, direct standard fees &amp; syllabus modules.
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={addCourse}>
                  <Plus className="h-4 w-4" /> Add Course
                </Button>
                <Button variant="emerald" disabled={saving} onClick={() => saveSection("courses", coursesCms)}>
                  <Save className="h-4 w-4" /> Save Courses
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-4 space-y-2">
              {coursesCms.courses.map((c, idx) => (
                <div
                  key={c.id}
                  className={cn(
                    "rounded-xl border p-3 transition-all flex items-center justify-between gap-2",
                    idx === editingCourseIdx
                      ? "border-indigo-500 bg-indigo-50"
                      : c.isVisible === false
                        ? "border-dashed border-slate-300 bg-slate-100 opacity-70"
                        : "border-slate-200 hover:bg-slate-50"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => setEditingCourseIdx(idx)}
                    className="text-left min-w-0 flex-1"
                  >
                    <p className="text-sm font-bold text-slate-900 truncate">{c.shortTitle}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      ₹{c.standardFee.toLocaleString("en-IN")} · {c.duration}
                    </p>
                  </button>
                  <VisibilityToggle
                    visible={c.isVisible !== false}
                    label={c.isVisible === false ? "Hidden" : "Shown"}
                    onToggle={() => {
                      const next = [...coursesCms.courses];
                      next[idx] = { ...c, isVisible: c.isVisible === false };
                      setCoursesCms({ ...coursesCms, courses: next });
                    }}
                  />
                </div>
              ))}
            </div>

            {activeCourse ? (
              <div className="lg:col-span-8 space-y-4 rounded-2xl border border-slate-200 bg-slate-50/50 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="default">Editing: {activeCourse.shortTitle}</Badge>
                  <div className="flex gap-2">
                    <VisibilityToggle
                      visible={activeCourse.isVisible !== false}
                      onToggle={() => {
                        const next = [...coursesCms.courses];
                        next[editingCourseIdx] = {
                          ...activeCourse,
                          isVisible: activeCourse.isVisible === false,
                        };
                        setCoursesCms({ ...coursesCms, courses: next });
                      }}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      disabled={coursesCms.courses.length <= 1}
                      onClick={() => {
                        const next = coursesCms.courses.filter((_, i) => i !== editingCourseIdx);
                        setCoursesCms({ ...coursesCms, courses: next });
                        setEditingCourseIdx(0);
                      }}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" /> Delete
                    </Button>
                  </div>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label>Full Title</Label>
                    <Input
                      value={activeCourse.title}
                      onChange={(e) => {
                        const next = [...coursesCms.courses];
                        next[editingCourseIdx] = { ...activeCourse, title: e.target.value };
                        setCoursesCms({ ...coursesCms, courses: next });
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Short Title</Label>
                    <Input
                      value={activeCourse.shortTitle}
                      onChange={(e) => {
                        const next = [...coursesCms.courses];
                        next[editingCourseIdx] = { ...activeCourse, shortTitle: e.target.value };
                        setCoursesCms({ ...coursesCms, courses: next });
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Direct Standard Fee (₹)</Label>
                    <Input
                      type="number"
                      value={activeCourse.standardFee}
                      onChange={(e) => {
                        const next = [...coursesCms.courses];
                        next[editingCourseIdx] = {
                          ...activeCourse,
                          standardFee: Number(e.target.value),
                        };
                        setCoursesCms({ ...coursesCms, courses: next });
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label>Duration</Label>
                    <Input
                      value={activeCourse.duration}
                      onChange={(e) => {
                        const next = [...coursesCms.courses];
                        next[editingCourseIdx] = { ...activeCourse, duration: e.target.value };
                        setCoursesCms({ ...coursesCms, courses: next });
                      }}
                    />
                  </div>
                </div>

                <div className="space-y-3 border-t border-slate-200 pt-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                      Syllabus Modules ({activeCourse.modules.length})
                    </h4>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const next = [...coursesCms.courses];
                        next[editingCourseIdx] = {
                          ...activeCourse,
                          modules: [
                            ...activeCourse.modules,
                            {
                              id: `m-${Date.now()}`,
                              moduleNumber: activeCourse.modules.length + 1,
                              title: "New Module",
                              durationWeeks: "2 Weeks",
                              topics: ["Topic 1"],
                              isVisible: true,
                            },
                          ],
                        };
                        setCoursesCms({ ...coursesCms, courses: next });
                      }}
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Module
                    </Button>
                  </div>
                  {activeCourse.modules.map((mod, mIdx) => (
                    <div
                      key={mod.id}
                      className={cn(
                        "rounded-xl border p-3 space-y-2",
                        mod.isVisible === false ? "border-dashed border-slate-300 bg-slate-100 opacity-70" : "border-slate-200 bg-white"
                      )}
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <Input
                          className="flex-1 text-xs font-semibold"
                          value={mod.title}
                          onChange={(e) => {
                            const next = [...coursesCms.courses];
                            const mods = [...activeCourse.modules];
                            mods[mIdx] = { ...mod, title: e.target.value };
                            next[editingCourseIdx] = { ...activeCourse, modules: mods };
                            setCoursesCms({ ...coursesCms, courses: next });
                          }}
                        />
                        <VisibilityToggle
                          visible={mod.isVisible !== false}
                          onToggle={() => {
                            const next = [...coursesCms.courses];
                            const mods = [...activeCourse.modules];
                            mods[mIdx] = { ...mod, isVisible: mod.isVisible === false };
                            next[editingCourseIdx] = { ...activeCourse, modules: mods };
                            setCoursesCms({ ...coursesCms, courses: next });
                          }}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            const next = [...coursesCms.courses];
                            next[editingCourseIdx] = {
                              ...activeCourse,
                              modules: activeCourse.modules.filter((_, i) => i !== mIdx),
                            };
                            setCoursesCms({ ...coursesCms, courses: next });
                          }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-rose-500" />
                        </Button>
                      </div>
                      <Textarea
                        className="min-h-[56px] text-xs font-mono"
                        value={mod.topics.join("\n")}
                        onChange={(e) => {
                          const next = [...coursesCms.courses];
                          const mods = [...activeCourse.modules];
                          mods[mIdx] = {
                            ...mod,
                            topics: e.target.value.split("\n").filter((l) => l.trim().length > 0),
                          };
                          next[editingCourseIdx] = { ...activeCourse, modules: mods };
                          setCoursesCms({ ...coursesCms, courses: next });
                        }}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </CardContent>
        </Card>
      ) : null}

      {/* ================= STORE CMS ================= */}
      {tab === "store" ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <CardTitle>Hardware Store CMS (`/store`)</CardTitle>
                <CardDescription>
                  Show/hide (`Eye`), add, edit, or delete kits, custom PCs, prices &amp; stock status.
                </CardDescription>
              </div>
              <div className="flex gap-2">
                <Button type="button" variant="outline" onClick={addProduct}>
                  <Plus className="h-4 w-4" /> Add Product
                </Button>
                <Button variant="emerald" disabled={saving} onClick={() => saveSection("store", storeCms)}>
                  <Save className="h-4 w-4" /> Save Store
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {storeCms.products.map((prod, idx) => (
              <div
                key={prod.id}
                className={cn(
                  "rounded-xl border p-4 space-y-3",
                  prod.isVisible === false ? "border-dashed border-slate-300 bg-slate-100/75 opacity-75" : "border-slate-200 bg-slate-50/60"
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Badge variant="emerald">{prod.categoryLabel}</Badge>
                  <div className="flex items-center gap-2">
                    <VisibilityToggle
                      visible={prod.isVisible !== false}
                      onToggle={() => {
                        const next = [...storeCms.products];
                        next[idx] = { ...prod, isVisible: prod.isVisible === false };
                        setStoreCms({ ...storeCms, products: next });
                      }}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        setStoreCms({
                          ...storeCms,
                          products: storeCms.products.filter((_, i) => i !== idx),
                        })
                      }
                    >
                      <Trash2 className="h-4 w-4 text-rose-500" />
                    </Button>
                  </div>
                </div>
                <div className="grid gap-3 md:grid-cols-4 items-end">
                  <div className="md:col-span-2 space-y-1">
                    <Label className="text-xs">Product Name</Label>
                    <Input
                      value={prod.name}
                      onChange={(e) => {
                        const next = [...storeCms.products];
                        next[idx] = { ...prod, name: e.target.value };
                        setStoreCms({ ...storeCms, products: next });
                      }}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Standard Price (₹)</Label>
                    <Input
                      type="number"
                      value={prod.price}
                      onChange={(e) => {
                        const next = [...storeCms.products];
                        next[idx] = { ...prod, price: Number(e.target.value) };
                        setStoreCms({ ...storeCms, products: next });
                      }}
                    />
                  </div>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer h-10">
                    <input
                      type="checkbox"
                      checked={prod.inStock}
                      className="accent-emerald-600"
                      onChange={(e) => {
                        const next = [...storeCms.products];
                        next[idx] = { ...prod, inStock: e.target.checked };
                        setStoreCms({ ...storeCms, products: next });
                      }}
                    />
                    In Stock ({prod.stockCount})
                  </label>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      {/* ================= SERVICES, CORPORATE & CONTACT CMS ================= */}
      {tab === "services" ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>IT Services &amp; Portfolio CMS (`/services`)</CardTitle>
                <Button variant="emerald" disabled={saving} onClick={() => saveSection("services", servicesCms)}>
                  <Save className="h-4 w-4" /> Save Services
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              {servicesCms.services.map((svc, idx) => (
                <div
                  key={svc.id}
                  className={cn(
                    "rounded-xl border p-4 space-y-2.5",
                    svc.isVisible === false ? "border-dashed border-slate-300 bg-slate-100/75 opacity-75" : "border-slate-200 bg-slate-50/50"
                  )}
                >
                  <div className="flex justify-between items-center">
                    <Badge variant="blue">{svc.category}</Badge>
                    <VisibilityToggle
                      visible={svc.isVisible !== false}
                      onToggle={() => {
                        const next = [...servicesCms.services];
                        next[idx] = { ...svc, isVisible: svc.isVisible === false };
                        setServicesCms({ ...servicesCms, services: next });
                      }}
                    />
                  </div>
                  <div className="grid gap-3 md:grid-cols-3">
                    <Input
                      value={svc.title}
                      onChange={(e) => {
                        const next = [...servicesCms.services];
                        next[idx] = { ...svc, title: e.target.value };
                        setServicesCms({ ...servicesCms, services: next });
                      }}
                    />
                    <Input
                      value={svc.startingPrice}
                      onChange={(e) => {
                        const next = [...servicesCms.services];
                        next[idx] = { ...svc, startingPrice: e.target.value };
                        setServicesCms({ ...servicesCms, services: next });
                      }}
                    />
                    <Input
                      value={svc.timeline}
                      onChange={(e) => {
                        const next = [...servicesCms.services];
                        next[idx] = { ...svc, timeline: e.target.value };
                        setServicesCms({ ...servicesCms, services: next });
                      }}
                    />
                  </div>
                </div>
              ))}

              <div className="border-t border-slate-200 pt-4 space-y-2.5">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-600">
                  Portfolio Projects
                </h4>
                {servicesCms.portfolio.map((item, idx) => (
                  <div
                    key={item.id}
                    className={cn(
                      "rounded-xl border p-3 flex flex-wrap items-center justify-between gap-2",
                      item.isVisible === false ? "border-dashed border-slate-300 bg-slate-100 opacity-70" : "border-slate-200"
                    )}
                  >
                    <Input
                      value={item.title}
                      className="flex-1 text-xs font-semibold"
                      onChange={(e) => {
                        const next = [...servicesCms.portfolio];
                        next[idx] = { ...item, title: e.target.value };
                        setServicesCms({ ...servicesCms, portfolio: next });
                      }}
                    />
                    <VisibilityToggle
                      visible={item.isVisible !== false}
                      onToggle={() => {
                        const next = [...servicesCms.portfolio];
                        next[idx] = { ...item, isVisible: item.isVisible === false };
                        setServicesCms({ ...servicesCms, portfolio: next });
                      }}
                    />
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Corporate &amp; College Packages CMS (`/corporate`)</CardTitle>
                <Button variant="emerald" disabled={saving} onClick={() => saveSection("corporate", corporateCms)}>
                  <Save className="h-4 w-4" /> Save Corporate
                </Button>
              </div>
            </CardHeader>
            <CardContent className="space-y-3">
              {corporateCms.programs.map((prog, idx) => (
                <div
                  key={prog.id}
                  className={cn(
                    "rounded-xl border p-4 space-y-2",
                    prog.isVisible === false ? "border-dashed border-slate-300 bg-slate-100 opacity-70" : "border-slate-200 bg-slate-50/50"
                  )}
                >
                  <div className="flex justify-between items-center gap-2">
                    <Input
                      value={prog.title}
                      className="flex-1 font-semibold text-sm"
                      onChange={(e) => {
                        const next = [...corporateCms.programs];
                        next[idx] = { ...prog, title: e.target.value };
                        setCorporateCms({ ...corporateCms, programs: next });
                      }}
                    />
                    <VisibilityToggle
                      visible={prog.isVisible !== false}
                      onToggle={() => {
                        const next = [...corporateCms.programs];
                        next[idx] = { ...prog, isVisible: prog.isVisible === false };
                        setCorporateCms({ ...corporateCms, programs: next });
                      }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <CardTitle>Global Contact &amp; Registrations</CardTitle>
                <Button variant="emerald" disabled={saving} onClick={() => saveSection("contact", contactCms)}>
                  <Save className="h-4 w-4" /> Save Contact
                </Button>
              </div>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1">
                <Label>Phone</Label>
                <Input
                  value={contactCms.phone}
                  onChange={(e) => setContactCms({ ...contactCms, phone: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Email</Label>
                <Input
                  value={contactCms.email}
                  onChange={(e) => setContactCms({ ...contactCms, email: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Udyam MSME #</Label>
                <Input
                  value={contactCms.udyam}
                  onChange={(e) => setContactCms({ ...contactCms, udyam: e.target.value })}
                />
              </div>
              <div className="space-y-1">
                <Label>Gumasta #</Label>
                <Input
                  value={contactCms.gumasta}
                  onChange={(e) => setContactCms({ ...contactCms, gumasta: e.target.value })}
                />
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}
    </div>
  );
}
