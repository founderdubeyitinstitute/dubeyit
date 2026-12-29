"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Clock, Download, Loader2, X, AlertCircle } from "lucide-react";
import { useToast } from "@/components/ui/toast";
import { verifyCashfreeOrder } from "@/lib/cashfree-client";

const inFlightOrderIds = new Set<string>();
const completedOrderIds = new Map<
  string,
  { state: "paid" | "pending" | "error"; receiptNumber?: string; receiptUrl?: string; message: string }
>();

interface CashfreeReturnHandlerProps {
  onVerified?: () => void;
}

/**
 * Detects `?cf_order_id=...` after Cashfree full-page redirect / 3DS / UPI app switch
 * flows, verifies the order server-side via `/api/payments/cashfree/verify`, displays
 * confirmation + receipt download, cleans the query parameter from the URL, and
 * triggers workspace refresh. Deduplicated so mounting in both portal page and
 * OnboardingGate never double-calls `/verify`.
 */
export function CashfreeReturnHandler({ onVerified }: CashfreeReturnHandlerProps) {
  const { toast } = useToast();
  const [banner, setBanner] = useState<{
    state: "verifying" | "paid" | "pending" | "error";
    orderId: string;
    receiptNumber?: string;
    receiptUrl?: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const url = new URL(window.location.href);
    const cfOrderId = url.searchParams.get("cf_order_id")?.trim();
    if (!cfOrderId) return;

    const cached = completedOrderIds.get(cfOrderId);
    if (cached) {
      setBanner({ orderId: cfOrderId, ...cached });
      return;
    }

    if (inFlightOrderIds.has(cfOrderId)) {
      setBanner({
        state: "verifying",
        orderId: cfOrderId,
        message: "Verifying your Cashfree payment with the bank...",
      });
      return;
    }

    inFlightOrderIds.add(cfOrderId);
    setBanner({
      state: "verifying",
      orderId: cfOrderId,
      message: "Verifying your Cashfree payment with the bank...",
    });

    // Clean query param right away so refreshes don't re-trigger unnecessarily
    url.searchParams.delete("cf_order_id");
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);

    void verifyCashfreeOrder(cfOrderId)
      .then((res) => {
        if (!res.ok) {
          const info = {
            state: "error" as const,
            message: res.error || "Payment verification failed. Contact support with your Order ID.",
          };
          completedOrderIds.set(cfOrderId, info);
          setBanner({ orderId: cfOrderId, ...info });
          toast({ title: "Payment verification issue", description: info.message, kind: "error" });
          return;
        }

        if (res.status === "PAID" && res.receiptNumber) {
          const info = {
            state: "paid" as const,
            receiptNumber: res.receiptNumber,
            receiptUrl: res.receiptUrl || `/api/receipts/${res.receiptNumber}`,
            message: `Payment verified! Official Receipt ${res.receiptNumber} generated, saved to your vault & emailed.`,
          };
          completedOrderIds.set(cfOrderId, info);
          setBanner({ orderId: cfOrderId, ...info });
          toast({
            title: "Payment Verified Automatically!",
            description: `Receipt ${res.receiptNumber} is ready to download.`,
            kind: "success",
          });
          onVerified?.();
          return;
        }

        const info = {
          state: "pending" as const,
          message:
            "Your payment is currently pending confirmation from your bank/UPI app. Once settled, your receipt will appear automatically.",
        };
        completedOrderIds.set(cfOrderId, info);
        setBanner({ orderId: cfOrderId, ...info });
        toast({
          title: "Payment Confirmation Pending",
          description: "We'll automatically finalize your receipt once confirmed.",
          kind: "info",
        });
      })
      .finally(() => {
        inFlightOrderIds.delete(cfOrderId);
      });
  }, [onVerified, toast]);

  if (!banner) return null;

  const toneClass =
    banner.state === "paid"
      ? "border-emerald-300 bg-emerald-50 text-emerald-950"
      : banner.state === "error"
        ? "border-rose-300 bg-rose-50 text-rose-950"
        : banner.state === "pending"
          ? "border-amber-300 bg-amber-50 text-amber-950"
          : "border-indigo-300 bg-indigo-50 text-indigo-950";

  return (
    <div className={`mb-5 rounded-2xl border p-4 text-xs shadow-sm flex flex-wrap items-center justify-between gap-3 ${toneClass}`}>
      <div className="flex items-start gap-2.5">
        {banner.state === "verifying" ? (
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600 shrink-0 mt-0.5" />
        ) : banner.state === "paid" ? (
          <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0 mt-0.5" />
        ) : banner.state === "pending" ? (
          <Clock className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
        ) : (
          <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
        )}
        <div className="space-y-0.5">
          <p className="font-bold text-sm">
            {banner.state === "verifying"
              ? "Verifying Cashfree Payment..."
              : banner.state === "paid"
                ? "Payment Confirmed & Receipt Issued"
                : banner.state === "pending"
                  ? "Payment Pending Confirmation"
                  : "Payment Verification Alert"}
          </p>
          <p className="leading-relaxed">{banner.message}</p>
          <p className="font-mono text-[10px] opacity-75">Order ID: {banner.orderId}</p>
        </div>
      </div>

      <div className="flex items-center gap-2">
        {banner.state === "paid" && banner.receiptUrl ? (
          <a
            href={banner.receiptUrl}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Download className="h-3.5 w-3.5" /> Receipt PDF
          </a>
        ) : null}
        {banner.state !== "verifying" ? (
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="rounded-lg p-1 opacity-70 hover:opacity-100"
            aria-label="Dismiss payment status banner"
          >
            <X className="h-4 w-4" />
          </button>
        ) : null}
      </div>
    </div>
  );
}
