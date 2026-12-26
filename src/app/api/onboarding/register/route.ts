import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { publicSignupRoleSchema } from "@/lib/validators";
import { isFounderAdminEmail, syncFounderAdminIfMatch, getOnboardingSettings } from "@/lib/auth-server";
import { sendAdminAlertEmail } from "@/lib/email";
import { sanitizeText } from "@/lib/utils";

export async function POST(request: Request) {
  const { db, auth, configured } = getFirebaseAdmin();
  if (!configured || !db || !auth) {
    return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      displayName?: string;
      phone?: string;
      requestedRole?: string;
      referredBy?: string | null;
    };

    const email = decoded.email || "";
    if (isFounderAdminEmail(email)) {
      await syncFounderAdminIfMatch({
        uid: decoded.uid,
        email,
        displayName: body.displayName || (decoded.name as string | undefined),
      });
      return NextResponse.json({
        ok: true,
        role: "admin",
        onboardingStatus: "active_confirmed",
      });
    }

    const parsedRole = publicSignupRoleSchema.safeParse(body.requestedRole || "student");
    const requestedRole = parsedRole.success ? parsedRole.data : "student";
    const settings = await getOnboardingSettings();
    const bookingFeeRequired = settings.bookingFees[requestedRole] ?? 0;

    const userRef = db.collection("users").doc(decoded.uid);
    const existingSnap = await userRef.get();
    if (existingSnap.exists && existingSnap.data()?.onboardingStatus) {
      return NextResponse.json({
        ok: true,
        role: existingSnap.data()?.role || requestedRole,
        onboardingStatus: existingSnap.data()?.onboardingStatus,
      });
    }

    const now = new Date().toISOString();
    const cleanName = sanitizeText(body.displayName || (decoded.name as string) || email || "New User");
    const cleanPhone = body.phone ? sanitizeText(body.phone) : "";

    await userRef.set(
      {
        uid: decoded.uid,
        email,
        displayName: cleanName,
        phone: cleanPhone,
        role: requestedRole,
        requestedRole,
        onboardingStatus: "registered_pending_approval",
        bookingFeeRequired,
        bookingFeeStatus: bookingFeeRequired > 0 ? "pending" : "not_required",
        referredBy: body.referredBy || null,
        active: true,
        createdAt: now,
      },
      { merge: true }
    );

    // Sync initial custom claim (non-admin)
    try {
      const fbUser = await auth.getUser(decoded.uid);
      if (fbUser.customClaims?.role !== "admin") {
        await auth.setCustomUserClaims(decoded.uid, {
          ...(fbUser.customClaims || {}),
          role: requestedRole,
        });
      }
    } catch {
      // non-fatal
    }

    await sendAdminAlertEmail({
      subject: `[NEW SIGNUP] ${cleanName} (${requestedRole.replace("_", " ").toUpperCase()})`,
      heading: "New User Registration — Approval Required",
      lines: [
        `<strong>Name:</strong> ${cleanName}`,
        `<strong>Email:</strong> ${email}`,
        cleanPhone ? `<strong>Phone:</strong> ${cleanPhone}` : "",
        `<strong>Requested Portal:</strong> ${requestedRole.replace("_", " ").toUpperCase()}`,
        `<strong>Booking Fee Configured:</strong> INR ${bookingFeeRequired.toLocaleString("en-IN")}`,
        `Approve or reject this user inside Admin Command Center → Onboarding Queue.`,
      ].filter(Boolean),
    }).catch((e) => console.error("[New Signup Admin Alert Error]", e));

    return NextResponse.json({
      ok: true,
      role: requestedRole,
      onboardingStatus: "registered_pending_approval",
      bookingFeeRequired,
    });
  } catch (err) {
    console.error("[Onboarding Register Error]", err);
    return NextResponse.json({ error: "Failed to register onboarding profile." }, { status: 500 });
  }
}
