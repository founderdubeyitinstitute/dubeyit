import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { DEMO_REFERRAL_PARTNERS } from "@/data/referrals";
import { generateReferralCode } from "@/lib/referrals-server";
import type { ReferralPartner } from "@/types";

export async function GET(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ partners: DEMO_REFERRAL_PARTNERS, demoMode: true });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    if (decoded.role === "admin") {
      const snap = await db.collection("referral_partners").get();
      const partners = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<ReferralPartner, "id">),
      }));
      return NextResponse.json({ partners, demoMode: false });
    }

    const snap = await db
      .collection("referral_partners")
      .where("uid", "==", decoded.uid)
      .limit(1)
      .get();
    const partners = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ReferralPartner, "id">),
    }));
    return NextResponse.json({ partners, demoMode: false });
  } catch (err) {
    console.error("[Referral Partners GET Error]", err);
    return NextResponse.json({ error: "Failed to load partners." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  const body = (await request.json().catch(() => ({}))) as {
    name?: string;
    email?: string;
    phone?: string;
  };

  if (!configured || !db) {
    const partner: ReferralPartner = {
      id: `partner-${Date.now()}`,
      uid: "demo-partner-1",
      name: body.name || "Referral Partner",
      email: body.email || "partner@demo.local",
      phone: body.phone,
      referralCode: generateReferralCode(body.name || "DIT"),
      totalClicks: 0,
      totalLeads: 0,
      pendingEarnings: 0,
      eligibleEarnings: 0,
      paidEarnings: 0,
      active: true,
      createdAt: new Date().toISOString(),
    };
    return NextResponse.json({ ok: true, partner, demoMode: true });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const existing = await db
    .collection("referral_partners")
    .where("uid", "==", decoded.uid)
    .limit(1)
    .get();
  if (!existing.empty) {
    const d = existing.docs[0];
    return NextResponse.json({
      ok: true,
      partner: { id: d.id, ...(d.data() as Omit<ReferralPartner, "id">) },
    });
  }

  const partner: ReferralPartner = {
    id: decoded.uid,
    uid: decoded.uid,
    name: body.name || (decoded.name as string) || decoded.email || "Partner",
    email: body.email || decoded.email || "",
    phone: body.phone || "",
    referralCode: generateReferralCode(body.name || decoded.email || "DIT"),
    totalClicks: 0,
    totalLeads: 0,
    pendingEarnings: 0,
    eligibleEarnings: 0,
    paidEarnings: 0,
    active: true,
    createdAt: new Date().toISOString(),
  };

  await db.collection("referral_partners").doc(decoded.uid).set(partner);
  return NextResponse.json({ ok: true, partner, demoMode: false });
}

export async function PUT(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    upiId?: string;
    bankAccountName?: string;
    bankAccountNumber?: string;
    bankIfsc?: string;
    phone?: string;
    active?: boolean;
  };

  if (!configured || !db) {
    return NextResponse.json({ ok: true, demoMode: true, message: "Saved in preview mode." });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const targetId = decoded.role === "admin" && body.id ? body.id : decoded.uid;
  const updateData: Record<string, unknown> = {};
  if (typeof body.upiId === "string") updateData.upiId = body.upiId.trim();
  if (typeof body.bankAccountName === "string") updateData.bankAccountName = body.bankAccountName.trim();
  if (typeof body.bankAccountNumber === "string") updateData.bankAccountNumber = body.bankAccountNumber.trim();
  if (typeof body.bankIfsc === "string") updateData.bankIfsc = body.bankIfsc.trim().toUpperCase();
  if (typeof body.phone === "string") updateData.phone = body.phone.trim();
  if (decoded.role === "admin" && typeof body.active === "boolean") updateData.active = body.active;

  await db.collection("referral_partners").doc(targetId).set(updateData, { merge: true });
  return NextResponse.json({ ok: true, demoMode: false });
}
