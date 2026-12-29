import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { getOnboardingSettings } from "@/lib/auth-server";
import { onboardingSettingsSchema } from "@/lib/validators";

export async function GET() {
  const settings = await getOnboardingSettings();
  return NextResponse.json({ settings });
}

export async function PUT(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = onboardingSettingsSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid onboarding settings." },
        { status: 400 }
      );
    }

    await db
      .collection("site_content")
      .doc("onboarding_settings")
      .set(
        {
          ...parsed.data,
          updatedAt: new Date().toISOString(),
          updatedBy: decoded.uid,
        },
        { merge: true }
      );

    // Keep canonical settings/paymentConfig bank/UPI fields synchronized
    await db
      .collection("settings")
      .doc("paymentConfig")
      .set(
        {
          merchantUpiId: parsed.data.bankDetails.upiId,
          bankAccountHolder: parsed.data.bankDetails.accountName,
          bankName: parsed.data.bankDetails.bankName,
          bankAccountNumber: parsed.data.bankDetails.accountNumber,
          bankIfsc: parsed.data.bankDetails.ifsc,
          bankBranch: parsed.data.bankDetails.branch || "",
          updatedAt: new Date().toISOString(),
          updatedBy: decoded.email || decoded.uid,
        },
        { merge: true }
      );

    return NextResponse.json({
      ok: true,
      settings: parsed.data,
      message: "Booking fees, bank/UPI details & late fee policy saved.",
    });
  } catch (err) {
    console.error("[Onboarding Settings PUT Error]", err);
    return NextResponse.json({ error: "Failed to save settings." }, { status: 500 });
  }
}
