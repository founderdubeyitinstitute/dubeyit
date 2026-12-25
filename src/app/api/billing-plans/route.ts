import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { billingPlanSchema } from "@/lib/validators";
import { DEMO_BILLING_PLANS } from "@/data/demo-portal";
import type { BillingPlan } from "@/types";

export async function GET(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  const { searchParams } = new URL(request.url);
  const uidFilter = searchParams.get("uid");

  if (!configured || !db) {
    const plans = uidFilter
      ? DEMO_BILLING_PLANS.filter((p) => p.uid === uidFilter)
      : DEMO_BILLING_PLANS;
    return NextResponse.json({ plans, demoMode: true });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    let queryRef: FirebaseFirestore.Query = db.collection("billing_plans");
    if (decoded.role === "admin") {
      if (uidFilter) queryRef = queryRef.where("uid", "==", uidFilter);
    } else {
      queryRef = queryRef.where("uid", "==", decoded.uid);
    }

    const snap = await queryRef.get();
    const plans = snap.docs
      .map((doc) => ({ id: doc.id, ...(doc.data() as Omit<BillingPlan, "id">) }))
      .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

    return NextResponse.json({ plans, demoMode: false });
  } catch (err) {
    console.error("[Billing Plans GET Error]", err);
    return NextResponse.json({ error: "Failed to load billing plans." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    const body = await request.json();
    const parsed = billingPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid billing plan" },
        { status: 400 }
      );
    }
    const now = new Date().toISOString();
    const plan: BillingPlan = {
      ...parsed.data,
      id: parsed.data.id || `plan-demo-${Date.now()}`,
      createdBy: "demo-admin-1",
      createdAt: now,
      updatedAt: now,
    };
    return NextResponse.json({ ok: true, plan, demoMode: true });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = billingPlanSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid billing plan" },
        { status: 400 }
      );
    }

    const data = parsed.data;
    // Server-side integrity check on discount calculation & installment sum
    const expectedFinal =
      data.discountType === "flat"
        ? Math.max(0, data.standardAmount - Math.round(data.discountValue))
        : data.discountType === "percent"
          ? Math.max(
              0,
              Math.round(data.standardAmount * (1 - Math.min(100, data.discountValue) / 100))
            )
          : data.standardAmount;

    const installmentSum = data.installments.reduce((s, i) => s + i.amount, 0);
    if (installmentSum !== expectedFinal) {
      return NextResponse.json(
        {
          error: `Installments total (₹${installmentSum}) must equal final discounted amount (₹${expectedFinal}).`,
        },
        { status: 400 }
      );
    }

    const now = new Date().toISOString();
    const docId = data.id || `plan_${Date.now()}`;
    const docRef = db.collection("billing_plans").doc(docId);
    const existing = await docRef.get();

    const plan: BillingPlan = {
      ...data,
      id: docId,
      finalAmount: expectedFinal,
      createdBy: decoded.uid,
      createdAt: existing.exists ? (existing.data()?.createdAt as string) || now : now,
      updatedAt: now,
    };

    await docRef.set(plan);
    return NextResponse.json({ ok: true, plan, demoMode: false });
  } catch (err) {
    console.error("[Billing Plans POST Error]", err);
    return NextResponse.json({ error: "Failed to save billing plan." }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  const { searchParams } = new URL(request.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing plan id" }, { status: 400 });
  }

  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ ok: true, demoMode: true });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    await db.collection("billing_plans").doc(id).delete();
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("[Billing Plans DELETE Error]", err);
    return NextResponse.json({ error: "Failed to delete billing plan." }, { status: 500 });
  }
}
