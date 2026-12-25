"use client";

import React, { useState } from "react";
import { Loader2, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";
import { getStoredReferralCode } from "@/components/providers/referral-tracker";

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

  async function handleCheckout() {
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

      // Clean demo preview mode when Razorpay keys aren't configured yet
      if (orderData.demoMode) {
        trackEvent("purchase", {
          item_id: itemId,
          value: orderData.amount ?? amount,
          currency: "INR",
          referral_code: referralCode,
          demo: true,
        });
        toast({
          title: "Razorpay Sandbox Ready (Demo Mode)",
          description: `Verified order ${orderData.orderId} for ${formatINR(orderData.amount ?? amount)}. Add RAZORPAY keys in .env.local for live payments.`,
          kind: "success",
        });
        onSuccess?.({
          receiptNumber: `DIT-${new Date().getFullYear()}-DEMO`,
          paymentId: orderData.orderId,
          receiptUrl: `/api/receipts/DIT-2026-0142`,
        });
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        toast({
          title: "Payment widget failed to load",
          description: "Please check your internet connection and retry.",
          kind: "error",
        });
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId,
        amount: orderData.amountPaise,
        currency: "INR",
        name: "Dubey IT Group",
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

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={loading}
      onClick={handleCheckout}
      className={className}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
      {label}
    </Button>
  );
}
