"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  Save,
  QrCode,
  Building2,
  CreditCard,
  Upload,
  Trash2,
  Loader2,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  Lock,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { useToast } from "@/components/ui/toast";
import type { ActivePaymentMode, BankAccountType, PublicPaymentConfig } from "@/types";

const MAX_QR_DATA_URL_LENGTH = 550_000;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Could not read image."));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Invalid image file."));
    img.src = src;
  });
}

async function compressQrImage(file: File): Promise<string> {
  const raw = await readFileAsDataUrl(file);
  const img = await loadImage(raw);

  const render = (maxSize: number, quality: number) => {
    const scale = Math.min(1, maxSize / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return raw;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);
    return canvas.toDataURL("image/jpeg", quality);
  };

  let out = render(720, 0.85);
  if (out.length > MAX_QR_DATA_URL_LENGTH) out = render(560, 0.72);
  if (out.length > MAX_QR_DATA_URL_LENGTH) out = render(440, 0.6);
  return out;
}

const DEFAULT_FORM: PublicPaymentConfig = {
  activeMode: "UPI_DIRECT",
  merchantName: "Dubey IT Solutions",
  merchantUpiId: "9987823257@axisbank",
  customQrImageBase64: "",
  bankAccountHolder: "Dubey IT Solutions",
  bankName: "Axis Bank",
  bankAccountNumber: "",
  bankIfsc: "",
  bankAccountType: "Savings",
  bankBranch: "Thane West",
  razorpayEnabled: false,
  razorpayServerConfigured: false,
  razorpayPublicKeyConfigured: false,
  razorpayReady: false,
};

export function PaymentSettingsPanel() {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [form, setForm] = useState<PublicPaymentConfig>(DEFAULT_FORM);

  useEffect(() => {
    async function load() {
      setLoading(true);
      try {
        const res = await fetch("/api/admin/payment-config", { credentials: "include" });
        if (!res.ok) return;
        const d = await res.json();
        if (d.config) {
          setForm({ ...DEFAULT_FORM, ...d.config });
        }
      } finally {
        setLoading(false);
      }
    }
    void load();
  }, []);

  async function handleQrUpload(file: File) {
    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid file",
        description: "Please upload a JPG, PNG, or WebP QR code image.",
        kind: "error",
      });
      return;
    }
    setCompressing(true);
    try {
      const compressed = await compressQrImage(file);
      if (compressed.length > MAX_QR_DATA_URL_LENGTH) {
        toast({
          title: "Image too large",
          description: "Please crop tightly around your QR code and retry.",
          kind: "error",
        });
        return;
      }
      setForm((prev) => ({ ...prev, customQrImageBase64: compressed }));
      toast({
        title: "Custom QR compressed & staged",
        description: "Click 'Save Payment Settings' below to publish it live.",
        kind: "success",
      });
    } catch {
      toast({ title: "Could not process QR image", kind: "error" });
    } finally {
      setCompressing(false);
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch("/api/admin/payment-config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          activeMode: form.activeMode,
          merchantName: form.merchantName,
          merchantUpiId: form.merchantUpiId,
          customQrImageBase64: form.customQrImageBase64 || "",
          bankAccountHolder: form.bankAccountHolder,
          bankName: form.bankName,
          bankAccountNumber: form.bankAccountNumber,
          bankIfsc: form.bankIfsc,
          bankAccountType: form.bankAccountType,
          bankBranch: form.bankBranch || "",
          razorpayEnabled: form.razorpayServerConfigured ? form.razorpayEnabled : false,
        }),
      });
      const d = await res.json();
      if (!res.ok) {
        toast({ title: "Save failed", description: d.error || "Check inputs.", kind: "error" });
        return;
      }
      if (d.config) setForm({ ...DEFAULT_FORM, ...d.config });
      toast({ title: "Payment Settings Saved!", description: d.message, kind: "success" });
    } catch {
      toast({ title: "Network error saving payment settings", kind: "error" });
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-10 flex items-center justify-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
          Loading dynamic payment config from Firestore...
        </CardContent>
      </Card>
    );
  }

  const rzpReady = Boolean(form.razorpayServerConfigured && form.razorpayPublicKeyConfigured);

  return (
    <Card className="border-indigo-200/80 shadow-sm">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <QrCode className="h-5 w-5 text-emerald-600" />
              <CardTitle>Dynamic Payment &amp; Bank Settings</CardTitle>
            </div>
            <CardDescription className="mt-1">
              Saved directly in Firestore <code className="font-mono text-slate-800">settings/paymentConfig</code>.
              Switch your UPI ID, Paytm/GPay Business QR, Savings → Current Account, or enable Razorpay anytime with zero code edits.
            </CardDescription>
          </div>
          <Badge variant={form.activeMode === "UPI_DIRECT" ? "emerald" : "default"}>
            Active Mode: {form.activeMode.replace("_", " ")}
          </Badge>
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={handleSave} className="space-y-6">
          {/* Active Payment Mode Selector */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
            <Label className="text-xs font-bold uppercase tracking-wider text-slate-700">
              Active Checkout Mode
            </Label>
            <div className="grid gap-3 sm:grid-cols-3">
              {(
                [
                  {
                    id: "UPI_DIRECT",
                    title: "Direct Business UPI",
                    desc: "Zero gateway fees · Dynamic amount-locked QR + UTR verification",
                  },
                  {
                    id: "BOTH",
                    title: "Both (UPI + Razorpay)",
                    desc: "Show Direct UPI QR alongside instant online Razorpay button",
                  },
                  {
                    id: "RAZORPAY",
                    title: "Razorpay Only",
                    desc: "Cards, UPI, NetBanking auto-verified via HMAC + Webhook",
                  },
                ] as Array<{ id: ActivePaymentMode; title: string; desc: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, activeMode: opt.id }))}
                  className={`rounded-xl border p-3.5 text-left transition-all ${
                    form.activeMode === opt.id
                      ? "border-emerald-500 bg-emerald-50 shadow-sm"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-slate-900">{opt.title}</span>
                    {form.activeMode === opt.id ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    ) : null}
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Merchant & UPI Settings */}
          <div className="space-y-4">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
              Merchant &amp; UPI VPA Details
            </h4>
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="merchant-name">Merchant / Display Name *</Label>
                <Input
                  id="merchant-name"
                  required
                  placeholder="Dubey IT Solutions"
                  value={form.merchantName}
                  onChange={(e) => setForm((prev) => ({ ...prev, merchantName: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="merchant-upi">Merchant UPI ID (Paytm / GPay / PhonePe Business VPA) *</Label>
                <Input
                  id="merchant-upi"
                  required
                  placeholder="yourbusiness@paytm or name@axisbank"
                  value={form.merchantUpiId}
                  onChange={(e) => setForm((prev) => ({ ...prev, merchantUpiId: e.target.value }))}
                  className="font-mono"
                />
              </div>
            </div>

            {/* Optional Custom QR Upload */}
            <div className="rounded-xl border border-dashed border-slate-300 bg-white p-4 flex flex-col sm:flex-row items-start sm:items-center gap-4">
              {form.customQrImageBase64 ? (
                <div className="relative shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={form.customQrImageBase64}
                    alt="Custom Business QR Preview"
                    className="h-28 w-28 rounded-xl border border-slate-200 object-contain bg-white p-1"
                  />
                </div>
              ) : (
                <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 text-slate-400">
                  <QrCode className="h-10 w-10" />
                </div>
              )}
              <div className="space-y-2 flex-1">
                <p className="text-xs font-bold text-slate-900">
                  Optional Custom Paytm / GPay Business QR (Fallback Image)
                </p>
                <p className="text-[11px] text-slate-600 leading-relaxed">
                  Checkout automatically generates an amount-locked dynamic QR from your UPI ID above.
                  Upload your exact printed Paytm/GPay Business QR if you want students/clients to also have the option to scan your branded QR.
                </p>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleQrUpload(f);
                    e.target.value = "";
                  }}
                />
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={compressing}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {compressing ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Upload className="h-3.5 w-3.5" />
                    )}
                    {form.customQrImageBase64 ? "Replace QR Image" : "Upload Compressed QR"}
                  </Button>
                  {form.customQrImageBase64 ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setForm((prev) => ({ ...prev, customQrImageBase64: "" }))}
                    >
                      <Trash2 className="h-3.5 w-3.5 text-rose-500" /> Remove
                    </Button>
                  ) : null}
                </div>
              </div>
            </div>
          </div>

          {/* Bank Transfer Details */}
          <div className="space-y-4 border-t border-slate-100 pt-5">
            <h4 className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
              <Building2 className="h-4 w-4 text-indigo-600" />
              Bank Account Details (NEFT / IMPS / Receipts)
            </h4>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="space-y-1.5">
                <Label htmlFor="bank-holder">Account Holder Name *</Label>
                <Input
                  id="bank-holder"
                  required
                  value={form.bankAccountHolder}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, bankAccountHolder: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bank-name">Bank Name *</Label>
                <Input
                  id="bank-name"
                  required
                  placeholder="e.g., HDFC Bank / Axis Bank"
                  value={form.bankName}
                  onChange={(e) => setForm((prev) => ({ ...prev, bankName: e.target.value }))}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bank-type">Account Type *</Label>
                <select
                  id="bank-type"
                  className="h-10 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm"
                  value={form.bankAccountType}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      bankAccountType: e.target.value as BankAccountType,
                    }))
                  }
                >
                  <option value="Savings">Savings Account</option>
                  <option value="Current">Current Account</option>
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bank-account">Account Number</Label>
                <Input
                  id="bank-account"
                  className="font-mono"
                  placeholder="Switch anytime to Current A/C"
                  value={form.bankAccountNumber}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, bankAccountNumber: e.target.value }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bank-ifsc">IFSC Code</Label>
                <Input
                  id="bank-ifsc"
                  className="font-mono uppercase"
                  placeholder="e.g., HDFC0001234"
                  value={form.bankIfsc}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, bankIfsc: e.target.value.toUpperCase() }))
                  }
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="bank-branch">Branch</Label>
                <Input
                  id="bank-branch"
                  placeholder="e.g., Patlipada, Thane West"
                  value={form.bankBranch || ""}
                  onChange={(e) => setForm((prev) => ({ ...prev, bankBranch: e.target.value }))}
                />
              </div>
            </div>
          </div>

          {/* Plug-and-Play Razorpay Toggle */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <p className="text-sm font-bold text-slate-900 flex items-center gap-1.5">
                  <CreditCard className="h-4 w-4 text-blue-600" />
                  Plug-and-Play Razorpay Gateway Toggle
                  {!rzpReady ? <Lock className="h-3.5 w-3.5 text-amber-600" /> : null}
                </p>
                <p className="text-[11px] text-slate-600">
                  Enable instant Cards / UPI / NetBanking checkout whenever you finish Razorpay KYC and add env vars in Vercel.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  disabled={!rzpReady}
                  checked={Boolean(rzpReady && form.razorpayEnabled)}
                  onChange={(e) =>
                    setForm((prev) => ({ ...prev, razorpayEnabled: e.target.checked }))
                  }
                  className="h-4 w-4 accent-emerald-600 disabled:cursor-not-allowed"
                />
                <span className="text-xs font-bold text-slate-800">
                  {rzpReady
                    ? form.razorpayEnabled
                      ? "Razorpay Enabled"
                      : "Razorpay Disabled"
                    : "Locked (Env Vars Missing)"}
                </span>
              </label>
            </div>

            {!rzpReady ? (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-900 flex items-start gap-2">
                <AlertCircle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
                <div>
                  Gracefully disabled so the app never crashes. Add these Vercel environment variables when ready:
                  <code className="block font-mono text-[10px] mt-1 text-amber-950">
                    NEXT_PUBLIC_RAZORPAY_KEY_ID · RAZORPAY_KEY_ID · RAZORPAY_KEY_SECRET · RAZORPAY_WEBHOOK_SECRET
                  </code>
                </div>
              </div>
            ) : (
              <p className="text-[11px] text-emerald-700 flex items-center gap-1.5 font-medium">
                <CheckCircle2 className="h-3.5 w-3.5" />
                Server &amp; Public Razorpay keys detected! You can toggle Razorpay live anytime.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-[11px] text-slate-500">
              {form.updatedAt
                ? `Last updated ${new Date(form.updatedAt).toLocaleString("en-IN")}${form.updatedBy ? ` by ${form.updatedBy}` : ""}`
                : "Using default config until first save."}
            </p>
            <Button type="submit" variant="emerald" size="lg" disabled={saving}>
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              Save Payment Settings
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
