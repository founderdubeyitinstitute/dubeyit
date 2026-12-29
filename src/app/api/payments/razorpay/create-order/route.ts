import { NextResponse } from "next/server";
import { z } from "zod";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { calculateInstallmentLateFee } from "@/lib/billing-math";
import { getPaymentConfig } from "@/lib/payment-config";
import { getOnboardingSettings } from "@/lib/auth-server";
import { getPublicRazorpayKeyId, getRazorpayInstance, isRazorpayConfigured } from "@/lib/razorpay";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { AppUser, BillingPlan } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const razorpayCreateOrderBodySchema = z.object({
  purpose: z.enum(["installment", "booking_fee"]).default("installment"),
  billingPlanId: z.string().max(120).optional(),
  installmentId: z.string().max(120).optional(),
  itemTitle: z.string().max(220).optional(),
});

/**
 * POST /api/payments/razorpay/create-order
 *
 * Strictly validates the authenticated user & computes the EXACT pending amount
 * straight from Firestore (NEVER trusts any client-sent amount).
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit({ key: `rzp-v2-order:${ip}`, limit: 15, windowMs: 5 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Retry in ${limit.resetInSeconds}s.` },
      { status: 429 }
    );
  }

  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json(
      { error: "Firebase Admin SDK is not configured." },
      { status: 503 }
    );
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Authentication required to create a payment order." },
      { status: 401 }
    );
  }

  const paymentConfig = await getPaymentConfig();
  if (!paymentConfig.razorpayEnabled || !isRazorpayConfigured()) {
    return NextResponse.json(
      {
        error: "Online Razorpay checkout is currently disabled. Please pay via Direct UPI QR.",
      },
      { status: 503 }
    );
  }

  const razorpay = getRazorpayInstance();
  const publicKeyId = getPublicRazorpayKeyId();
  if (!razorpay || !publicKeyId) {
    return NextResponse.json(
      { error: "Razorpay keys are not configured on this server." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const parsed = razorpayCreateOrderBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order request." },
        { status: 400 }
      );
    }

    const userSnap = await db.collection("users").doc(decoded.uid).get();
    if (!userSnap.exists) {
      return NextResponse.json({ error: "User profile not found." }, { status: 404 });
    }
    const user = userSnap.data() as AppUser;

    let exactBaseAmount = 0;
    let exactLateFee = 0;
    let exactTotalAmount = 0;
    let itemTitle = "";
    let purposeType: "course_fee" | "store_order" | "service_invoice" | "booking_fee" = "course_fee";
    let receiptRef = "";

    if (parsed.data.purpose === "booking_fee") {
      const settings = await getOnboardingSettings();
      const roleKey = (user.requestedRole || user.role) as keyof typeof settings.bookingFees;
      const fee =
        typeof user.bookingFeeRequired === "number"
          ? user.bookingFeeRequired
          : settings.bookingFees[roleKey] ?? 0;

      if (fee <= 0) {
        return NextResponse.json(
          { error: "No booking fee is required for your account." },
          { status: 400 }
        );
      }
      if (user.bookingFeeStatus === "approved") {
        return NextResponse.json(
          { error: "Your booking fee has already been verified." },
          { status: 400 }
        );
      }

      exactBaseAmount = fee;
      exactTotalAmount = fee;
      itemTitle = `Seat / Registration Booking Fee (${user.role.replace("_", " ").toUpperCase()})`;
      purposeType = "booking_fee";
      receiptRef = `bk_${decoded.uid.slice(0, 8)}_${Date.now().toString().slice(-6)}`;
    } else {
      if (!parsed.data.billingPlanId || !parsed.data.installmentId) {
        return NextResponse.json(
          { error: "billingPlanId and installmentId are required for installment checkout." },
          { status: 400 }
        );
      }

      const planSnap = await db.collection("billing_plans").doc(parsed.data.billingPlanId).get();
      if (!planSnap.exists) {
        return NextResponse.json({ error: "Billing plan not found." }, { status: 404 });
      }
      const plan = planSnap.data() as BillingPlan;
      if (!plan.active) {
        return NextResponse.json({ error: "Billing plan is inactive." }, { status: 400 });
      }
      if (plan.uid !== decoded.uid && decoded.role !== "admin") {
        return NextResponse.json(
          { error: "Forbidden: This billing plan belongs to another account." },
          { status: 403 }
        );
      }

      const inst = plan.installments.find((i) => i.id === parsed.data.installmentId);
      if (!inst) {
        return NextResponse.json({ error: "Installment not found." }, { status: 404 });
      }
      if (inst.status === "paid") {
        return NextResponse.json(
          { error: "This installment has already been paid." },
          { status: 400 }
        );
      }

      const calc = calculateInstallmentLateFee(inst, plan.lateFeePolicy);
      exactBaseAmount = inst.amount;
      exactLateFee = calc.computedLateFee;
      exactTotalAmount = calc.totalPayable;
      itemTitle = `${plan.itemTitle} — ${inst.label}`;
      purposeType = plan.purposeType;
      receiptRef = `ins_${inst.id.slice(0, 10)}_${Date.now().toString().slice(-6)}`;
    }

    if (exactTotalAmount <= 0) {
      return NextResponse.json({ error: "Payable amount must be greater than ₹0." }, { status: 400 });
    }

    const amountPaise = Math.round(exactTotalAmount * 100);

    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: receiptRef.slice(0, 40),
      notes: {
        userId: decoded.uid,
        purpose: parsed.data.purpose,
        purposeType,
        billingPlanId: parsed.data.billingPlanId || "",
        installmentId: parsed.data.installmentId || "",
        baseAmount: String(exactBaseAmount),
        lateFeeAmount: String(exactLateFee),
        expectedAmount: String(exactTotalAmount),
        itemTitle: itemTitle.slice(0, 180),
        payerName: user.displayName.slice(0, 100),
        payerEmail: user.email.slice(0, 120),
        payerPhone: (user.phone || "").slice(0, 20),
      },
    });

    // Save authoritative pending order snapshot in Firestore so /verify & /webhook never trust client metadata
    await db.collection("razorpay_orders").doc(order.id).set({
      orderId: order.id,
      userId: decoded.uid,
      purpose: parsed.data.purpose,
      purposeType,
      billingPlanId: parsed.data.billingPlanId || null,
      installmentId: parsed.data.installmentId || null,
      itemTitle,
      baseAmount: exactBaseAmount,
      lateFeeAmount: exactLateFee,
      totalAmount: exactTotalAmount,
      amountPaise,
      currency: "INR",
      payerName: user.displayName,
      payerEmail: user.email,
      payerPhone: user.phone || "",
      status: "created",
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      ok: true,
      keyId: publicKeyId,
      orderId: order.id,
      amountPaise,
      amount: exactTotalAmount,
      baseAmount: exactBaseAmount,
      lateFeeAmount: exactLateFee,
      currency: "INR",
      merchantName: paymentConfig.merchantName,
      itemTitle,
      prefill: {
        name: user.displayName,
        email: user.email,
        contact: user.phone || "",
      },
    });
  } catch (err) {
    console.error("[Razorpay Create Order V2 Error]", err);
    return NextResponse.json(
      { error: "Could not initialize Razorpay order. Please try again or use Direct UPI." },
      { status: 500 }
    );
  }
}
