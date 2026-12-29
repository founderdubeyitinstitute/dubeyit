import { NextResponse } from "next/server";
import {
  getCashfreeOrder,
  getCashfreeOrderPayments,
  verifyCashfreeWebhookSignature,
} from "@/lib/cashfree";
import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { finalizeVerifiedPayment } from "@/lib/finalize-payment";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface CashfreeWebhookPayload {
  type?: string;
  event_time?: string;
  data?: {
    order?: {
      order_id?: string;
      order_amount?: number;
      order_currency?: string;
    };
    payment?: {
      cf_payment_id?: string | number;
      payment_status?: string;
      payment_amount?: number;
      bank_reference?: string | null;
      payment_group?: string | null;
    };
    customer_details?: {
      customer_id?: string;
      customer_name?: string;
      customer_email?: string;
      customer_phone?: string;
    };
  };
}

interface CashfreeOrderSnapshot {
  userId?: string;
  billingPlanId?: string | null;
  installmentId?: string | null;
  referenceId?: string | null;
  purpose?: "installment" | "booking_fee";
  purposeType?: "course_fee" | "store_order" | "service_invoice" | "booking_fee";
  itemTitle?: string;
  expectedAmount?: number;
  baseAmount?: number;
  lateFeeAmount?: number;
  totalFee?: number;
  payerName?: string;
  payerEmail?: string;
  payerPhone?: string;
  status?: string;
  receiptNumber?: string;
}

/**
 * POST /api/payments/cashfree/webhook
 * Verifies Cashfree webhook HMAC-SHA256 signature (`x-webhook-timestamp` + rawBody),
 * double-verifies order status via `getCashfreeOrder`, and calls
 * `finalizeVerifiedPayment` idempotently.
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const timestamp = request.headers.get("x-webhook-timestamp") || "";
    const signature = request.headers.get("x-webhook-signature") || "";

    if (!verifyCashfreeWebhookSignature(rawBody, timestamp, signature)) {
      return NextResponse.json({ error: "Invalid webhook signature" }, { status: 401 });
    }

    const body = JSON.parse(rawBody) as CashfreeWebhookPayload;
    const orderId = body.data?.order?.order_id?.trim() || "";
    const payment = body.data?.payment;
    const { db, configured } = getFirebaseAdmin();

    if (configured && db) {
      await db.collection("webhook_events").add({
        provider: "cashfree",
        event: body.type || "UNKNOWN",
        orderId: orderId || null,
        paymentId: payment?.cf_payment_id ? String(payment.cf_payment_id) : null,
        status: payment?.payment_status || null,
        receivedAt: new Date().toISOString(),
      });
    }

    const isSuccessEvent =
      body.type === "PAYMENT_SUCCESS_WEBHOOK" || payment?.payment_status === "SUCCESS";

    if (isSuccessEvent && orderId && configured && db) {
      const orderSnap = await db.collection("cashfree_orders").doc(orderId).get();
      if (!orderSnap.exists) {
        return NextResponse.json({ received: true });
      }

      const snapshot = orderSnap.data() as CashfreeOrderSnapshot;
      if (snapshot.status === "PAID" && snapshot.receiptNumber) {
        return NextResponse.json({
          received: true,
          alreadyProcessed: true,
          receiptNumber: snapshot.receiptNumber,
        });
      }

      // Authoritative double-verification directly from Cashfree PG API
      const cfOrder = await getCashfreeOrder(orderId);
      if (cfOrder.order_status !== "PAID") {
        return NextResponse.json({ received: true, status: cfOrder.order_status });
      }

      const expectedAmount = Number(snapshot.expectedAmount ?? cfOrder.order_amount);
      if (Math.abs(Number(cfOrder.order_amount) - expectedAmount) > 0.01) {
        console.error("[Cashfree Webhook Amount Mismatch]", {
          orderId,
          cashfreeAmount: cfOrder.order_amount,
          expectedAmount,
        });
        return NextResponse.json({ received: true, warning: "amount_mismatch" });
      }

      let cfPaymentId = payment?.cf_payment_id ? String(payment.cf_payment_id) : "";
      let bankReference = payment?.bank_reference ? String(payment.bank_reference) : "";
      let paymentGroup = payment?.payment_group ? String(payment.payment_group) : "";

      if (!cfPaymentId || !bankReference) {
        try {
          const payments = await getCashfreeOrderPayments(orderId);
          const successPayment = payments.find((p) => p.payment_status === "SUCCESS") || payments[0];
          if (successPayment) {
            if (!cfPaymentId && successPayment.cf_payment_id) {
              cfPaymentId = String(successPayment.cf_payment_id);
            }
            if (!bankReference && successPayment.bank_reference) {
              bankReference = String(successPayment.bank_reference);
            }
            if (!paymentGroup && successPayment.payment_group) {
              paymentGroup = String(successPayment.payment_group);
            }
          }
        } catch (payErr) {
          console.warn("[Cashfree Webhook Payments Lookup Warning]", payErr);
        }
      }

      const result = await finalizeVerifiedPayment({
        userId: snapshot.userId || body.data?.customer_details?.customer_id || "guest",
        billingPlanId: snapshot.billingPlanId || undefined,
        installmentId: snapshot.installmentId || undefined,
        purpose: snapshot.purpose === "booking_fee" ? "booking_fee" : "installment",
        purposeType: snapshot.purposeType || "course_fee",
        amount: expectedAmount,
        baseAmount: snapshot.baseAmount ?? expectedAmount,
        lateFeeAmount: snapshot.lateFeeAmount ?? 0,
        totalFee: snapshot.totalFee,
        paymentMethod: "cashfree",
        transactionRef: bankReference || cfPaymentId || orderId,
        itemTitle: snapshot.itemTitle || "Cashfree Online Payment",
        referenceId: snapshot.referenceId || undefined,
        payerName: snapshot.payerName || body.data?.customer_details?.customer_name,
        payerEmail: snapshot.payerEmail || body.data?.customer_details?.customer_email,
        payerPhone: snapshot.payerPhone || body.data?.customer_details?.customer_phone,
        gatewayMeta: {
          cashfreeOrderId: orderId,
          cashfreePaymentId: cfPaymentId || undefined,
          bankReference: bankReference || undefined,
          paymentGroup: paymentGroup || undefined,
          rawEvent: body.type || "PAYMENT_SUCCESS_WEBHOOK",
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
        received: true,
        alreadyProcessed: result.alreadyProcessed,
        receiptNumber: result.receiptNumber,
      });
    }

    return NextResponse.json({ received: true });
  } catch (err) {
    console.error("[Cashfree Webhook Error]", err);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
