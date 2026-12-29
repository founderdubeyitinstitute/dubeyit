import { NextResponse } from "next/server";
import { z } from "zod";
import { verifyRazorpayPaymentSignature, getRazorpayInstance } from "@/lib/razorpay";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { finalizeVerifiedPayment } from "@/lib/finalize-payment";
import { getReferralCodeFromCookie } from "@/lib/referrals-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const verifySchema = z.object({
  razorpay_order_id: z.string().min(5),
  razorpay_payment_id: z.string().min(5),
  razorpay_signature: z.string().min(10),
});

interface StoredOrderSnapshot {
  orderId: string;
  userId: string;
  purpose: "installment" | "booking_fee";
  purposeType: "course_fee" | "store_order" | "service_invoice" | "booking_fee";
  billingPlanId?: string | null;
  installmentId?: string | null;
  itemTitle: string;
  baseAmount: number;
  lateFeeAmount: number;
  totalAmount: number;
  payerName: string;
  payerEmail: string;
  payerPhone?: string;
}

/**
 * POST /api/payments/razorpay/verify
 * Verifies Razorpay Checkout signature via timing-safe HMAC-SHA256 using
 * `RAZORPAY_KEY_SECRET`, loads authoritative order snapshot from Firestore/Razorpay,
 * and finalizes payment idempotently via `finalizeVerifiedPayment`.
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = verifySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid verification payload." },
        { status: 400 }
      );
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = parsed.data;

    // 1. Cryptographic HMAC-SHA256 verification
    const valid = verifyRazorpayPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!valid) {
      return NextResponse.json(
        { error: "Invalid Razorpay signature. Payment verification rejected." },
        { status: 400 }
      );
    }

    const { db, configured } = getFirebaseAdmin();
    if (!configured || !db) {
      return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
    }

    const decoded = await verifyServerSession(request);

    // 2. Load authoritative order snapshot from Firestore (never trust client-sent amount!)
    let snapshot: StoredOrderSnapshot | null = null;
    const snap = await db.collection("razorpay_orders").doc(razorpay_order_id).get();
    if (snap.exists) {
      snapshot = snap.data() as StoredOrderSnapshot;
    } else {
      // Fallback: fetch authoritative order notes from Razorpay API directly
      const razorpay = getRazorpayInstance();
      if (razorpay) {
        const order = await razorpay.orders.fetch(razorpay_order_id);
        const notes = (order.notes || {}) as Record<string, string>;
        snapshot = {
          orderId: razorpay_order_id,
          userId: notes.userId || decoded?.uid || "guest",
          purpose: notes.purpose === "booking_fee" ? "booking_fee" : "installment",
          purposeType:
            notes.purposeType === "store_order" ||
            notes.purposeType === "service_invoice" ||
            notes.purposeType === "booking_fee"
              ? notes.purposeType
              : "course_fee",
          billingPlanId: notes.billingPlanId || null,
          installmentId: notes.installmentId || null,
          itemTitle: notes.itemTitle || "Online Payment",
          baseAmount: Number(notes.baseAmount || Number(order.amount) / 100),
          lateFeeAmount: Number(notes.lateFeeAmount || 0),
          totalAmount: Number(order.amount) / 100,
          payerName: notes.payerName || "Customer",
          payerEmail: notes.payerEmail || "",
          payerPhone: notes.payerPhone || "",
        };
      }
    }

    if (!snapshot) {
      return NextResponse.json(
        { error: "Matching Razorpay order snapshot not found." },
        { status: 404 }
      );
    }

    if (decoded && snapshot.userId !== "guest" && decoded.uid !== snapshot.userId && decoded.role !== "admin") {
      return NextResponse.json({ error: "Forbidden: Order belongs to another user." }, { status: 403 });
    }

    const result = await finalizeVerifiedPayment({
      userId: snapshot.userId,
      billingPlanId: snapshot.billingPlanId || undefined,
      installmentId: snapshot.installmentId || undefined,
      purpose: snapshot.purpose,
      purposeType: snapshot.purposeType,
      amount: snapshot.totalAmount,
      baseAmount: snapshot.baseAmount,
      lateFeeAmount: snapshot.lateFeeAmount,
      paymentMethod: "razorpay",
      transactionRef: razorpay_payment_id,
      itemTitle: snapshot.itemTitle,
      payerName: snapshot.payerName,
      payerEmail: snapshot.payerEmail,
      payerPhone: snapshot.payerPhone,
      referralCode: getReferralCodeFromCookie(request),
      gatewayMeta: {
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        rawEvent: "checkout.verify",
      },
    });

    await db.collection("razorpay_orders").doc(razorpay_order_id).set(
      {
        status: "paid",
        razorpayPaymentId: razorpay_payment_id,
        receiptNumber: result.receiptNumber,
        paidAt: new Date().toISOString(),
      },
      { merge: true }
    );

    return NextResponse.json({
      ok: true,
      alreadyProcessed: result.alreadyProcessed,
      receiptNumber: result.receiptNumber,
      receiptUrl: result.receiptUrl,
      documentsCreated: result.documentsCreated,
    });
  } catch (err) {
    console.error("[Razorpay Verify V2 Error]", err);
    return NextResponse.json(
      { error: "Server verification error. Contact support with your Payment ID." },
      { status: 500 }
    );
  }
}
