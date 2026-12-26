import React from "react";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { getFirebaseAdmin } from "@/lib/firebase/admin";
import {
  AdmissionOnboardingPdfDocument,
  ReceiptPdfDocument,
  SyllabusPdfDocument,
  WelcomeScopeSummaryPdfDocument,
} from "@/lib/pdf-templates";
import { getCoursesCMS } from "@/lib/site-content-server";
import { sendUserLifecycleEmail } from "@/lib/email";
import { sendConfirmationPackWhatsApp } from "@/lib/whatsapp";
import { buildWhatsAppLink } from "@/lib/auth-server";
import { BUSINESS } from "@/config/business";
import { formatINR } from "@/lib/utils";
import type { AppUser, BillingPlan, PaymentRecord, UserVaultDocument } from "@/types";

export async function issueConfirmationPackAndVault(params: {
  user: AppUser;
  payment: PaymentRecord;
  billingPlan?: BillingPlan | null;
  isFirstConfirmation: boolean;
}): Promise<{ documents: UserVaultDocument[]; whatsappUrl: string }> {
  const { db, storage, configured } = getFirebaseAdmin();
  const { user, payment, billingPlan, isFirstConfirmation } = params;
  const now = new Date().toISOString();
  const attachments: { filename: string; content: Buffer }[] = [];
  const createdDocs: UserVaultDocument[] = [];

  async function persistDoc(paramsDoc: {
    id: string;
    title: string;
    category: UserVaultDocument["category"];
    fileName: string;
    buffer: Buffer;
    referenceId?: string;
  }) {
    let storagePath: string | undefined;
    if (configured && storage) {
      try {
        const bucket = storage.bucket();
        storagePath = `vault_docs/${user.uid}/${paramsDoc.fileName}`;
        const file = bucket.file(storagePath);
        await file.save(paramsDoc.buffer, {
          contentType: "application/pdf",
          metadata: { cacheControl: "private, max-age=3600" },
        });
      } catch (e) {
        console.warn("[Storage Vault Upload Warning]", e);
        storagePath = undefined;
      }
    }

    const docRecord: UserVaultDocument = {
      id: paramsDoc.id,
      uid: user.uid,
      title: paramsDoc.title,
      category: paramsDoc.category,
      fileName: paramsDoc.fileName,
      downloadUrl: `/api/documents/${paramsDoc.id}`,
      referenceId: paramsDoc.referenceId,
      storagePath,
      createdAt: now,
    };

    if (configured && db) {
      await db.collection("documents").doc(paramsDoc.id).set(docRecord);
    }

    createdDocs.push(docRecord);
    attachments.push({ filename: paramsDoc.fileName, content: paramsDoc.buffer });
  }

  // 1. Official Receipt / Non-GST Invoice PDF
  try {
    const receiptBuf = await renderToBuffer(
      React.createElement(ReceiptPdfDocument, {
        payment,
        billingPlan: billingPlan || null,
      }) as unknown as React.ReactElement<DocumentProps>
    );
    await persistDoc({
      id: `receipt_${payment.receiptNumber}`,
      title: `Payment Receipt — ${payment.receiptNumber} (${formatINR(payment.amount)})`,
      category: user.role === "client" || user.role === "hardware_buyer" ? "invoice" : "receipt",
      fileName: `${payment.receiptNumber}.pdf`,
      buffer: receiptBuf,
      referenceId: payment.receiptNumber,
    });
  } catch (err) {
    console.error("[Confirmation Pack Receipt Error]", err);
  }

  // 2. On first confirmation (or always for first pack), generate Admission/Onboarding Form + Welcome/Scope + Syllabus
  if (isFirstConfirmation) {
    try {
      const formBuf = await renderToBuffer(
        React.createElement(AdmissionOnboardingPdfDocument, {
          user,
          billingPlan: billingPlan || null,
        }) as unknown as React.ReactElement<DocumentProps>
      );
      await persistDoc({
        id: `form_${user.uid}`,
        title:
          user.role === "student"
            ? "Completed Admission Form (Verified)"
            : "Verified Onboarding Form",
        category: user.role === "student" ? "admission_form" : "onboarding_form",
        fileName: `${user.role === "student" ? "Admission-Form" : "Onboarding-Form"}-${user.uid.slice(0, 8)}.pdf`,
        buffer: formBuf,
      });
    } catch (err) {
      console.error("[Admission/Onboarding PDF Error]", err);
    }

    try {
      const welcomeBuf = await renderToBuffer(
        React.createElement(WelcomeScopeSummaryPdfDocument, {
          user,
          billingPlan: billingPlan || null,
        }) as unknown as React.ReactElement<DocumentProps>
      );
      await persistDoc({
        id: `welcome_${user.uid}`,
        title:
          user.role === "student"
            ? "Welcome Pack & Batch Orientation Details"
            : user.role === "client" || user.role === "hardware_buyer"
              ? "Order / Project Scope Summary"
              : "Agreement & Policy Summary",
        category:
          user.role === "student"
            ? "welcome_pack"
            : user.role === "client" || user.role === "hardware_buyer"
              ? "scope_summary"
              : "agreement",
        fileName: `Confirmation-Summary-${user.uid.slice(0, 8)}.pdf`,
        buffer: welcomeBuf,
      });
    } catch (err) {
      console.error("[Welcome/Scope PDF Error]", err);
    }

    // Student syllabus PDF
    if (user.role === "student") {
      try {
        const kycCourse = String((user.kycData as Record<string, unknown> | undefined)?.selectedCourse || "");
        const { courses } = await getCoursesCMS();
        const matchedCourse = courses.find(
          (c) =>
            c.id === billingPlan?.itemId ||
            c.slug === billingPlan?.itemId ||
            c.title.toLowerCase() === kycCourse.toLowerCase() ||
            c.shortTitle.toLowerCase() === kycCourse.toLowerCase()
        );
        if (matchedCourse) {
          const syllabusBuf = await renderToBuffer(
            React.createElement(SyllabusPdfDocument, {
              course: matchedCourse,
            }) as unknown as React.ReactElement<DocumentProps>
          );
          await persistDoc({
            id: `syllabus_${user.uid}_${matchedCourse.slug}`,
            title: `Official Syllabus — ${matchedCourse.shortTitle}`,
            category: "syllabus",
            fileName: `DubeyIT-${matchedCourse.slug}-Syllabus.pdf`,
            buffer: syllabusBuf,
            referenceId: matchedCourse.slug,
          });
        }
      } catch (err) {
        console.error("[Student Syllabus PDF Error]", err);
      }
    }
  }

  // Send Confirmation Pack Email via Resend
  await sendUserLifecycleEmail({
    to: payment.payerEmail,
    subject: isFirstConfirmation
      ? `Confirmed! Welcome Pack & Receipt ${payment.receiptNumber} — ${BUSINESS.parentBrand}`
      : `Payment Verified: Receipt ${payment.receiptNumber} — ${BUSINESS.parentBrand}`,
    heading: isFirstConfirmation
      ? "Admission / Onboarding Confirmed — Official Documents Attached"
      : `Verified Non-GST Payment Receipt · ${payment.receiptNumber}`,
    greetingName: payment.payerName,
    paragraphs: [
      isFirstConfirmation
        ? `Congratulations! Your payment of <strong>${formatINR(payment.amount)}</strong> (Receipt <strong>${payment.receiptNumber}</strong>) has been verified by ${BUSINESS.founder}. Your account is now <strong>Active &amp; Confirmed</strong>.`
        : `Your installment payment of <strong>${formatINR(payment.amount)}</strong> for <strong>${payment.itemTitle}</strong> has been verified (Receipt <strong>${payment.receiptNumber}</strong>).`,
      `Remaining Balance: <strong>${formatINR(payment.balanceRemaining)}</strong>. All documents are attached to this email and saved permanently inside your portal's <strong>My Documents</strong> vault.`,
    ],
    ctaLabel: "Open My Documents Vault",
    ctaUrl: `${BUSINESS.siteUrl}/portal`,
    attachments,
  }).catch((e) => console.error("[Confirmation Email Error]", e));

  const waMessage = `Namaste ${payment.payerName}! Your payment of ${formatINR(payment.amount)} (Receipt ${payment.receiptNumber}) is verified with ${BUSINESS.parentBrand}. ${isFirstConfirmation ? "Your account is now ACTIVE and your complete confirmation pack PDFs are in your portal under My Documents." : `Remaining balance: ${formatINR(payment.balanceRemaining)}.`} Login: ${BUSINESS.siteUrl}/portal`;
  if (payment.payerPhone) {
    await sendConfirmationPackWhatsApp({
      to: payment.payerPhone,
      userName: payment.payerName,
      receiptNumber: payment.receiptNumber,
      itemTitle: payment.itemTitle,
    }).catch((e) => console.error("[Confirmation WA Error]", e));
  }

  return {
    documents: createdDocs,
    whatsappUrl: buildWhatsAppLink(payment.payerPhone, waMessage),
  };
}
