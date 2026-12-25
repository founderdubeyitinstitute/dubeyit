import { NextResponse } from "next/server";
import { inquirySchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sanitizeText } from "@/lib/utils";
import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { sendInquiryAlertEmail } from "@/lib/email";
import { getReferralCodeFromCookie } from "@/lib/referrals-server";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit({ key: `inquiry:${ip}`, limit: 8, windowMs: 10 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Too many requests. Please wait ${limit.resetInSeconds}s and retry.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = inquirySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid inquiry data" },
        { status: 400 }
      );
    }

    const referralCode =
      (parsed.data.referralCode && /^REF-[A-Z0-9]{3,12}$/i.test(parsed.data.referralCode)
        ? parsed.data.referralCode.toUpperCase()
        : null) || getReferralCodeFromCookie(request);

    const record = {
      source: parsed.data.source,
      name: sanitizeText(parsed.data.name),
      email: sanitizeText(parsed.data.email),
      phone: sanitizeText(parsed.data.phone),
      organization: sanitizeText(parsed.data.organization || ""),
      subject: sanitizeText(parsed.data.subject),
      message: sanitizeText(parsed.data.message),
      referralCode: referralCode || null,
      status: "new",
      createdAt: new Date().toISOString(),
    };

    const { db, configured } = getFirebaseAdmin();
    let docId = `demo-inq-${Date.now()}`;
    if (configured && db) {
      const ref = await db.collection("inquiries").add(record);
      docId = ref.id;
    }

    await sendInquiryAlertEmail(record).catch((e) =>
      console.error("[Inquiry Email Error]", e)
    );

    return NextResponse.json({ ok: true, id: docId });
  } catch {
    return NextResponse.json({ error: "Unable to process inquiry." }, { status: 500 });
  }
}
