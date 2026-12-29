import { NextResponse } from "next/server";
import { verifyRazorpayWebhookSignature } from "@/lib/razorpay";
import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { finalizeVerifiedPayment } from "@/lib/finalize-payment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface RazorpayWebhookPayload {
  event: string;
  payload?: {
    payment?: {
      entity?: {
        id: string;
        order_id: string;
        amount: number; // paise
        status: string;
        email?: string;
        contact?: string;
        notes?: Record<string, string>;
      };
    };
  };
}

/**
 * POST /api/payments/razorpay/webhook
 * Verifies `X-Razorpay-Signature` via timing-safe HMAC-SHA256 using
 * `RAZORPAY_WEBHOOK_SECRET` and handles `payment.captured` idempotently.
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get("x-razorpay-signature") || "";

    if (!verifyRazorpayWebhookSignature(rawBody, signature)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 400 });
    }

    const body = JSON.parse(rawBody) as RazorpayWebhookPayload;
    const entity = body.payload?.payment?.entity;
    const { db, configured } = getFirebaseAdmin();

    if (configured && db) {
      await db.collection("webhook_events").add({
        provider: "razorpay",
        event: body.event,
        paymentId: entity?.id || null,
        orderId: entity?.order_id || null,
        status: entity?.status || null,
        receivedAt: new Date().toISOString(),
      });
    }

    if (body.event === "payment.captured" && entity?.id && entity.order_id && configured && db) {
      const orderSnap = await db.collection("razorpay_orders").doc(entity.order_id).get();
      const notes = entity.notes || {};

      let userId = notes.userId || "guest";
      let billingPlanId: string | undefined = notes.billingPlanId || undefined;
      let installmentId: string | undefined = notes.installmentId || undefined;
      let purpose: "installment" | "booking_fee" =
        notes.purpose === "booking_fee" ? "booking_fee" : "installment";
      let purposeType: "course_fee" | "store_order" | "service_invoice" | "booking_fee" =
        notes.purposeType === "store_order" ||
        notes.purposeType === "service_invoice" ||
        notes.purposeType === "booking_fee"
          ? notes.purposeType
          : "course_fee";
      let itemTitle = notes.itemTitle || "Razorpay Captured Payment";
      let amount = Math.round(Number(entity.amount || 0) / 100);
      let baseAmount = Number(notes.baseAmount || amount);
      let lateFeeAmount = Number(notes.lateFeeAmount || 0);
      let payerName = notes.payerName || undefined;
      let payerEmail = notes.payerEmail || entity.email || undefined;
      let payerPhone = notes.payerPhone || entity.contact || undefined;

      if (orderSnap.exists) {
        const snap = orderSnap.data() as {
          userId?: string;
          billingPlanId?: string | null;
          installmentId?: string | null;
          purpose?: "installment" | "booking_fee";
          purposeType?: "course_fee" | "store_order" | "service_invoice" | "booking_fee";
          itemTitle?: string;
          totalAmount?: number;
          baseAmount?: number;
          lateFeeAmount?: number;
          payerName?: string;
          payerEmail?: string;
          payerPhone?: string;
        };
        userId = snap.userId || userId;
        billingPlanId = snap.billingPlanId || billingPlanId;
        installmentId = snap.installmentId || installmentId;
        purpose = snap.purpose || purpose;
        purposeType = snap.purposeType || purposeType;
        itemTitle = snap.itemTitle || itemTitle;
        amount = snap.totalAmount ?? amount;
        baseAmount = snap.baseAmount ?? baseAmount;
        lateFeeAmount = snap.lateFeeAmount ?? lateFeeAmount;
        payerName = snap.payerName || payerName;
        payerEmail = snap.payerEmail || payerEmail;
        payerPhone = snap.payerPhone || payerPhone;
      }

      const result = await finalizeVerifiedPayment({
        userId,
        billingPlanId,
        installmentId,
        purpose,
        purposeType,
        amount,
        baseAmount,
        lateFeeAmount,
        paymentMethod: "razorpay",
        transactionRef: entity.id,
        itemTitle,
        payerName,
        payerEmail,
        payerPhone,
        gatewayMeta: {
          razorpayOrderId: entity.order_id,
          razorpayPaymentId: entity.id,
          rawEvent: body.event,
        },
      });

      await db.collection("razorpay_orders").doc(entity.order_id).set(
        {
          status: "paid",
          razorpayPaymentId: entity.id,
          receiptNumber: result.receiptNumber,
          paidAt: new Date().toISOString(),
        },
        { merge: true }
      );

      return NextResponse.json({
        received: true,
        alreadyProcessed: result.alreadyProcessed,
        receiptNumber: result.receiptNumber,
      });
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[Razorpay Webhook V2 Error]", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
