import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { DEFAULT_ONBOARDING_SETTINGS } from "@/lib/billing-math";
import { getPaymentConfig } from "@/lib/payment-config";
import type { OnboardingSettings, UserRole } from "@/types";

export const FOUNDER_ADMIN_EMAIL = (
  process.env.ADMIN_NOTIFICATION_EMAIL || "founder.dubeyitinstitute@gmail.com"
)
  .trim()
  .toLowerCase();

export function isFounderAdminEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === FOUNDER_ADMIN_EMAIL;
}

/**
 * Automatically ensures the founder admin account has `role: "admin"` custom claim
 * and an active Firestore `users/{uid}` profile on login.
 */
export async function syncFounderAdminIfMatch(params: {
  uid: string;
  email?: string | null;
  displayName?: string | null;
}): Promise<boolean> {
  if (!isFounderAdminEmail(params.email)) return false;

  const { auth, db, configured } = getFirebaseAdmin();
  if (!configured || !auth || !db) return true;

  try {
    const existing = await auth.getUser(params.uid);
    if (existing.customClaims?.role !== "admin") {
      await auth.setCustomUserClaims(params.uid, {
        ...(existing.customClaims || {}),
        role: "admin",
      });
    }
    const now = new Date().toISOString();
    await db
      .collection("users")
      .doc(params.uid)
      .set(
        {
          uid: params.uid,
          email: params.email,
          displayName: params.displayName || existing.displayName || "Vikas Ashok Dubey",
          role: "admin" as UserRole,
          onboardingStatus: "active_confirmed",
          active: true,
          updatedAt: now,
        },
        { merge: true }
      );
  } catch (err) {
    console.error("[Auto-Admin Sync Error]", err);
  }
  return true;
}

export async function getOnboardingSettings(): Promise<OnboardingSettings> {
  try {
    const { db, configured } = getFirebaseAdmin();
    const paymentConfig = await getPaymentConfig();
    const dynamicBankDetails = {
      accountName: paymentConfig.bankAccountHolder || paymentConfig.merchantName,
      bankName: paymentConfig.bankName,
      accountNumber: paymentConfig.bankAccountNumber,
      ifsc: paymentConfig.bankIfsc,
      upiId: paymentConfig.merchantUpiId,
      branch: paymentConfig.bankBranch || "",
    };

    if (!configured || !db) {
      return {
        ...DEFAULT_ONBOARDING_SETTINGS,
        bankDetails: dynamicBankDetails,
      };
    }

    const snap = await db.collection("site_content").doc("onboarding_settings").get();
    if (!snap.exists) {
      return {
        ...DEFAULT_ONBOARDING_SETTINGS,
        bankDetails: dynamicBankDetails,
      };
    }
    const data = snap.data() as Partial<OnboardingSettings>;
    return {
      bookingFees: {
        ...DEFAULT_ONBOARDING_SETTINGS.bookingFees,
        ...(data.bookingFees || {}),
      },
      bankDetails: dynamicBankDetails,
      defaultLateFeePolicy: {
        ...DEFAULT_ONBOARDING_SETTINGS.defaultLateFeePolicy,
        ...(data.defaultLateFeePolicy || {}),
      },
    };
  } catch {
    return DEFAULT_ONBOARDING_SETTINGS;
  }
}

export function buildWhatsAppLink(phone: string | undefined, message: string): string {
  const digits = (phone || "").replace(/\D/g, "");
  const normalized = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
}
