import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import {
  DEFAULT_PAYMENT_CONFIG,
  getPaymentConfig,
  getPublicPaymentConfig,
  toPublicPaymentConfig,
} from "@/lib/payment-config";
import { paymentConfigSchema } from "@/lib/validators";
import { isRazorpayConfigured, isRazorpayFrontendReady } from "@/lib/razorpay";
import { getCashfreeMode, isCashfreeConfigured } from "@/lib/cashfree";
import type { PaymentConfig } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * GET /api/admin/payment-config
 * Returns non-secret checkout configuration from Firestore `settings/paymentConfig`
 * (safe for checkout display by authenticated users and public catalog views).
 */
export async function GET() {
  try {
    const publicConfig = await getPublicPaymentConfig();
    return NextResponse.json({
      config: publicConfig,
      envStatus: {
        razorpayServerConfigured: isRazorpayConfigured(),
        razorpayFrontendReady: isRazorpayFrontendReady(),
        cashfreeAvailable: isCashfreeConfigured(),
        cashfreeMode: getCashfreeMode(),
      },
    });
  } catch (err) {
    console.error("[Payment Config GET Error]", err);
    return NextResponse.json({
      config: toPublicPaymentConfig(DEFAULT_PAYMENT_CONFIG),
      envStatus: {
        razorpayServerConfigured: isRazorpayConfigured(),
        razorpayFrontendReady: isRazorpayFrontendReady(),
        cashfreeAvailable: isCashfreeConfigured(),
        cashfreeMode: getCashfreeMode(),
      },
    });
  }
}

/**
 * PUT /api/admin/payment-config
 * Strictly Admin-only. Updates Firestore `settings/paymentConfig` and keeps legacy
 * `site_content/onboarding_settings.bankDetails` synchronized.
 */
export async function PUT(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json(
      { error: "Firebase Admin SDK is not configured." },
      { status: 503 }
    );
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = paymentConfigSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment configuration." },
        { status: 400 }
      );
    }

    const serverRazorpayOk = isRazorpayConfigured();
    const serverCashfreeOk = isCashfreeConfigured();
    const safeRazorpayEnabled = serverRazorpayOk ? parsed.data.razorpayEnabled : false;
    const safeCashfreeEnabled = serverCashfreeOk ? parsed.data.cashfreeEnabled : false;
    const now = new Date().toISOString();

    const updatedConfig: PaymentConfig = {
      ...parsed.data,
      customQrImageBase64: parsed.data.customQrImageBase64 || "",
      razorpayEnabled: safeRazorpayEnabled,
      cashfreeEnabled: safeCashfreeEnabled,
      updatedAt: now,
      updatedBy: decoded.email || decoded.uid,
    };

    // Write canonical document at settings/paymentConfig
    await db.collection("settings").doc("paymentConfig").set(updatedConfig, { merge: true });

    // Keep legacy onboarding_settings.bankDetails synced so existing views stay consistent
    await db
      .collection("site_content")
      .doc("onboarding_settings")
      .set(
        {
          bankDetails: {
            accountName: updatedConfig.bankAccountHolder || updatedConfig.merchantName,
            bankName: updatedConfig.bankName,
            accountNumber: updatedConfig.bankAccountNumber,
            ifsc: updatedConfig.bankIfsc,
            upiId: updatedConfig.merchantUpiId,
            branch: updatedConfig.bankBranch || "",
          },
          updatedAt: now,
        },
        { merge: true }
      );

    const saved = await getPaymentConfig();

    const lockedWarnings: string[] = [];
    if (parsed.data.cashfreeEnabled && !serverCashfreeOk) {
      lockedWarnings.push("Cashfree stayed disabled because CASHFREE_CLIENT_ID / CASHFREE_CLIENT_SECRET env vars are not set yet.");
    }
    if (parsed.data.razorpayEnabled && !serverRazorpayOk) {
      lockedWarnings.push("Razorpay stayed disabled because RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET env vars are not set yet.");
    }

    return NextResponse.json({
      ok: true,
      config: toPublicPaymentConfig(saved),
      message:
        lockedWarnings.length > 0
          ? `Saved! ${lockedWarnings.join(" ")}`
          : "Payment & bank settings saved to settings/paymentConfig.",
    });
  } catch (err) {
    console.error("[Payment Config PUT Error]", err);
    return NextResponse.json({ error: "Failed to save payment settings." }, { status: 500 });
  }
}
