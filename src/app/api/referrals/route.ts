import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { DEMO_REFERRAL_PAYOUTS, DEMO_REFERRALS } from "@/data/referrals";
import type { ReferralPayout, ReferralRecord } from "@/types";

export async function GET(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({
      referrals: DEMO_REFERRALS,
      payouts: DEMO_REFERRAL_PAYOUTS,
      demoMode: true,
    });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    if (decoded.role === "admin") {
      const [refSnap, paySnap] = await Promise.all([
        db.collection("referrals").orderBy("updatedAt", "desc").limit(200).get(),
        db.collection("referral_payouts").orderBy("paidAt", "desc").limit(100).get(),
      ]);
      return NextResponse.json({
        referrals: refSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralRecord, "id">) })),
        payouts: paySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralPayout, "id">) })),
        demoMode: false,
      });
    }

    const [refSnap, paySnap] = await Promise.all([
      db.collection("referrals").where("partnerUid", "==", decoded.uid).get(),
      db.collection("referral_payouts").where("partnerUid", "==", decoded.uid).get(),
    ]);
    return NextResponse.json({
      referrals: refSnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralRecord, "id">) })),
      payouts: paySnap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<ReferralPayout, "id">) })),
      demoMode: false,
    });
  } catch (err) {
    console.error("[Referrals GET Error]", err);
    return NextResponse.json({ error: "Failed to load referrals." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  const body = (await request.json().catch(() => ({}))) as {
    referralId?: string;
    action?: "approve" | "reject" | "mark_paid";
    transactionRef?: string;
    method?: "upi" | "bank_transfer";
    notes?: string;
  };

  if (!body.referralId || !body.action) {
    return NextResponse.json({ error: "referralId and action required." }, { status: 400 });
  }

  if (!configured || !db) {
    return NextResponse.json({
      ok: true,
      demoMode: true,
      message: `Action "${body.action}" applied in preview mode.`,
    });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    const refDoc = db.collection("referrals").doc(body.referralId);
    const snap = await refDoc.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Referral not found." }, { status: 404 });
    }
    const rec = snap.data() as ReferralRecord;
    const now = new Date().toISOString();

    if (body.action === "approve") {
      if (rec.paymentPct < 100) {
        return NextResponse.json(
          { error: "Strict payout rule: Full 100% payment must be verified before approving payout." },
          { status: 400 }
        );
      }
      await refDoc.update({ status: "eligible", updatedAt: now });
      return NextResponse.json({ ok: true, status: "eligible" });
    }

    if (body.action === "reject") {
      await refDoc.update({ status: "rejected", updatedAt: now });
      return NextResponse.json({ ok: true, status: "rejected" });
    }

    if (body.action === "mark_paid") {
      if (rec.paymentPct < 100) {
        return NextResponse.json(
          { error: "Cannot release payout before 100% payment is verified." },
          { status: 400 }
        );
      }
      if (!body.transactionRef?.trim()) {
        return NextResponse.json({ error: "Transaction reference is required." }, { status: 400 });
      }
      await refDoc.update({
        status: "paid",
        payoutRef: body.transactionRef.trim(),
        updatedAt: now,
      });
      await db.collection("referral_payouts").add({
        partnerUid: rec.partnerUid,
        partnerCode: rec.partnerCode,
        partnerName: rec.partnerName,
        amount: rec.commissionAmount,
        method: body.method || "upi",
        transactionRef: body.transactionRef.trim(),
        referralIds: [body.referralId],
        paidAt: now,
        paidBy: decoded.email || decoded.uid,
        notes: body.notes || "",
      });
      const partnerRef = db.collection("referral_partners").doc(rec.partnerUid);
      const pSnap = await partnerRef.get();
      if (pSnap.exists) {
        const pd = pSnap.data() || {};
        await partnerRef.update({
          eligibleEarnings: Math.max(0, (pd.eligibleEarnings || 0) - rec.commissionAmount),
          paidEarnings: (pd.paidEarnings || 0) + rec.commissionAmount,
        });
      }
      return NextResponse.json({ ok: true, status: "paid" });
    }

    return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
  } catch (err) {
    console.error("[Referrals PUT Error]", err);
    return NextResponse.json({ error: "Failed to update referral." }, { status: 500 });
  }
}
