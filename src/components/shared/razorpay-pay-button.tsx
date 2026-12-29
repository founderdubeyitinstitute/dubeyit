"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import { Loader2, CreditCard, QrCode, Smartphone, X, Copy, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";
import { getStoredReferralCode } from "@/components/providers/referral-tracker";
import {
  isCashfreeModeAllowed,
  isRazorpayModeAllowed,
  loadCashfreeScript,
  verifyCashfreeOrder,
} from "@/lib/cashfree-client";
import type { PublicPaymentConfig } from "@/types";

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void };
  }
}

function loadRazorpayScript(): Promise<boolean> {
  return new Promise((resolve) => {
    if (typeof window === "undefined") return resolve(false);
    if (window.Razorpay) return resolve(true);
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(true);
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

interface RazorpayPayButtonProps {
  label: string;
  purposeType: "course_fee" | "store_order" | "service_invoice";
  itemId: string;
  itemTitle: string;
  amount: number;
  totalFee: number;
  payerUid?: string;
  payerName: string;
  payerEmail: string;
  payerPhone?: string;
  billingPlanId?: string;
  installmentId?: string;
  cartItems?: { productId: string; qty: number }[];
  variant?: "default" | "emerald" | "cobalt" | "dark" | "outline";
  size?: "default" | "sm" | "lg";
  className?: string;
  onSuccess?: (receipt: { receiptNumber: string; paymentId: string; receiptUrl?: string }) => void;
}

/**
 * Dynamic public checkout button driven strictly by Firestore `settings/paymentConfig`:
 * - When `razorpayEnabled === true` AND keys are configured AND mode is `RAZORPAY`/`BOTH`,
 *   opens Razorpay Checkout seamlessly.
 * - When `UPI_DIRECT` is active (zero gateway fees), opens a sleek inline Direct Business UPI
 *   Amount-Locked QR modal with mobile deep-link & link to Portal for UTR verification.
 */
export function RazorpayPayButton({
  label,
  purposeType,
  itemId,
  itemTitle,
  amount,
  totalFee,
  payerUid,
  payerName,
  payerEmail,
  payerPhone,
  billingPlanId,
  installmentId,
  cartItems,
  variant = "default",
  size = "default",
  className,
  onSuccess,
}: RazorpayPayButtonProps) {
  const { toast } = useToast();
  const [loading, setLoading] = useState(false);
  const [paymentConfig, setPaymentConfig] = useState<PublicPaymentConfig | null>(null);
  const [upiModalOpen, setUpiModalOpen] = useState(false);
  const [qrUrl, setQrUrl] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/admin/payment-config")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.config) setPaymentConfig(d.config);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const cashfreeActive = isCashfreeModeAllowed(paymentConfig);
  const razorpayActive = isRazorpayModeAllowed(paymentConfig);
  const [verifyingCf, setVerifyingCf] = useState(false);

  const upiUri = paymentConfig?.merchantUpiId
    ? `upi://pay?${new URLSearchParams({
        pa: paymentConfig.merchantUpiId,
        pn: paymentConfig.merchantName || "Dubey IT Solutions",
        am: Number(amount || 0).toFixed(2),
        cu: "INR",
        tn: itemTitle.replace(/[^A-Za-z0-9 ._\-/]/g, "").slice(0, 80),
      }).toString()}`
    : "";

  useEffect(() => {
    if (!upiModalOpen || !upiUri) return;
    QRCode.toDataURL(upiUri, { width: 240, margin: 2 })
      .then((url) => setQrUrl(url))
      .catch(() => {});
  }, [upiModalOpen, upiUri]);

  async function handleRazorpayCheckout() {
    setLoading(true);
    trackEvent("begin_checkout", {
      item_id: itemId,
      item_name: itemTitle,
      value: amount,
      currency: "INR",
    });
    const referralCode = getStoredReferralCode();
    try {
      const orderRes = await fetch("/api/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          purposeType,
          itemId,
          itemTitle,
          amount,
          totalFee,
          payerName: payerName || "Dubey IT Customer",
          payerEmail: payerEmail || "guest@dubeyitgroup.in",
          payerPhone,
          billingPlanId,
          installmentId,
          cartItems,
        }),
      });
      const orderData = await orderRes.json();

      if (!orderRes.ok) {
        toast({
          title: "Could not start checkout",
          description: orderData.error || "Please try again.",
          kind: "error",
        });
        return;
      }

      if (orderData.demoMode) {
        setUpiModalOpen(true);
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        toast({
          title: "Payment widget failed to load",
          description: "Please check your internet connection or use Direct UPI QR.",
          kind: "error",
        });
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: "INR",
        name: paymentConfig?.merchantName || "Dubey IT Group",
        description: itemTitle,
        order_id: orderData.orderId,
        prefill: {
          name: payerName,
          email: payerEmail,
          contact: payerPhone,
        },
        theme: { color: "#4f46e5" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/payments/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              ...response,
              meta: {
                uid: payerUid,
                payerName,
                payerEmail,
                payerPhone,
                purposeType,
                itemTitle,
                referenceId: itemId,
                amount: orderData.amount ?? amount,
                totalFee: orderData.totalFee ?? totalFee,
                billingPlanId,
                installmentId,
              },
            }),
          });
          const verifyData = await verifyRes.json();
          if (!verifyRes.ok) {
            toast({
              title: "Signature verification failed",
              description: verifyData.error || "Please contact support with your payment ID.",
              kind: "error",
            });
            return;
          }
          trackEvent("purchase", {
            item_id: itemId,
            transaction_id: response.razorpay_payment_id,
            value: orderData.amount ?? amount,
            currency: "INR",
            referral_code: referralCode,
          });
          toast({
            title: "Payment verified!",
            description: `Receipt ${verifyData.receiptNumber} emailed & ready to download.`,
            kind: "success",
          });
          onSuccess?.({
            receiptNumber: verifyData.receiptNumber,
            paymentId: response.razorpay_payment_id,
            receiptUrl: verifyData.receiptUrl,
          });
        },
      });
      rzp.open();
    } catch {
      toast({
        title: "Checkout error",
        description: "Unable to connect to payment server.",
        kind: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  async function handleCashfreeCheckout() {
    setLoading(true);
    trackEvent("begin_checkout", {
      item_id: itemId,
      item_name: itemTitle,
      value: amount,
      currency: "INR",
    });
    const referralCode = getStoredReferralCode();
    try {
      const returnPath =
        typeof window !== "undefined" ? window.location.pathname : "/portal";

      const orderRes = await fetch("/api/payments/cashfree/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          purpose: billingPlanId && installmentId ? "installment" : "catalog_order",
          purposeType,
          itemId,
          itemTitle,
          billingPlanId,
          installmentId,
          cartItems,
          returnPath,
        }),
      });
      const orderData = await orderRes.json();

      if (orderRes.status === 401) {
        toast({
          title: "Sign in required for instant checkout",
          description: "Sign in to your Dubey IT Portal to pay online, or use Direct UPI QR below.",
          kind: "info",
        });
        setUpiModalOpen(true);
        return;
      }

      if (!orderRes.ok || !orderData.paymentSessionId || !orderData.orderId) {
        toast({
          title: "Could not start Cashfree checkout",
          description: orderData.error || "Please try Direct UPI QR below.",
          kind: "error",
        });
        return;
      }

      const loaded = await loadCashfreeScript();
      if (!loaded || !window.Cashfree) {
        toast({
          title: "Payment widget failed to load",
          description: "Please check your internet connection or use Direct UPI QR.",
          kind: "error",
        });
        return;
      }

      const cashfree = window.Cashfree({
        mode: orderData.mode === "production" ? "production" : "sandbox",
      });

      const result = await cashfree.checkout({
        paymentSessionId: orderData.paymentSessionId,
        redirectTarget: "_modal",
      });

      if (result.error) {
        toast({
          title: "Checkout closed or failed",
          description: result.error.message || "Payment was not completed.",
          kind: "error",
        });
        return;
      }

      if (result.paymentDetails || !result.redirect) {
        setVerifyingCf(true);
        try {
          const verifyData = await verifyCashfreeOrder(orderData.orderId);
          if (!verifyData.ok) {
            toast({
              title: "Verification failed",
              description: verifyData.error || "Contact support with your Order ID.",
              kind: "error",
            });
            return;
          }
          if (verifyData.status === "PAID" && verifyData.receiptNumber) {
            trackEvent("purchase", {
              item_id: itemId,
              transaction_id: verifyData.transactionRef || orderData.orderId,
              value: orderData.amount ?? amount,
              currency: "INR",
              referral_code: referralCode,
            });
            toast({
              title: "Payment verified!",
              description: `Receipt ${verifyData.receiptNumber} emailed & ready to download.`,
              kind: "success",
            });
            onSuccess?.({
              receiptNumber: verifyData.receiptNumber,
              paymentId: verifyData.transactionRef || orderData.orderId,
              receiptUrl: verifyData.receiptUrl,
            });
          } else {
            toast({
              title: "Payment pending confirmation",
              description: "We will automatically issue your receipt once confirmed.",
              kind: "info",
            });
          }
        } finally {
          setVerifyingCf(false);
        }
      }
    } catch {
      toast({
        title: "Checkout error",
        description: "Unable to connect to payment server.",
        kind: "error",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        variant={variant}
        size={size}
        disabled={loading || verifyingCf}
        onClick={() => {
          if (cashfreeActive) {
            void handleCashfreeCheckout();
          } else if (razorpayActive) {
            void handleRazorpayCheckout();
          } else {
            setUpiModalOpen(true);
          }
        }}
        className={className}
      >
        {loading || verifyingCf ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : cashfreeActive || razorpayActive ? (
          <CreditCard className="h-4 w-4" />
        ) : (
          <QrCode className="h-4 w-4" />
        )}
        {verifyingCf
          ? "Verifying Payment..."
          : cashfreeActive
            ? "Pay Online Instantly (UPI / Cards / NetBanking)"
            : label}
      </Button>

      {upiModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl space-y-4">
            <button
              type="button"
              onClick={() => setUpiModalOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close payment modal"
            >
              <X className="h-5 w-5" />
            </button>

            <div>
              <h3 className="text-lg font-bold text-slate-900">Direct Business UPI Checkout</h3>
              <p className="text-xs text-slate-600 mt-0.5">
                {itemTitle} · Exact Amount: <strong className="text-emerald-700">{formatINR(amount)}</strong>
              </p>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50/40 p-4 text-center space-y-3">
              {qrUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={qrUrl}
                  alt={`UPI QR for ${formatINR(amount)}`}
                  className="mx-auto h-48 w-48 rounded-lg border border-white bg-white p-1 shadow-sm"
                />
              ) : paymentConfig?.customQrImageBase64 ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={paymentConfig.customQrImageBase64}
                  alt="Merchant Business QR"
                  className="mx-auto h-48 w-48 rounded-lg object-contain border border-white bg-white p-1 shadow-sm"
                />
              ) : null}

              {upiUri ? (
                <a
                  href={upiUri}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-700"
                >
                  <Smartphone className="h-4 w-4" />
                  Pay Directly via GPay / PhonePe / Paytm
                </a>
              ) : null}

              {paymentConfig?.merchantUpiId ? (
                <div className="flex items-center justify-center gap-2 text-xs">
                  <span className="font-mono font-bold text-slate-800">
                    {paymentConfig.merchantUpiId}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(paymentConfig.merchantUpiId);
                      setCopied(true);
                      setTimeout(() => setCopied(false), 1500);
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold"
                  >
                    {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              ) : null}
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3 text-[11px] text-slate-600 space-y-1.5">
              <p>
                <strong>Already paid?</strong> Log in to the{" "}
                <Link href="/portal" className="text-indigo-600 font-semibold underline">
                  Dubey IT Portal
                </Link>{" "}
                to submit your <strong>12-digit UTR</strong> and receive your verified{" "}
                <code className="font-mono">pdf-lib</code> Official Receipt by email.
              </p>
              <div className="flex flex-wrap gap-x-3 gap-y-1 pt-1 text-[10px] text-slate-500">
                <Link href="/refund-policy" className="hover:underline">Refund Policy</Link>
                <Link href="/terms-and-conditions" className="hover:underline">Terms</Link>
                <Link href="/privacy-policy" className="hover:underline">Privacy</Link>
                <Link href="/service-delivery-policy" className="hover:underline">Service Delivery</Link>
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
