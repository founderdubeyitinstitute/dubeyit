import { BUSINESS } from "@/config/business";
import { getFirebaseAdmin } from "@/lib/firebase/admin";
import {
  getPublicRazorpayKeyId,
  isRazorpayConfigured,
  isRazorpayFrontendReady,
} from "@/lib/razorpay";
import { getCashfreeMode, isCashfreeConfigured } from "@/lib/cashfree";
import type { ActivePaymentMode, OnboardingSettings, PaymentConfig, PublicPaymentConfig } from "@/types";

export const DEFAULT_PAYMENT_CONFIG: PaymentConfig = {
  activeMode: "UPI_DIRECT",
  merchantName: "Dubey IT Solutions",
  merchantUpiId: "9987823257@axisbank",
  customQrImageBase64: "",
  bankAccountHolder: BUSINESS.entities.solutions,
  bankName: "Axis Bank",
  bankAccountNumber: "",
  bankIfsc: "",
  bankAccountType: "Savings",
  bankBranch: "Thane West",
  razorpayEnabled: false,
  cashfreeEnabled: false,
};

const VALID_ACTIVE_MODES: ActivePaymentMode[] = [
  "UPI_DIRECT",
  "CASHFREE",
  "RAZORPAY",
  "UPI_AND_CASHFREE",
  "BOTH",
];

/**
 * Standard NPCI UPI deep-link intent URI builder for amount-locked QR codes
 * and one-tap GPay / PhonePe / Paytm mobile buttons.
 */
export function buildUpiIntentUri(params: {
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

export function toPublicPaymentConfig(config: PaymentConfig): PublicPaymentConfig {
  const serverOk = isRazorpayConfigured();
  const publicKey = getPublicRazorpayKeyId();
  const publicOk = Boolean(publicKey);
  const razorpayReady = Boolean(config.razorpayEnabled && serverOk && publicOk);
  const cashfreeAvailable = isCashfreeConfigured();
  const cashfreeMode = getCashfreeMode();
  const cashfreeReady = Boolean(config.cashfreeEnabled && cashfreeAvailable);

  return {
    ...config,
    razorpayEnabled: Boolean(config.razorpayEnabled && isRazorpayFrontendReady()),
    razorpayServerConfigured: serverOk,
    razorpayPublicKeyConfigured: publicOk,
    razorpayReady,
    razorpayKeyId: razorpayReady && publicKey ? publicKey : undefined,
    cashfreeEnabled: Boolean(config.cashfreeEnabled && cashfreeAvailable),
    cashfreeAvailable,
    cashfreeMode,
    cashfreeReady,
  };
}

/**
 * Server-side reader for Firestore `settings/paymentConfig`.
 * Falls back gracefully to legacy `site_content/onboarding_settings.bankDetails`
 * and then `DEFAULT_PAYMENT_CONFIG` so the app never crashes.
 */
export async function getPaymentConfig(): Promise<PaymentConfig> {
  try {
    const { db, configured } = getFirebaseAdmin();
    if (!configured || !db) return DEFAULT_PAYMENT_CONFIG;

    const snap = await db.collection("settings").doc("paymentConfig").get();
    if (snap.exists) {
      const data = snap.data() as Partial<PaymentConfig>;
      return {
        ...DEFAULT_PAYMENT_CONFIG,
        ...data,
        activeMode:
          data.activeMode && VALID_ACTIVE_MODES.includes(data.activeMode)
            ? data.activeMode
            : "UPI_DIRECT",
        bankAccountType: data.bankAccountType === "Current" ? "Current" : "Savings",
        razorpayEnabled: Boolean(data.razorpayEnabled),
        cashfreeEnabled: Boolean(data.cashfreeEnabled),
      };
    }

    // Backward-compatible migration fallback from `site_content/onboarding_settings`
    const legacySnap = await db.collection("site_content").doc("onboarding_settings").get();
    if (legacySnap.exists) {
      const legacy = legacySnap.data() as Partial<OnboardingSettings>;
      if (legacy.bankDetails) {
        return {
          ...DEFAULT_PAYMENT_CONFIG,
          merchantName: legacy.bankDetails.accountName || DEFAULT_PAYMENT_CONFIG.merchantName,
          merchantUpiId: legacy.bankDetails.upiId || DEFAULT_PAYMENT_CONFIG.merchantUpiId,
          bankAccountHolder:
            legacy.bankDetails.accountName || DEFAULT_PAYMENT_CONFIG.bankAccountHolder,
          bankName: legacy.bankDetails.bankName || DEFAULT_PAYMENT_CONFIG.bankName,
          bankAccountNumber: legacy.bankDetails.accountNumber || "",
          bankIfsc: legacy.bankDetails.ifsc || "",
          bankBranch: legacy.bankDetails.branch || "",
        };
      }
    }

    return DEFAULT_PAYMENT_CONFIG;
  } catch {
    return DEFAULT_PAYMENT_CONFIG;
  }
}

export async function getPublicPaymentConfig(): Promise<PublicPaymentConfig> {
  const config = await getPaymentConfig();
  return toPublicPaymentConfig(config);
}

/**
 * Checks Firestore across BOTH `payment_proofs` and `payments` to block duplicate
 * 12-digit UTR reuse across any user.
 */
export async function checkDuplicateUtr(utr: string): Promise<{
  duplicate: boolean;
  existingSource?: "payment_proofs" | "payments";
}> {
  const normalized = utr.trim();
  if (!normalized) return { duplicate: false };

  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) return { duplicate: false };

  const [proofSnap, paymentSnap] = await Promise.all([
    db.collection("payment_proofs").where("transactionId", "==", normalized).get(),
    db.collection("payments").where("transactionRef", "==", normalized).get(),
  ]);

  const activeProof = proofSnap.docs.find((d) => {
    const status = String(d.data()?.status || "");
    return status !== "rejected";
  });
  if (activeProof) {
    return { duplicate: true, existingSource: "payment_proofs" };
  }

  if (!paymentSnap.empty) {
    return { duplicate: true, existingSource: "payments" };
  }

  return { duplicate: false };
}
