import React from "react";
import { NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { ReceiptPdfDocument } from "@/lib/pdf-templates";
import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { DEMO_PAYMENTS } from "@/data/demo-portal";
import type { PaymentRecord } from "@/types";

export const runtime = "nodejs";

export async function GET(
  _request: Request,
  context: { params: Promise<{ receiptId: string }> }
) {
  try {
    const { receiptId } = await context.params;
    const cleanId = receiptId.replace(/[^A-Za-z0-9-_]/g, "");

    let payment: PaymentRecord | undefined;

    const { db, configured } = getFirebaseAdmin();
    if (configured && db) {
      const snap = await db.collection("payments").doc(cleanId).get();
      if (snap.exists) {
        payment = snap.data() as PaymentRecord;
      }
    }

    if (!payment) {
      payment = DEMO_PAYMENTS.find((p) => p.receiptNumber === cleanId) || DEMO_PAYMENTS[0];
    }

    const buffer = await renderToBuffer(
      React.createElement(ReceiptPdfDocument, { payment }) as unknown as React.ReactElement<DocumentProps>
    );

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${payment.receiptNumber}.pdf"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    console.error("[Receipt Download Error]", err);
    return NextResponse.json({ error: "Could not render receipt PDF" }, { status: 500 });
  }
}
