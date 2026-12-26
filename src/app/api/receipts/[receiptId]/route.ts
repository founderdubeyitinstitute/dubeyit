import React from "react";
import { NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { ReceiptPdfDocument } from "@/lib/pdf-templates";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import type { BillingPlan, PaymentRecord } from "@/types";

export const runtime = "nodejs";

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
      return NextResponse.json({ error: "Forbidden: You can only download your own receipts." }, { status: 403 });
    }

    const planSnap = payment.billingPlanId
      ? await db.collection("billing_plans").doc(payment.billingPlanId).get()
      : null;

    const buffer = await renderToBuffer(
      React.createElement(ReceiptPdfDocument, {
        payment,
        billingPlan: planSnap?.exists ? (planSnap.data() as BillingPlan) : null,
      }) as unknown as React.ReactElement<DocumentProps>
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
    console.error("[Receipt Download Error]", err);
    return NextResponse.json({ error: "Could not render receipt PDF" }, { status: 500 });
  }
}
