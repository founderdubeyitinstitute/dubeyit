import { NextResponse } from "next/server";
import { FieldValue } from "firebase-admin/firestore";
import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit({ key: `ref-click:${ip}`, limit: 25, windowMs: 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json({ ok: false }, { status: 429 });
  }

  try {
    const body = (await request.json()) as { code?: string };
    const code = (body.code || "").trim().toUpperCase();
    if (!/^REF-[A-Z0-9]{3,12}$/.test(code)) {
      return NextResponse.json({ error: "Invalid referral code" }, { status: 400 });
    }

    const { db, configured } = getFirebaseAdmin();
    if (!configured || !db) {
      return NextResponse.json({ ok: true, demoMode: true });
    }

    const snap = await db
      .collection("referral_partners")
      .where("referralCode", "==", code)
      .limit(1)
      .get();
    if (!snap.empty) {
      await snap.docs[0].ref.update({ totalClicks: FieldValue.increment(1) });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
