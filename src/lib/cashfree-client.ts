"use client";

import type { PublicPaymentConfig } from "@/types";

export type CashfreeMode = "sandbox" | "production";

export interface CashfreeCheckoutResult {
  error?: { message?: string; code?: string; type?: string };
  redirect?: boolean;
  paymentDetails?: { paymentMessage?: string };
}

interface CashfreeInstance {
  checkout: (options: {
    paymentSessionId: string;
    redirectTarget?: "_modal" | "_self" | "_blank" | "_top" | HTMLElement;
  }) => Promise<CashfreeCheckoutResult>;
}

declare global {
  interface Window {
    Cashfree?: (options: { mode: CashfreeMode }) => CashfreeInstance;
  }
}

const CASHFREE_SDK_URL = "https://sdk.cashfree.com/js/v3/cashfree.js";
let cashfreeScriptPromise: Promise<boolean> | null = null;

/**
 * Dynamically loads Cashfree Hosted Checkout v3 JS SDK exactly once.
 */
export function loadCashfreeScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Cashfree) return Promise.resolve(true);
  if (cashfreeScriptPromise) return cashfreeScriptPromise;

  cashfreeScriptPromise = new Promise<boolean>((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[src="${CASHFREE_SDK_URL}"]`
    );
    if (existing) {
      if (window.Cashfree) {
        resolve(true);
        return;
      }
      existing.addEventListener("load", () => resolve(Boolean(window.Cashfree)), { once: true });
      existing.addEventListener(
        "error",
        () => {
          cashfreeScriptPromise = null;
          resolve(false);
        },
        { once: true }
      );
      return;
    }

    const script = document.createElement("script");
    script.src = CASHFREE_SDK_URL;
    script.async = true;
    script.onload = () => resolve(Boolean(window.Cashfree));
    script.onerror = () => {
      cashfreeScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return cashfreeScriptPromise;
}

export function isCashfreeModeAllowed(config?: PublicPaymentConfig | null): boolean {
  if (!config) return false;
  return Boolean(
    config.cashfreeEnabled &&
      config.cashfreeAvailable &&
      (config.activeMode === "CASHFREE" ||
        config.activeMode === "UPI_AND_CASHFREE" ||
        config.activeMode === "BOTH")
  );
}

export function isUpiDirectModeAllowed(config?: PublicPaymentConfig | null): boolean {
  if (!config) return true;
  return (
    config.activeMode === "UPI_DIRECT" ||
    config.activeMode === "UPI_AND_CASHFREE" ||
    config.activeMode === "BOTH"
  );
}

export function isRazorpayModeAllowed(config?: PublicPaymentConfig | null): boolean {
  if (!config) return false;
  const publicRzpKey = config.razorpayKeyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
  return Boolean(
    config.razorpayEnabled &&
      config.razorpayReady &&
      Boolean(publicRzpKey) &&
      (config.activeMode === "RAZORPAY" || config.activeMode === "BOTH")
  );
}

export interface VerifyCashfreeResponse {
  ok: boolean;
  status?: "PAID" | "PENDING" | "EXPIRED" | "TERMINATED" | string;
  alreadyProcessed?: boolean;
  receiptNumber?: string;
  receiptUrl?: string;
  transactionRef?: string;
  error?: string;
}

export async function verifyCashfreeOrder(orderId: string): Promise<VerifyCashfreeResponse> {
  const res = await fetch("/api/payments/cashfree/verify", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    credentials: "include",
    body: JSON.stringify({ orderId }),
  });
  const data = (await res.json()) as VerifyCashfreeResponse;
  if (!res.ok) {
    return { ok: false, error: data.error || "Could not verify Cashfree payment." };
  }
  return data;
}
