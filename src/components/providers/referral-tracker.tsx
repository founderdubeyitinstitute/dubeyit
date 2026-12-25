"use client";

import { useEffect } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { trackEvent } from "@/lib/analytics";

export const REF_STORAGE_KEY = "dit_ref_code";
export const REF_COOKIE_NAME = "dit_ref";

/**
 * Global client tracker:
 * 1. Captures `?ref=CODE` into a 30-day cookie + localStorage and notifies server click counter.
 * 2. Logs SSR-safe Firebase Analytics `page_view` events on navigation.
 */
export function ReferralAndAnalyticsTracker() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    trackEvent("page_view", {
      page_path: pathname,
      page_title: typeof document !== "undefined" ? document.title : pathname,
    });
  }, [pathname]);

  useEffect(() => {
    const rawRef = searchParams.get("ref");
    if (!rawRef) return;
    const code = rawRef.trim().toUpperCase();
    if (!/^REF-[A-Z0-9]{3,12}$/.test(code)) return;

    try {
      const existing = window.localStorage.getItem(REF_STORAGE_KEY);
      window.localStorage.setItem(REF_STORAGE_KEY, code);
      const maxAge = 30 * 24 * 60 * 60;
      document.cookie = `${REF_COOKIE_NAME}=${encodeURIComponent(code)}; Max-Age=${maxAge}; Path=/; SameSite=Lax`;

      if (existing !== code) {
        void fetch("/api/referrals/track", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code }),
        }).catch(() => {});
      }
    } catch {
      // ignore storage restrictions
    }
  }, [searchParams]);

  return null;
}

export function getStoredReferralCode(): string | undefined {
  if (typeof window === "undefined") return undefined;
  try {
    const val = window.localStorage.getItem(REF_STORAGE_KEY);
    if (val && /^REF-[A-Z0-9]{3,12}$/.test(val)) return val;
  } catch {
    // ignore
  }
  return undefined;
}
