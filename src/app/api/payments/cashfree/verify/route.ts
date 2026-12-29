import { NextResponse } from "next/server";
import { z } from "zod";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { getCashfreeOrder, getCashfreeOrderPayments, isCashfreeConfigured } from "@/lib/cashfree";
import { finalizeVerifiedPayment } from "@/lib/finalize-payment";
import { getReferralCodeFromCookie } from "@/lib/referrals-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const verifyCashfreeSchema = z.object({
  orderId: z.string().trim().min(5).max(100),
});

interface CashfreeOrderSnapshot {
  orderId: string;
  userId: string;
  purpose: "installment" | "booking_fee";
  purposeType: "course_fee" | "store_order" | "service_invoice" | "booking_fee";
  billingPlanId?: string | null;
  installmentId?: string | null;
  referenceId?: string | null;
  itemTitle: string;
  baseAmount: number;
  lateFeeAmount: number;
  expectedAmount: number;
  totalFee?: number;
  payerName: string;
  payerEmail: string;
  payerPhone?: string;
  status: string;
  receiptNumber?: string;
}

/**
 * POST /api/payments/cashfree/verify
 * Verifies Cashfree order status & amount server-side against Cashfree PG API,
 * fetches `cf_payment_id` / `bank_reference`, and finalizes idempotently via
 * `finalizeVerifiedPayment`.
 */
export async function POST(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Authentication required to verify payment." },
      { status: 401 }
    );
  }

  if (!isCashfreeConfigured()) {
    return NextResponse.json(
      { error: "Cashfree PG credentials are not configured on this server." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const parsed = verifyCashfreeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid orderId." },
        { status: 400 }
      );
    }

    const { orderId } = parsed.data;
    const snap = await db.collection("cashfree_orders").doc(orderId).get();
    if (!snap.exists) {
      return NextResponse.json(
        { error: "Matching Cashfree order snapshot not found." },
        { status: 404 }
      );
    }

    const snapshot = snap.data() as CashfreeOrderSnapshot;
    if (snapshot.userId !== decoded.uid && decoded.role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: Order belongs to another user." },
        { status: 403 }
      );
    }

    // Fast idempotent return if already finalized
    if (snapshot.status === "PAID" && snapshot.receiptNumber) {
      return NextResponse.json({
        ok: true,
        status: "PAID",
        alreadyProcessed: true,
        receiptNumber: snapshot.receiptNumber,
        receiptUrl: `/api/receipts/${snapshot.receiptNumber}`,
      });
    }

    const order = await getCashfreeOrder(orderId);

    if (order.order_status !== "PAID") {
      return NextResponse.json({
        ok: true,
        status:
          order.order_status === "EXPIRED" || order.order_status === "TERMINATED"
            ? order.order_status
            : "PENDING",
        orderStatus: order.order_status,
      });
    }

    if (Math.abs(Number(order.order_amount) - Number(snapshot.expectedAmount)) > 0.01) {
      console.error("[Cashfree Amount Mismatch]", {
        orderId,
        cashfreeAmount: order.order_amount,
        expectedAmount: snapshot.expectedAmount,
      });
      return NextResponse.json(
        { error: "Payment amount mismatch detected. Contact support with your Order ID." },
        { status: 400 }
      );
    }

    let cfPaymentId = "";
    let bankReference = "";
    let paymentGroup = "";

    try {
      const payments = await getCashfreeOrderPayments(orderId);
      const successPayment = payments.find((p) => p.payment_status === "SUCCESS") || payments[0];
      if (successPayment) {
        cfPaymentId = successPayment.cf_payment_id ? String(successPayment.cf_payment_id) : "";
        bankReference = successPayment.bank_reference ? String(successPayment.bank_reference) : "";
        paymentGroup = successPayment.payment_group ? String(successPayment.payment_group) : "";
      }
    } catch (payErr) {
      console.warn("[Cashfree Payments Lookup Warning]", payErr);
    }

    const transactionRef = bankReference || cfPaymentId || orderId;

    const result = await finalizeVerifiedPayment({
      userId: snapshot.userId,
      billingPlanId: snapshot.billingPlanId || undefined,
      installmentId: snapshot.installmentId || undefined,
      purpose: snapshot.purpose,
      purposeType: snapshot.purposeType,
      amount: snapshot.expectedAmount,
      baseAmount: snapshot.baseAmount,
      lateFeeAmount: snapshot.lateFeeAmount,
      totalFee: snapshot.totalFee,
      paymentMethod: "cashfree",
      transactionRef,
      itemTitle: snapshot.itemTitle,
      referenceId: snapshot.referenceId || undefined,
      payerName: snapshot.payerName,
      payerEmail: snapshot.payerEmail,
      payerPhone: snapshot.payerPhone,
      referralCode: getReferralCodeFromCookie(request),
      gatewayMeta: {
        cashfreeOrderId: orderId,
        cashfreePaymentId: cfPaymentId || undefined,
        bankReference: bankReference || undefined,
        paymentGroup: paymentGroup || undefined,
        rawEvent: "cashfree.verify",
      },
    });

    await db.collection("cashfree_orders").doc(orderId).set(
      {
        status: "PAID",
        cfPaymentId: cfPaymentId || null,
        bankReference: bankReference || null,
        paymentGroup: paymentGroup || null,
        receiptNumber: result.receiptNumber,
        paidAt: new Date().toISOString(),
      },
      { merge: true }
    );

    return NextResponse.json({
      ok: true,
      status: "PAID",
      alreadyProcessed: result.alreadyProcessed,
      receiptNumber: result.receiptNumber,
      receiptUrl: result.receiptUrl,
      documentsCreated: result.documentsCreated,
      transactionRef,
    });
  } catch (err) {
    console.error("[Cashfree Verify Error]", err);
    return NextResponse.json(
      { error: "Server verification error. Contact support with your Order ID." },
      { status: 500 }
    );
  }
}
