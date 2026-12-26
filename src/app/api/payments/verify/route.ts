import { NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import React from "react";
import { verifyPaymentSchema } from "@/lib/validators";
import { verifyRazorpayPaymentSignature } from "@/lib/razorpay";
import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { generateReceiptNumber, sanitizeText } from "@/lib/utils";
import { ReceiptPdfDocument } from "@/lib/pdf-templates";
import { sendReceiptEmail } from "@/lib/email";
import { getReferralCodeFromCookie, recordReferralConversion } from "@/lib/referrals-server";
import type { PaymentRecord } from "@/types";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = verifyPaymentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid verification payload" },
        { status: 400 }
      );
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, meta } = parsed.data;

    // Critical server-side HMAC-SHA256 verification
    const valid = verifyRazorpayPaymentSignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!valid) {
      return NextResponse.json(
        { error: "Invalid payment signature. Verification rejected." },
        { status: 400 }
      );
    }

    const { db, configured } = getFirebaseAdmin();
    let seq = Math.floor(100 + Math.random() * 899);

    if (configured && db) {
      const counterRef = db.collection("counters").doc("receipts");
      seq = await db.runTransaction(async (tx) => {
        const snap = await tx.get(counterRef);
        const next = (snap.exists ? (snap.data()?.value as number) || 0 : 0) + 1;
        tx.set(counterRef, { value: next }, { merge: true });
        return next;
      });
    }

    const receiptNumber = generateReceiptNumber(seq);
    const payment: PaymentRecord = {
      id: razorpay_payment_id,
      receiptNumber,
      uid: meta.uid || "guest",
      payerName: sanitizeText(meta.payerName),
      payerEmail: sanitizeText(meta.payerEmail),
      payerPhone: meta.payerPhone ? sanitizeText(meta.payerPhone) : undefined,
      purposeType: meta.purposeType,
      itemTitle: sanitizeText(meta.itemTitle),
      referenceId: meta.referenceId,
      amount: meta.amount,
      totalFee: meta.totalFee,
      balanceRemaining: Math.max(0, meta.totalFee - meta.amount),
      method: "razorpay",
      razorpayOrderId: razorpay_order_id,
      razorpayPaymentId: razorpay_payment_id,
      status: "paid",
      createdAt: new Date().toISOString(),
    };

    if (configured && db) {
      await db.collection("payments").doc(receiptNumber).set(payment);

      // Strict referral payout tracking (moves to eligible ONLY on 100% full payment)
      const refCode = getReferralCodeFromCookie(request);
      if (refCode) {
        await recordReferralConversion({
          referralCode: refCode,
          referredUid: meta.uid,
          referredName: payment.payerName,
          referredEmail: payment.payerEmail,
          referredPhone: payment.payerPhone,
          purposeType:
            payment.purposeType === "booking_fee" ? "course_fee" : payment.purposeType,
          itemId: meta.referenceId,
          itemTitle: payment.itemTitle,
          orderTotal: payment.totalFee,
          paidNow: payment.amount,
          receiptNumber,
        }).catch((e) => console.error("[Referral Conversion Error]", e));
      }

      // Mark matching Admin-assigned billing plan installment as paid
      if (meta.billingPlanId && meta.installmentId) {
        const planRef = db.collection("billing_plans").doc(meta.billingPlanId);
        await db.runTransaction(async (tx) => {
          const snap = await tx.get(planRef);
          if (!snap.exists) return;
          const data = snap.data() as {
            installments?: Array<{
              id: string;
              status: string;
              paidAt?: string;
              receiptNumber?: string;
            }>;
          };
          const installments = (data.installments || []).map((inst) =>
            inst.id === meta.installmentId
              ? {
                  ...inst,
                  status: "paid",
                  paidAt: new Date().toISOString(),
                  receiptNumber,
                }
              : inst
          );
          tx.update(planRef, {
            installments,
            updatedAt: new Date().toISOString(),
          });
        });
      }
    }

    let pdfBuffer: Buffer | undefined;
    try {
      pdfBuffer = await renderToBuffer(
        React.createElement(ReceiptPdfDocument, { payment }) as unknown as React.ReactElement<DocumentProps>
      );
    } catch (pdfErr) {
      console.error("[Receipt PDF Error]", pdfErr);
    }

    await sendReceiptEmail({ payment, pdfBuffer }).catch((e) =>
      console.error("[Receipt Email Error]", e)
    );

    return NextResponse.json({
      ok: true,
      receiptNumber,
      receiptUrl: `/api/receipts/${receiptNumber}`,
    });
  } catch (err) {
    console.error("[Payment Verify Error]", err);
    return NextResponse.json({ error: "Server verification error." }, { status: 500 });
  }
}
