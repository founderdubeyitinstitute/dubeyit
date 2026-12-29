"use client";

import React, { useEffect, useMemo, useState } from "react";
import QRCode from "qrcode";
import {
  Copy,
  Check,
  Smartphone,
  Building2,
  CreditCard,
  Loader2,
  Send,
  QrCode,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { FileUploadField } from "@/components/onboarding/file-upload-field";
import { useToast } from "@/components/ui/toast";
import { formatINR } from "@/lib/utils";
import {
  isCashfreeModeAllowed,
  isRazorpayModeAllowed,
  isUpiDirectModeAllowed,
  loadCashfreeScript,
  verifyCashfreeOrder,
} from "@/lib/cashfree-client";
import type { PaymentMode, PublicPaymentConfig, UpiAppName } from "@/types";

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

function buildClientUpiUri(params: {
  upiId: string;
  merchantName: string;
  amount: number;
  note: string;
}): string {
  const cleanAmount = Math.max(0, Number(params.amount || 0)).toFixed(2);
  const query = new URLSearchParams({
    pa: params.upiId.trim(),
    pn: params.merchantName.trim().slice(0, 60),
    am: cleanAmount,
    cu: "INR",
    tn: params.note.trim().replace(/[^A-Za-z0-9 ._\-/]/g, "").slice(0, 80),
  });
  return `upi://pay?${query.toString()}`;
}

export interface SmartPaymentFormValues {
  paymentMode: PaymentMode;
  paymentApp: UpiAppName;
  transactionId: string;
  screenshotUrl: string;
  remarks: string;
}

interface SmartPaymentCheckoutProps {
  uid: string;
  amount: number;
  noteRef: string;
  itemTitle: string;
  purpose: "booking_fee" | "installment";
  billingPlanId?: string;
  installmentId?: string;
  paymentConfig?: PublicPaymentConfig | null;
  value: SmartPaymentFormValues;
  onChange: (next: SmartPaymentFormValues) => void;
  submitLabel?: string;
  submitting?: boolean;
  hideSubmitButton?: boolean;
  onSubmit?: (e: React.FormEvent) => void;
  onRazorpaySuccess?: (receipt: { receiptNumber: string; receiptUrl: string }) => void;
  onCashfreeSuccess?: (receipt: { receiptNumber: string; receiptUrl: string }) => void;
  onCancel?: () => void;
}

export function SmartPaymentCheckout({
  uid,
  amount,
  noteRef,
  itemTitle,
  purpose,
  billingPlanId,
  installmentId,
  paymentConfig: propConfig,
  value,
  onChange,
  submitLabel = "Submit Payment Proof for Verification",
  submitting = false,
  hideSubmitButton = false,
  onSubmit,
  onRazorpaySuccess,
  onCashfreeSuccess,
  onCancel,
}: SmartPaymentCheckoutProps) {
  const { toast } = useToast();
  const [config, setConfig] = useState<PublicPaymentConfig | null>(propConfig || null);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [qrMode, setQrMode] = useState<"dynamic" | "custom">("dynamic");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [payingRzp, setPayingRzp] = useState(false);
  const [payingCf, setPayingCf] = useState(false);
  const [verifyingCf, setVerifyingCf] = useState(false);

  useEffect(() => {
    if (propConfig) {
      setConfig(propConfig);
      return;
    }
    let active = true;
    fetch("/api/admin/payment-config", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.config) setConfig(d.config);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [propConfig]);

  const merchantUpiId = config?.merchantUpiId || "";
  const merchantName = config?.merchantName || "Dubey IT Solutions";

  const upiIntentUri = useMemo(() => {
    if (!merchantUpiId || amount <= 0) return "";
    return buildClientUpiUri({
      upiId: merchantUpiId,
      merchantName,
      amount,
      note: noteRef || itemTitle,
    });
  }, [merchantUpiId, merchantName, amount, noteRef, itemTitle]);

  useEffect(() => {
    if (!upiIntentUri) {
      setQrDataUrl("");
      return;
    }
    let cancelled = false;
    QRCode.toDataURL(upiIntentUri, {
      width: 260,
      margin: 2,
      color: { dark: "#0f172a", light: "#ffffff" },
      errorCorrectionLevel: "M",
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [upiIntentUri]);

  async function copyText(key: string, text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast({ title: `${label} copied!`, kind: "success" });
      setTimeout(() => setCopiedKey(null), 1600);
    } catch {
      toast({ title: "Copy failed — select manually", kind: "error" });
    }
  }

  const showUpiDirect = isUpiDirectModeAllowed(config);
  const showCashfreeButton = isCashfreeModeAllowed(config);
  const publicRzpKey =
    config?.razorpayKeyId || process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID || "";
  const showRazorpayButton = isRazorpayModeAllowed(config);

  async function handleCashfreeCheckout() {
    setPayingCf(true);
    try {
      const returnPath =
        typeof window !== "undefined" ? window.location.pathname : "/portal";

      const orderRes = await fetch("/api/payments/cashfree/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          purpose,
          billingPlanId,
          installmentId,
          itemTitle,
          returnPath,
        }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok || !orderData.paymentSessionId || !orderData.orderId) {
        toast({
          title: "Online checkout unavailable",
          description: orderData.error || "Please use Direct UPI QR below.",
          kind: "error",
        });
        return;
      }

      const loaded = await loadCashfreeScript();
      if (!loaded || !window.Cashfree) {
        toast({
          title: "Could not load Cashfree checkout",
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
        // Still verify server-side in case payment actually went through before modal error
        const fallbackCheck = await verifyCashfreeOrder(orderData.orderId);
        if (fallbackCheck.ok && fallbackCheck.status === "PAID" && fallbackCheck.receiptNumber) {
          const receipt = {
            receiptNumber: fallbackCheck.receiptNumber,
            receiptUrl: fallbackCheck.receiptUrl || `/api/receipts/${fallbackCheck.receiptNumber}`,
          };
          toast({
            title: "Payment Verified Automatically!",
            description: `Official Receipt ${receipt.receiptNumber} generated & emailed.`,
            kind: "success",
          });
          (onCashfreeSuccess || onRazorpaySuccess)?.(receipt);
          return;
        }
        toast({
          title: "Checkout closed or failed",
          description: result.error.message || "Payment was not completed.",
          kind: "error",
        });
        return;
      }

      // Whenever paymentDetails is returned or modal closes after attempt, verify server-side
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
            const receipt = {
              receiptNumber: verifyData.receiptNumber,
              receiptUrl: verifyData.receiptUrl || `/api/receipts/${verifyData.receiptNumber}`,
            };
            toast({
              title: "Payment Verified Automatically!",
              description: `Official Receipt ${receipt.receiptNumber} generated & emailed.`,
              kind: "success",
            });
            (onCashfreeSuccess || onRazorpaySuccess)?.(receipt);
          } else {
            toast({
              title: "Payment Pending Confirmation",
              description:
                "If money was debited, your receipt will be issued automatically once your bank confirms.",
              kind: "info",
            });
          }
        } finally {
          setVerifyingCf(false);
        }
      }
    } catch {
      toast({ title: "Checkout connection error", kind: "error" });
    } finally {
      setPayingCf(false);
    }
  }

  async function handleRazorpayCheckout() {
    setPayingRzp(true);
    try {
      const orderRes = await fetch("/api/payments/razorpay/create-order", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          purpose,
          billingPlanId,
          installmentId,
          itemTitle,
        }),
      });
      const orderData = await orderRes.json();
      if (!orderRes.ok) {
        toast({
          title: "Online checkout unavailable",
          description: orderData.error || "Please use Direct UPI QR below.",
          kind: "error",
        });
        return;
      }

      const loaded = await loadRazorpayScript();
      if (!loaded || !window.Razorpay) {
        toast({
          title: "Could not load Razorpay widget",
          description: "Please check your internet connection or use Direct UPI QR.",
          kind: "error",
        });
        return;
      }

      const rzp = new window.Razorpay({
        key: orderData.keyId || publicRzpKey,
        amount: orderData.amountPaise,
        currency: orderData.currency || "INR",
        name: orderData.merchantName || merchantName,
        description: orderData.itemTitle || itemTitle,
        order_id: orderData.orderId,
        prefill: orderData.prefill,
        theme: { color: "#059669" },
        handler: async (response: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          const verifyRes = await fetch("/api/payments/razorpay/verify", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            credentials: "include",
            body: JSON.stringify(response),
          });
          const verifyData = await verifyRes.json();
          if (!verifyRes.ok) {
            toast({
              title: "Verification failed",
              description: verifyData.error || "Contact support with your Payment ID.",
              kind: "error",
            });
            return;
          }
          toast({
            title: "Payment Verified Automatically!",
            description: `Official Receipt ${verifyData.receiptNumber} generated & emailed.`,
            kind: "success",
          });
          onRazorpaySuccess?.({
            receiptNumber: verifyData.receiptNumber,
            receiptUrl: verifyData.receiptUrl,
          });
        },
      });
      rzp.open();
    } catch {
      toast({ title: "Checkout connection error", kind: "error" });
    } finally {
      setPayingRzp(false);
    }
  }

  const utrTrimmed = value.transactionId.trim();
  const utrValid = value.paymentMode === "cash" || /^\d{12}$/.test(utrTrimmed);

  const formContent = (
    <div className="space-y-4">
      {/* Cashfree Hosted Checkout v3 Instant Online Button */}
      {showCashfreeButton ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-emerald-950">Instant Automated Verification</p>
              <p className="text-[11px] text-emerald-900/80">
                Receipt PDF, Lifetime Vault storage &amp; Gmail confirmation are issued automatically in seconds.
              </p>
            </div>
            <Badge variant="emerald">
              UPI / Cards / NetBanking
              {config?.cashfreeMode === "sandbox" ? " · Sandbox" : ""}
            </Badge>
          </div>
          <Button
            type="button"
            variant="emerald"
            size="lg"
            disabled={payingCf || verifyingCf}
            onClick={() => void handleCashfreeCheckout()}
            className="w-full h-11"
          >
            {payingCf || verifyingCf ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CreditCard className="h-4 w-4" />
            )}
            {verifyingCf
              ? "Verifying Payment with Bank..."
              : `Pay Online Instantly (UPI / Cards / NetBanking) · ${formatINR(amount)}`}
          </Button>
        </div>
      ) : null}

      {/* Razorpay Instant Online Button (ONLY rendered when enabled & keys present) */}
      {showRazorpayButton ? (
        <div className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-sm font-bold text-indigo-950">Instant Automated Verification</p>
              <p className="text-[11px] text-indigo-800/80">
                Receipt PDF, Vault storage &amp; Gmail confirmation are issued automatically in seconds.
              </p>
            </div>
            <Badge variant="default">Cards / UPI / NetBanking</Badge>
          </div>
          <Button
            type="button"
            size="lg"
            disabled={payingRzp}
            onClick={() => void handleRazorpayCheckout()}
            className="w-full h-11"
          >
            {payingRzp ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CreditCard className="h-4 w-4" />
            )}
            Pay Online Instantly (Cards / UPI / NetBanking) · {formatINR(amount)}
          </Button>
        </div>
      ) : null}

      {/* Direct Business UPI Checkout (Zero Fees) */}
      {showUpiDirect ? (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-emerald-700" />
              <div>
                <p className="text-sm font-bold text-emerald-950">
                  Direct Business UPI &amp; Bank Transfer (0% Gateway Fee)
                </p>
                <p className="text-[11px] text-emerald-900/80">
                  Scan exact amount-locked QR or pay via GPay / PhonePe / Paytm, then enter the 12-digit UTR below.
                </p>
              </div>
            </div>
            <Badge variant="emerald" className="text-sm px-3 py-1">
              {formatINR(amount)}
            </Badge>
          </div>

          <div className="grid gap-4 md:grid-cols-12 items-start">
            {/* QR Panel */}
            <div className="md:col-span-5 rounded-xl border border-emerald-200 bg-white p-3.5 text-center space-y-2.5">
              {config?.customQrImageBase64 ? (
                <div className="inline-flex rounded-lg border border-slate-200 p-0.5 text-[10px] font-semibold">
                  <button
                    type="button"
                    onClick={() => setQrMode("dynamic")}
                    className={`rounded-md px-2.5 py-1 ${
                      qrMode === "dynamic" ? "bg-emerald-600 text-white" : "text-slate-600"
                    }`}
                  >
                    Amount-Locked QR
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrMode("custom")}
                    className={`rounded-md px-2.5 py-1 ${
                      qrMode === "custom" ? "bg-emerald-600 text-white" : "text-slate-600"
                    }`}
                  >
                    Business QR
                  </button>
                </div>
              ) : null}

              <div className="flex justify-center">
                {qrMode === "custom" && config?.customQrImageBase64 ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={config.customQrImageBase64}
                    alt={`${merchantName} Business QR`}
                    className="h-44 w-44 rounded-lg object-contain border border-slate-100"
                  />
                ) : qrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrDataUrl}
                    alt={`Amount-locked UPI QR for ${formatINR(amount)}`}
                    className="h-44 w-44 rounded-lg border border-slate-100"
                  />
                ) : (
                  <div className="flex h-44 w-44 items-center justify-center rounded-lg bg-slate-50 text-xs text-slate-400">
                    Generating QR...
                  </div>
                )}
              </div>

              <p className="text-[11px] font-semibold text-slate-800">
                {qrMode === "dynamic"
                  ? `Locked to exactly ${formatINR(amount)}`
                  : `Enter exact amount: ${formatINR(amount)}`}
              </p>

              {upiIntentUri ? (
                <a
                  href={upiIntentUri}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 transition-colors"
                >
                  <Smartphone className="h-4 w-4" />
                  Pay Directly via GPay / PhonePe / Paytm
                </a>
              ) : null}
            </div>

            {/* Copyable UPI & Bank Transfer Box */}
            <div className="md:col-span-7 space-y-3 text-xs">
              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5">
                <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Merchant UPI ID
                </p>
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-sm font-bold text-emerald-700 break-all">
                    {merchantUpiId || "Configure in Admin → Payment Settings"}
                  </span>
                  {merchantUpiId ? (
                    <button
                      type="button"
                      onClick={() => void copyText("upi", merchantUpiId, "UPI ID")}
                      className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {copiedKey === "upi" ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" /> Copy
                        </>
                      )}
                    </button>
                  ) : null}
                </div>
                <p className="text-[11px] text-slate-500">
                  Merchant Name: <strong className="text-slate-800">{merchantName}</strong>
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 bg-white p-3.5 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5 text-indigo-600" />
                    Bank Transfer (NEFT / IMPS)
                  </p>
                  <Badge variant="slate" className="text-[10px]">
                    {config?.bankAccountType || "Savings"} A/C
                  </Badge>
                </div>
                <p>
                  Account Holder:{" "}
                  <strong className="text-slate-900">
                    {config?.bankAccountHolder || merchantName}
                  </strong>
                </p>
                <p>
                  Bank:{" "}
                  <strong className="text-slate-900">
                    {config?.bankName || "Axis Bank"}
                    {config?.bankBranch ? ` (${config.bankBranch})` : ""}
                  </strong>
                </p>
                {config?.bankAccountNumber ? (
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono">
                      A/C: <strong className="text-slate-900">{config.bankAccountNumber}</strong>
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void copyText("acct", config.bankAccountNumber, "Account Number")
                      }
                      className="text-[10px] font-semibold text-indigo-600 hover:underline inline-flex items-center gap-0.5"
                    >
                      {copiedKey === "acct" ? "Copied" : "Copy"}
                    </button>
                  </div>
                ) : (
                  <p className="text-[11px] text-slate-400">
                    (Add Bank A/C &amp; IFSC in Admin → Payment Settings when needed)
                  </p>
                )}
                {config?.bankIfsc ? (
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-mono">
                      IFSC: <strong className="text-slate-900">{config.bankIfsc}</strong>
                    </p>
                    <button
                      type="button"
                      onClick={() => void copyText("ifsc", config.bankIfsc, "IFSC Code")}
                      className="text-[10px] font-semibold text-indigo-600 hover:underline inline-flex items-center gap-0.5"
                    >
                      {copiedKey === "ifsc" ? "Copied" : "Copy"}
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="rounded-xl bg-white/80 border border-emerald-200/80 p-3 flex items-start gap-2 text-[11px] text-slate-600">
                <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                <span>
                  After payment, your 12-digit UTR is checked against duplicate reuse. Once Admin clicks
                  <strong> Verify &amp; Approve Payment</strong>, your official PDF receipt is generated, saved in My Documents, and emailed automatically.
                </span>
              </div>
            </div>
          </div>

          {/* Submission Fields */}
          <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-emerald-200/60">
            <div className="space-y-1">
              <Label>Payment App Used *</Label>
              <select
                value={value.paymentApp}
                onChange={(e) => {
                  const app = e.target.value as UpiAppName;
                  const mode: PaymentMode =
                    app === "Cash"
                      ? "cash"
                      : app === "Bank Transfer"
                        ? "imps"
                        : "upi";
                  onChange({ ...value, paymentApp: app, paymentMode: mode });
                }}
                className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
              >
                <option value="GPay">Google Pay (GPay)</option>
                <option value="PhonePe">PhonePe</option>
                <option value="Paytm">Paytm</option>
                <option value="Bank Transfer">Bank Transfer (NEFT / IMPS)</option>
                <option value="Cash">Cash (In Person — Pending Admin Approval)</option>
              </select>
            </div>

            {value.paymentMode !== "cash" ? (
              <div className="space-y-1">
                <Label>Exact 12-Digit UTR / Transaction Reference *</Label>
                <Input
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="e.g., 436281920384"
                  value={value.transactionId}
                  onChange={(e) => {
                    const digitsOnly = e.target.value.replace(/\D/g, "").slice(0, 12);
                    onChange({ ...value, transactionId: digitsOnly });
                  }}
                  className={`font-mono ${
                    utrTrimmed.length > 0 && !utrValid ? "border-rose-400 focus-visible:ring-rose-300" : ""
                  }`}
                />
                {utrTrimmed.length > 0 && !utrValid ? (
                  <p className="text-[11px] text-rose-600 font-medium">
                    Must be exactly 12 digits ({utrTrimmed.length}/12 entered).
                  </p>
                ) : (
                  <p className="text-[11px] text-slate-500">
                    Found as &ldquo;UPI Ref No.&rdquo; / &ldquo;UTR&rdquo; in your payment app receipt.
                  </p>
                )}
              </div>
            ) : null}
          </div>

          {value.paymentMode !== "cash" ? (
            <FileUploadField
              label="Payment Screenshot Proof (Optional)"
              uid={uid}
              folder="payment_proofs"
              fieldKey={`proof_${installmentId || purpose}`}
              value={value.screenshotUrl}
              onChange={(url) => onChange({ ...value, screenshotUrl: url })}
            />
          ) : (
            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Cash selected — no UTR or screenshot needed. Admin will approve this entry after receiving your cash payment.
            </p>
          )}

          <div className="space-y-1">
            <Label>Remarks (Optional)</Label>
            <Input
              placeholder="Optional note (e.g., paid from parent's account)"
              value={value.remarks}
              onChange={(e) => onChange({ ...value, remarks: e.target.value })}
            />
          </div>

          {!hideSubmitButton ? (
            <div className="flex flex-wrap gap-2 pt-1">
              <Button
                type="submit"
                variant="emerald"
                disabled={submitting || (value.paymentMode !== "cash" && !utrValid)}
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                {submitLabel}
              </Button>
              {onCancel ? (
                <Button type="button" variant="outline" onClick={onCancel}>
                  Cancel
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );

  if (onSubmit) {
    return <form onSubmit={onSubmit}>{formContent}</form>;
  }
  return formContent;
}
