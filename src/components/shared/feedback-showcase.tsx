"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "framer-motion";
import {
  Star,
  Play,
  Pause,
  Mic,
  Video,
  MessageSquareQuote,
  BadgeCheck,
  Volume2,
  X,
  Sparkles,
  ShieldCheck,
  ArrowRight,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { FeedbackItem, FeedbackMediaType } from "@/types";

const EQUALIZER_BARS = [35, 70, 48, 92, 60, 84, 42, 76, 55, 88, 40, 68, 95, 52, 74, 45];

function getYouTubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes("youtu.be")) {
      const id = parsed.pathname.slice(1);
      return id ? `https://www.youtube-nocookie.com/embed/${id}?autoplay=1` : null;
    }
    if (parsed.hostname.includes("youtube.com")) {
      const v = parsed.searchParams.get("v");
      if (v) return `https://www.youtube-nocookie.com/embed/${v}?autoplay=1`;
      if (parsed.pathname.includes("/embed/")) return `${url}${url.includes("?") ? "&" : "?"}autoplay=1`;
    }
    return null;
  } catch {
    return null;
  }
}

function AudioFeedbackPlayer({
  item,
  dark,
}: {
  item: FeedbackItem;
  dark?: boolean;
}) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [playing, setPlaying] = useState(false);

  function togglePlay() {
    if (!audioRef.current || !item.mediaUrl) return;
    if (playing) {
      audioRef.current.pause();
      setPlaying(false);
    } else {
      void audioRef.current.play().catch(() => {});
      setPlaying(true);
    }
  }

  if (!item.mediaUrl) {
    return (
      <div
        className={cn(
          "rounded-xl border px-3.5 py-2.5 flex items-center gap-2 text-xs",
          dark
            ? "border-indigo-500/30 bg-indigo-950/40 text-indigo-200"
            : "border-indigo-200 bg-indigo-50/60 text-indigo-700"
        )}
      >
        <Mic className="h-3.5 w-3.5 shrink-0" />
        <span>Verified audio review (transcript shown below)</span>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "rounded-xl border p-3.5 flex items-center gap-3",
        dark
          ? "border-indigo-500/30 bg-indigo-950/50"
          : "border-indigo-200 bg-indigo-50/70"
      )}
    >
      {item.mediaUrl ? (
        <audio
          ref={audioRef}
          src={item.mediaUrl}
          onEnded={() => setPlaying(false)}
          className="hidden"
        />
      ) : null}

      <button
        type="button"
        onClick={togglePlay}
        aria-label={playing ? "Pause audio feedback" : "Play audio feedback"}
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-indigo-600 text-white shadow-md hover:bg-indigo-500 transition-colors"
      >
        {playing ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4 ml-0.5" />}
      </button>

      <div className="flex-1 min-w-0">
        <div className="flex items-end gap-[3px] h-7">
          {EQUALIZER_BARS.map((height, idx) => (
            <motion.span
              key={idx}
              className={cn(
                "flex-1 rounded-full",
                dark ? "bg-cyan-400/80" : "bg-indigo-600/80"
              )}
              animate={
                playing
                  ? {
                      height: [`${Math.max(18, height * 0.4)}%`, `${height}%`, `${Math.max(22, height * 0.5)}%`],
                    }
                  : { height: `${Math.max(20, height * 0.35)}%` }
              }
              transition={
                playing
                  ? {
                      duration: 0.65 + (idx % 4) * 0.15,
                      repeat: Infinity,
                      repeatType: "reverse",
                      ease: "easeInOut",
                    }
                  : { duration: 0.25 }
              }
            />
          ))}
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono">
          <span className={dark ? "text-cyan-200 inline-flex items-center gap-1" : "text-indigo-700 inline-flex items-center gap-1"}>
            <Volume2 className="h-3 w-3" />
            {playing ? "Playing voice note..." : "Verified voice review"}
          </span>
          {item.duration ? (
            <span className={dark ? "text-slate-400" : "text-slate-500"}>
              {item.duration}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export function FeedbackShowcase({
  items,
  title = "Real Voices. Verified Outcomes.",
  subtitle = "Hear and read directly from students, parents, colleges, and business clients across Audio, Video & Text reviews.",
  verticalFilter,
  dark = false,
}: {
  items: FeedbackItem[];
  title?: string;
  subtitle?: string;
  verticalFilter?: "Institute" | "Store" | "Services" | "Corporate";
  dark?: boolean;
}) {
  const [typeTab, setTypeTab] = useState<"all" | FeedbackMediaType>("all");
  const [activeVideo, setActiveVideo] = useState<FeedbackItem | null>(null);

  const visibleItems = useMemo(() => {
    return items.filter((item) => {
      if (item.isVisible === false) return false;
      if (verticalFilter && item.vertical !== verticalFilter) return false;
      return true;
    });
  }, [items, verticalFilter]);

  const filtered = useMemo(() => {
    if (typeTab === "all") return visibleItems;
    return visibleItems.filter((item) => item.type === typeTab);
  }, [visibleItems, typeTab]);

  const stats = useMemo(() => {
    const count = visibleItems.length;
    if (count === 0) return null;
    const sum = visibleItems.reduce((s, i) => s + i.rating, 0);
    const fiveStars = visibleItems.filter((i) => i.rating === 5).length;
    const fourStars = visibleItems.filter((i) => i.rating === 4).length;
    const threeOrLess = visibleItems.filter((i) => i.rating <= 3).length;
    return {
      avg: Number((sum / count).toFixed(1)),
      count,
      fiveStarPct: Math.round((fiveStars / count) * 100),
      fourStarPct: Math.round((fourStars / count) * 100),
      threeOrLessPct: Math.round((threeOrLess / count) * 100),
    };
  }, [visibleItems]);

  if (visibleItems.length === 0 || !stats) {
    return (
      <section
        id="feedback"
        className={cn(
          "relative z-10 py-14 sm:py-18",
          dark
            ? "border-t border-slate-800/70 bg-navy-950/60"
            : "border-y border-slate-200 bg-white"
        )}
      >
        <div className="container max-w-4xl">
          <div
            className={cn(
              "rounded-3xl border p-7 sm:p-10 text-center space-y-5",
              dark
                ? "border-emerald-500/25 bg-slate-900/75 shadow-xl"
                : "border-emerald-200 bg-gradient-to-b from-emerald-50/60 to-white shadow-sm"
            )}
          >
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1 text-[11px] font-semibold uppercase tracking-wider",
                dark
                  ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-300"
                  : "border-emerald-300 bg-emerald-50 text-emerald-800"
              )}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              100% Authentic · Zero Fake Reviews
            </span>

            <h2
              className={cn(
                "text-2xl sm:text-3xl font-bold tracking-tight",
                dark ? "text-white" : "text-slate-900"
              )}
            >
              Verified Reviews — Launching Our Inaugural Cohort
            </h2>

            <p
              className={cn(
                "text-sm sm:text-base max-w-2xl mx-auto leading-relaxed",
                dark ? "text-slate-300" : "text-slate-600"
              )}
            >
              We do not display fabricated testimonials or inflated star counts. Every review shown
              here is submitted directly by real students, hardware buyers, and clients and manually
              approved before publishing.
            </p>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <Link
                href="/feedback"
                className={cn(
                  "inline-flex h-11 items-center gap-2 rounded-xl px-6 text-sm font-semibold transition-all shadow-sm",
                  dark
                    ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
                    : "bg-emerald-600 text-white hover:bg-emerald-700"
                )}
              >
                Submit Your Genuine Experience
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    );
  }

  const videoEmbed = activeVideo?.mediaUrl ? getYouTubeEmbedUrl(activeVideo.mediaUrl) : null;

  return (
    <section
      id="feedback"
      className={cn(
        "relative z-10 py-16 sm:py-20 overflow-hidden",
        dark
          ? "border-t border-slate-800/70 bg-navy-950/60"
          : "border-y border-slate-200 bg-white"
      )}
    >
      <div className="container">
        {/* Header + Animated Rating Summary */}
        <div className="grid gap-8 lg:grid-cols-12 items-end mb-10">
          <div className="lg:col-span-7 space-y-3">
            <span
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-semibold uppercase tracking-wider",
                dark
                  ? "border-amber-400/30 bg-amber-500/10 text-amber-300"
                  : "border-amber-300 bg-amber-50 text-amber-800"
              )}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Verified Feedback Wall · Text, Audio &amp; Video
            </span>
            <h2
              className={cn(
                "text-2xl sm:text-4xl font-bold tracking-tight",
                dark ? "text-white" : "text-slate-900"
              )}
            >
              {title}
            </h2>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <p className={cn("text-sm sm:text-base max-w-2xl", dark ? "text-slate-400" : "text-slate-600")}>
                {subtitle}
              </p>
              <Link
                href="/feedback"
                className={cn(
                  "inline-flex items-center gap-1.5 text-xs font-semibold hover:underline shrink-0",
                  dark ? "text-emerald-300" : "text-emerald-700"
                )}
              >
                Share your experience <ExternalLink className="h-3 w-3" />
              </Link>
            </div>
          </div>

          <div
            className={cn(
              "lg:col-span-5 rounded-2xl border p-5 flex items-center gap-5",
              dark
                ? "border-slate-800 bg-slate-900/80"
                : "border-slate-200 bg-slate-50"
            )}
          >
            <div className="text-center shrink-0">
              <p className={cn("text-4xl font-bold", dark ? "text-white" : "text-slate-900")}>
                {stats.avg.toFixed(1)}
              </p>
              <div className="flex justify-center gap-0.5 mt-1 text-amber-400">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    className={cn(
                      "h-3.5 w-3.5",
                      i < Math.round(stats.avg)
                        ? "fill-amber-400 text-amber-400"
                        : "text-slate-400/50"
                    )}
                  />
                ))}
              </div>
              <p className={cn("text-[10px] mt-1", dark ? "text-slate-400" : "text-slate-500")}>
                {stats.count} verified {stats.count === 1 ? "review" : "reviews"}
              </p>
            </div>

            <div className="flex-1 space-y-2 text-[11px]">
              {[
                { label: "5★", pct: stats.fiveStarPct },
                { label: "4★", pct: stats.fourStarPct },
                { label: "≤3★", pct: stats.threeOrLessPct },
              ].map((bar) => (
                <div key={bar.label} className="flex items-center gap-2">
                  <span className={cn("w-7 font-mono", dark ? "text-slate-400" : "text-slate-600")}>
                    {bar.label}
                  </span>
                  <div
                    className={cn(
                      "h-2 flex-1 rounded-full overflow-hidden",
                      dark ? "bg-slate-800" : "bg-slate-200"
                    )}
                  >
                    <motion.div
                      initial={{ width: 0 }}
                      whileInView={{ width: `${bar.pct}%` }}
                      viewport={{ once: true }}
                      transition={{ duration: 0.7, ease: "easeOut" }}
                      className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400"
                    />
                  </div>
                  <span className={cn("w-8 text-right font-mono", dark ? "text-slate-400" : "text-slate-600")}>
                    {bar.pct}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Media Type Filter Tabs */}
        <div className="flex flex-wrap gap-2 mb-8">
          {[
            { id: "all" as const, label: `All (${visibleItems.length})`, icon: Sparkles },
            {
              id: "video" as const,
              label: `Video (${visibleItems.filter((i) => i.type === "video").length})`,
              icon: Video,
            },
            {
              id: "audio" as const,
              label: `Audio (${visibleItems.filter((i) => i.type === "audio").length})`,
              icon: Mic,
            },
            {
              id: "text" as const,
              label: `Text (${visibleItems.filter((i) => i.type === "text").length})`,
              icon: MessageSquareQuote,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = typeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setTypeTab(tab.id)}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl border px-4 py-2 text-xs font-semibold transition-all",
                  active
                    ? "border-indigo-500 bg-indigo-600 text-white shadow-sm"
                    : dark
                      ? "border-slate-800 bg-slate-900/70 text-slate-300 hover:border-slate-700"
                      : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                )}
              >
                <Icon className="h-3.5 w-3.5" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {/* Feedback Grid */}
        <motion.div layout className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <AnimatePresence mode="popLayout">
            {filtered.map((item, idx) => (
              <motion.article
                layout
                key={item.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96 }}
                transition={{ duration: 0.3, delay: idx * 0.04 }}
                className={cn(
                  "flex flex-col rounded-2xl border p-5 space-y-4 transition-all hover:-translate-y-1",
                  dark
                    ? "border-slate-800 bg-slate-900/80 hover:border-cyan-500/40 shadow-xl"
                    : "border-slate-200 bg-slate-50/70 hover:border-indigo-300 hover:shadow-md"
                )}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-0.5 text-amber-400">
                    {Array.from({ length: item.rating }).map((_, i) => (
                      <Star key={i} className="h-3.5 w-3.5 fill-amber-400" />
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase",
                        item.type === "video"
                          ? "bg-rose-500/15 text-rose-400"
                          : item.type === "audio"
                            ? "bg-indigo-500/15 text-indigo-400"
                            : dark
                              ? "bg-slate-800 text-cyan-300"
                              : "bg-slate-200 text-slate-700"
                      )}
                    >
                      {item.type === "video" ? (
                        <Video className="h-2.5 w-2.5" />
                      ) : item.type === "audio" ? (
                        <Mic className="h-2.5 w-2.5" />
                      ) : (
                        <MessageSquareQuote className="h-2.5 w-2.5" />
                      )}
                      {item.type}
                    </span>
                    <span
                      className={cn(
                        "rounded-full px-2 py-0.5 text-[10px] font-medium",
                        dark ? "bg-slate-800 text-slate-300" : "bg-white border border-slate-200 text-slate-600"
                      )}
                    >
                      {item.vertical}
                    </span>
                  </div>
                </div>

                {/* Video Card Preview */}
                {item.type === "video" ? (
                  <button
                    type="button"
                    onClick={() => setActiveVideo(item)}
                    className="group relative flex h-36 w-full items-center justify-center rounded-xl overflow-hidden bg-gradient-to-br from-slate-900 via-indigo-950 to-cyan-950 border border-slate-700/80 text-white"
                  >
                    <motion.div
                      animate={{ scale: [1, 1.08, 1] }}
                      transition={{ duration: 2.2, repeat: Infinity }}
                      className="flex h-12 w-12 items-center justify-center rounded-full bg-white/95 text-indigo-700 shadow-lg group-hover:scale-110 transition-transform"
                    >
                      <Play className="h-5 w-5 ml-0.5 fill-indigo-700" />
                    </motion.div>
                    <span className="absolute bottom-2.5 left-3 rounded bg-black/65 px-2 py-0.5 text-[10px] font-mono text-white">
                      {item.duration ? `Watch Story · ${item.duration}` : "Watch Video Review"}
                    </span>
                  </button>
                ) : null}

                {/* Audio Feedback Visualizer */}
                {item.type === "audio" ? <AudioFeedbackPlayer item={item} dark={dark} /> : null}

                <p
                  className={cn(
                    "text-xs sm:text-sm leading-relaxed flex-1",
                    dark ? "text-slate-300" : "text-slate-700"
                  )}
                >
                  &ldquo;{item.quote}&rdquo;
                </p>

                <div
                  className={cn(
                    "pt-3 border-t flex items-center justify-between gap-2",
                    dark ? "border-slate-800" : "border-slate-200"
                  )}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-indigo-500 to-cyan-500 text-xs font-bold text-white">
                      {item.name
                        .split(" ")
                        .slice(0, 2)
                        .map((w) => w[0])
                        .join("")}
                    </div>
                    <div className="min-w-0">
                      <p className={cn("text-sm font-bold truncate", dark ? "text-white" : "text-slate-900")}>
                        {item.name}
                      </p>
                      <p className={cn("text-[11px] truncate", dark ? "text-slate-400" : "text-slate-500")}>
                        {item.role}
                      </p>
                    </div>
                  </div>
                  {item.verified !== false ? (
                    <BadgeCheck className="h-4 w-4 text-emerald-400 shrink-0" />
                  ) : null}
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </motion.div>
      </div>

      {/* Video Story Lightbox Modal */}
      <AnimatePresence>
        {activeVideo ? (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setActiveVideo(null)}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.94 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.94 }}
              className="relative z-10 w-full max-w-2xl rounded-2xl border border-slate-700 bg-slate-950 p-5 text-white shadow-2xl space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-bold">{activeVideo.name}</p>
                  <p className="text-xs text-slate-400">{activeVideo.role}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveVideo(null)}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {videoEmbed ? (
                <div className="aspect-video w-full rounded-xl overflow-hidden bg-black">
                  <iframe
                    src={videoEmbed}
                    title={activeVideo.name}
                    allow="autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                    className="h-full w-full"
                  />
                </div>
              ) : activeVideo.mediaUrl ? (
                <video
                  src={activeVideo.mediaUrl}
                  controls
                  autoPlay
                  className="w-full max-h-[380px] rounded-xl bg-black"
                />
              ) : (
                <div className="rounded-xl border border-slate-800 bg-slate-900 p-8 text-center space-y-3">
                  <Video className="h-10 w-10 text-cyan-400 mx-auto" />
                  <p className="text-sm font-semibold text-white">Verified Video Review Transcript</p>
                  <p className="text-sm text-slate-300 leading-relaxed max-w-md mx-auto">
                    &ldquo;{activeVideo.quote}&rdquo;
                  </p>
                  <p className="text-[11px] text-slate-500">
                    (Founder can attach a direct MP4 or YouTube URL in Admin → Site CMS anytime.)
                  </p>
                </div>
              )}
            </motion.div>
          </div>
        ) : null}
      </AnimatePresence>
    </section>
  );
}
