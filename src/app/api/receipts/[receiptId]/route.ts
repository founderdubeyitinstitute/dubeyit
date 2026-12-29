import { NextResponse } from "next/server";
import { generateReceiptPdfBuffer } from "@/lib/pdf-generator";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { getPaymentConfig } from "@/lib/payment-config";
import type { BillingPlan, PaymentRecord } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  context: { params: Promise<{ receiptId: string }> }
) {
  try {
    const { receiptId } = await context.params;
    const cleanId = receiptId.replace(/[^A-Za-z0-9-_]/g, "");

    const { db, configured } = getFirebaseAdmin();
    if (!configured || !db) {
      return NextResponse.json({ error: "Receipt storage not configured." }, { status: 503 });
    }

    const decoded = await verifyServerSession(request);
    if (!decoded) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const snap = await db.collection("payments").doc(cleanId).get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Receipt not found." }, { status: 404 });
    }

    const payment = snap.data() as PaymentRecord;
    if (payment.uid !== decoded.uid && decoded.role !== "admin") {
      return NextResponse.json(
        { error: "Forbidden: You can only download your own receipts." },
        { status: 403 }
      );
    }

    const [planSnap, paymentConfig] = await Promise.all([
      payment.billingPlanId
        ? db.collection("billing_plans").doc(payment.billingPlanId).get()
        : Promise.resolve(null),
      getPaymentConfig(),
    ]);

    const buffer = await generateReceiptPdfBuffer(
      payment,
      planSnap?.exists ? (planSnap.data() as BillingPlan) : null,
      paymentConfig
    );

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${payment.receiptNumber}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("[Receipt Download Error]", err instanceof Error ? err.stack || err.message : err);
    return NextResponse.json(
      { error: "Could not render receipt PDF", details: err instanceof Error ? err.message : String(err) },
      { status: 500 }
    );
  }
}
