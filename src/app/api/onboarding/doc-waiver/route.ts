import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { sendAdminAlertEmail } from "@/lib/email";
import { sanitizeText } from "@/lib/utils";
import type { AppUser } from "@/types";

export async function POST(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json().catch(() => ({}))) as { reason?: string };
    const reason = sanitizeText(String(body.reason || "")).slice(0, 500);
    if (reason.length < 5) {
      return NextResponse.json(
        { error: "Please share a short reason (at least 5 characters) for requesting a document waiver." },
        { status: 400 }
      );
    }

    const userRef = db.collection("users").doc(decoded.uid);
    const snap = await userRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "User profile not found." }, { status: 404 });
    }
    const user = snap.data() as AppUser;
    const now = new Date().toISOString();

    await userRef.update({
      kycDocsWaiverStatus: "pending",
      kycDocsWaiverReason: reason,
      kycDocsWaiverRequestedAt: now,
    });

    await sendAdminAlertEmail({
      subject: `[DOC WAIVER REQUEST] ${user.displayName} (${user.role.toUpperCase()})`,
      heading: "Request to Make KYC Document Uploads Optional",
      lines: [
        `<strong>User:</strong> ${user.displayName} (${user.email})`,
        `<strong>Role:</strong> ${user.role.replace("_", " ").toUpperCase()}`,
        `<strong>Reason:</strong> ${reason}`,
        `Approve or reject in Admin Command Center → Onboarding Queue so the user can submit their form smoothly.`,
      ],
    }).catch((e) => console.error("[Doc Waiver Alert Error]", e));

    return NextResponse.json({
      ok: true,
      kycDocsWaiverStatus: "pending",
      message: "Request sent to Admin! Once approved, document uploads become optional for your account.",
    });
  } catch (err) {
    console.error("[Doc Waiver POST Error]", err);
    return NextResponse.json({ error: "Failed to submit document waiver request." }, { status: 500 });
  }
}
