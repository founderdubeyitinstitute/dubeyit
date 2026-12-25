import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { getReferralSettings } from "@/lib/referrals-server";

export async function GET() {
  const settings = await getReferralSettings();
  return NextResponse.json({ settings });
}

export async function PUT(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Invalid settings payload" }, { status: 400 });
  }

  if (!configured || !db) {
    return NextResponse.json({
      ok: true,
      demoMode: true,
      settings: body,
      message: "Commission rules saved in preview mode.",
    });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  await db.collection("referral_settings").doc("config").set(body, { merge: true });
  return NextResponse.json({
    ok: true,
    demoMode: false,
    settings: body,
    message: "Commission rules updated in Firestore.",
  });
}
