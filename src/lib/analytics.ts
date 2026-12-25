"use client";

import { logEvent } from "firebase/analytics";
import { getFirebaseAnalytics } from "@/lib/firebase/client";

export type TrackableEventName =
  | "page_view"
  | "syllabus_download"
  | "begin_checkout"
  | "purchase"
  | "referral_signup"
  | "chatbot_handoff";

/**
 * Lightweight, SSR-safe conversion event tracker powered by Firebase Analytics.
 * Never throws in SSR, blocked ad-blockers, or offline browsers.
 */
export function trackEvent(
  eventName: TrackableEventName,
  params?: Record<string, string | number | boolean | undefined>
) {
  if (typeof window === "undefined") return;

  const cleanParams: Record<string, string | number | boolean> = {};
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null) cleanParams[k] = v;
    }
  }

  void getFirebaseAnalytics().then((analytics) => {
    if (!analytics) return;
    try {
      (logEvent as (a: typeof analytics, name: string, params?: Record<string, string | number | boolean>) => void)(
        analytics,
        eventName,
        cleanParams
      );
    } catch {
      // swallow analytics failures silently
    }
  });
}
