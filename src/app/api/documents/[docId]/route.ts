import React from "react";
import { NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import {
  AdmissionOnboardingPdfDocument,
  ReceiptPdfDocument,
  SyllabusPdfDocument,
  WelcomeScopeSummaryPdfDocument,
} from "@/lib/pdf-templates";
import { getCoursesCMS } from "@/lib/site-content-server";
import type { AppUser, BillingPlan, PaymentRecord, UserVaultDocument } from "@/types";

export const runtime = "nodejs";

export async function GET(
  request: Request,
  context: { params: Promise<{ docId: string }> }
) {
  const { db, storage, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { docId } = await context.params;
    const cleanId = docId.replace(/[^A-Za-z0-9-_]/g, "");
    const snap = await db.collection("documents").doc(cleanId).get();
    if (!snap.exists) {
      return NextResponse.json({ error: "Document not found." }, { status: 404 });
    }

    const docMeta = snap.data() as UserVaultDocument;
    if (docMeta.uid !== decoded.uid && decoded.role !== "admin") {
      return NextResponse.json({ error: "Forbidden: You can only download your own documents." }, { status: 403 });
    }

    // Attempt cached Storage copy first
    if (docMeta.storagePath && storage) {
      try {
        const [buf] = await storage.bucket().file(docMeta.storagePath).download();
        return new NextResponse(new Uint8Array(buf), {
          status: 200,
          headers: {
            "Content-Type": "application/pdf",
            "Content-Disposition": `attachment; filename="${docMeta.fileName}"`,
            "Cache-Control": "private, no-store",
          },
        });
      } catch {
        // Fallback to live regeneration below
      }
    }

    let pdfBuffer: Buffer | null = null;
    if (docMeta.category === "receipt" || docMeta.category === "invoice") {
      const refId = docMeta.referenceId || "";
      const pSnap = refId ? await db.collection("payments").doc(refId).get() : null;
      if (pSnap?.exists) {
        const payment = pSnap.data() as PaymentRecord;
        const planSnap = payment.billingPlanId
          ? await db.collection("billing_plans").doc(payment.billingPlanId).get()
          : null;
        pdfBuffer = await renderToBuffer(
          React.createElement(ReceiptPdfDocument, {
            payment,
            billingPlan: planSnap?.exists ? (planSnap.data() as BillingPlan) : null,
          }) as unknown as React.ReactElement<DocumentProps>
        );
      }
    } else if (docMeta.category === "admission_form" || docMeta.category === "onboarding_form") {
      const uSnap = await db.collection("users").doc(docMeta.uid).get();
      const plansSnap = await db.collection("billing_plans").where("uid", "==", docMeta.uid).limit(1).get();
      if (uSnap.exists) {
        pdfBuffer = await renderToBuffer(
          React.createElement(AdmissionOnboardingPdfDocument, {
            user: uSnap.data() as AppUser,
            billingPlan: !plansSnap.empty ? (plansSnap.docs[0].data() as BillingPlan) : null,
          }) as unknown as React.ReactElement<DocumentProps>
        );
      }
    } else if (
      docMeta.category === "welcome_pack" ||
      docMeta.category === "scope_summary" ||
      docMeta.category === "agreement"
    ) {
      const uSnap = await db.collection("users").doc(docMeta.uid).get();
      const plansSnap = await db.collection("billing_plans").where("uid", "==", docMeta.uid).limit(1).get();
      if (uSnap.exists) {
        pdfBuffer = await renderToBuffer(
          React.createElement(WelcomeScopeSummaryPdfDocument, {
            user: uSnap.data() as AppUser,
            billingPlan: !plansSnap.empty ? (plansSnap.docs[0].data() as BillingPlan) : null,
          }) as unknown as React.ReactElement<DocumentProps>
        );
      }
    } else if (docMeta.category === "syllabus" && docMeta.referenceId) {
      const { courses } = await getCoursesCMS();
      const course = courses.find((c) => c.slug === docMeta.referenceId || c.id === docMeta.referenceId);
      if (course) {
        pdfBuffer = await renderToBuffer(
          React.createElement(SyllabusPdfDocument, { course }) as unknown as React.ReactElement<DocumentProps>
        );
      }
    }

    if (!pdfBuffer) {
      return NextResponse.json({ error: "Document source unavailable." }, { status: 404 });
    }

    return new NextResponse(new Uint8Array(pdfBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${docMeta.fileName}"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("[Vault Document GET Error]", err);
    return NextResponse.json({ error: "Failed to generate document PDF." }, { status: 500 });
  }
}
