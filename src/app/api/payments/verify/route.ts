import { NextResponse } from "next/server";
import { verifyPaymentSchema } from "@/lib/validators";
import { verifyRazorpayPaymentSignature } from "@/lib/razorpay";
import { finalizeVerifiedPayment } from "@/lib/finalize-payment";
import { getReferralCodeFromCookie } from "@/lib/referrals-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

    const result = await finalizeVerifiedPayment({
      userId: meta.uid || "guest",
      billingPlanId: meta.billingPlanId,
      installmentId: meta.installmentId,
      purpose: "installment",
      purposeType: meta.purposeType,
      amount: meta.amount,
      totalFee: meta.totalFee,
      itemTitle: meta.itemTitle,
      referenceId: meta.referenceId,
      payerName: meta.payerName,
      payerEmail: meta.payerEmail,
      payerPhone: meta.payerPhone,
      paymentMethod: "razorpay",
      transactionRef: razorpay_payment_id,
      referralCode: getReferralCodeFromCookie(request),
      gatewayMeta: {
        razorpayOrderId: razorpay_order_id,
        razorpayPaymentId: razorpay_payment_id,
        rawEvent: "legacy.verify",
      },
    });

    return NextResponse.json({
      ok: true,
      alreadyProcessed: result.alreadyProcessed,
      receiptNumber: result.receiptNumber,
      receiptUrl: result.receiptUrl,
    });
  } catch (err) {
    console.error("[Payment Verify Error]", err);
    return NextResponse.json({ error: "Server verification error." }, { status: 500 });
  }
}
