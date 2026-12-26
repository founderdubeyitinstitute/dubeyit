import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { paymentProofInputSchema } from "@/lib/validators";
import { calculateInstallmentLateFee } from "@/lib/billing-math";
import { sendAdminAlertEmail, sendUserLifecycleEmail } from "@/lib/email";
import { issueConfirmationPackAndVault } from "@/lib/confirmation-pack";
import { generateReceiptNumber, sanitizeText, formatINR } from "@/lib/utils";
import { BUSINESS } from "@/config/business";
import type { AppUser, BillingPlan, PaymentProofSubmission, PaymentRecord } from "@/types";

export async function GET(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ proofs: [] });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const snap =
      decoded.role === "admin"
        ? await db.collection("payment_proofs").orderBy("createdAt", "desc").limit(200).get()
        : await db.collection("payment_proofs").where("uid", "==", decoded.uid).get();

    const proofs = snap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentProofSubmission, "id">) }))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

    return NextResponse.json({ proofs });
  } catch (err) {
    console.error("[Payment Proofs GET Error]", err);
    return NextResponse.json({ error: "Failed to load payment proofs." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = paymentProofInputSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid payment proof details." },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const userSnap = await db.collection("users").doc(decoded.uid).get();
    const user = (userSnap.exists ? userSnap.data() : null) as AppUser | null;
    if (!user) {
      return NextResponse.json({ error: "User profile not found." }, { status: 404 });
    }

    let verifiedBase = input.baseAmount;
    let verifiedLate = input.lateFeeAmount;

    if (input.purpose === "installment" && input.billingPlanId && input.installmentId) {
      const planSnap = await db.collection("billing_plans").doc(input.billingPlanId).get();
      if (!planSnap.exists) {
        return NextResponse.json({ error: "Billing plan not found." }, { status: 404 });
      }
      const plan = planSnap.data() as BillingPlan;
      if (plan.uid !== decoded.uid && decoded.role !== "admin") {
        return NextResponse.json({ error: "Forbidden." }, { status: 403 });
      }
      const inst = plan.installments.find((i) => i.id === input.installmentId);
      if (!inst || inst.status === "paid") {
        return NextResponse.json({ error: "Installment not found or already paid." }, { status: 400 });
      }
      const calc = calculateInstallmentLateFee(inst, plan.lateFeePolicy);
      verifiedBase = inst.amount;
      verifiedLate = calc.computedLateFee;
    }

    const now = new Date().toISOString();
    const docRef = db.collection("payment_proofs").doc();
    const totalAmount = verifiedBase + verifiedLate;

    const proof: PaymentProofSubmission = {
      id: docRef.id,
      uid: decoded.uid,
      userName: user.displayName,
      userEmail: user.email,
      userPhone: user.phone,
      userRole: user.role,
      purpose: input.purpose,
      billingPlanId: input.billingPlanId,
      installmentId: input.installmentId,
      itemTitle: sanitizeText(input.itemTitle),
      baseAmount: verifiedBase,
      lateFeeAmount: verifiedLate,
      totalAmount,
      paymentMode: input.paymentMode,
      transactionId: sanitizeText(input.transactionId || "") || undefined,
      screenshotUrl: input.screenshotUrl?.trim() || undefined,
      paidAt: input.paidAt,
      remarks: sanitizeText(input.remarks || ""),
      status: "pending",
      createdAt: now,
    };

    await docRef.set(proof);

    if (user.onboardingStatus === "payment_plan_assigned") {
      await db.collection("users").doc(decoded.uid).update({
        onboardingStatus: "payment_submitted",
      });
    }

    await sendAdminAlertEmail({
      subject: `[PAYMENT PROOF] ${user.displayName} — ${formatINR(totalAmount)} (${input.paymentMode.toUpperCase()})`,
      heading: "New Payment Proof Submitted — Approval Required",
      lines: [
        `<strong>User:</strong> ${user.displayName} (${user.email})`,
        `<strong>Item:</strong> ${proof.itemTitle}`,
        `<strong>Amount:</strong> Base ${formatINR(verifiedBase)} + Late Fee ${formatINR(verifiedLate)} = <strong>${formatINR(totalAmount)}</strong>`,
        `<strong>Mode:</strong> ${input.paymentMode.toUpperCase()}`,
        proof.transactionId ? `<strong>UTR / Txn ID:</strong> ${proof.transactionId}` : "",
        `Approve or reject inside Admin Command Center → Payment Verification.`,
      ].filter(Boolean),
    }).catch((e) => console.error("[Payment Proof Alert Error]", e));

    return NextResponse.json({
      ok: true,
      proof,
      message:
        input.paymentMode === "cash"
          ? "Cash payment logged! Admin will approve it once cash is received."
          : "Payment proof submitted! Admin will verify and issue your official PDF receipt.",
    });
  } catch (err) {
    console.error("[Payment Proofs POST Error]", err);
    return NextResponse.json({ error: "Failed to submit payment proof." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      id?: string;
      action?: "approve" | "reject";
      rejectionReason?: string;
    };

    if (!body.id || (body.action !== "approve" && body.action !== "reject")) {
      return NextResponse.json({ error: "Valid proof id and action required." }, { status: 400 });
    }

    const proofRef = db.collection("payment_proofs").doc(body.id);
    const proofSnap = await proofRef.get();
    if (!proofSnap.exists) {
      return NextResponse.json({ error: "Payment proof not found." }, { status: 404 });
    }

    const proof = proofSnap.data() as PaymentProofSubmission;
    const now = new Date().toISOString();

    if (body.action === "reject") {
      const reason = sanitizeText(body.rejectionReason || "Payment could not be verified. Please contact support or resubmit.");
      await proofRef.update({
        status: "rejected",
        rejectionReason: reason,
        reviewedAt: now,
        reviewedBy: decoded.email || decoded.uid,
      });

      const userRef = db.collection("users").doc(proof.uid);
      if (proof.purpose === "booking_fee") {
        await userRef.update({ bookingFeeStatus: "rejected" });
      } else {
        await userRef.update({ onboardingStatus: "payment_plan_assigned" });
      }

      await sendUserLifecycleEmail({
        to: proof.userEmail,
        subject: `Action Needed: Payment Verification Rejected — ${BUSINESS.parentBrand}`,
        heading: "Payment Verification Update",
        greetingName: proof.userName,
        paragraphs: [
          `Your submitted payment proof for <strong>${proof.itemTitle}</strong> (${formatINR(proof.totalAmount)}) could not be approved.`,
          `<strong>Reason:</strong> ${reason}`,
          `Please log in to your portal and resubmit accurate details or reach out on WhatsApp (${BUSINESS.phone}).`,
        ],
        ctaLabel: "Open Portal to Resubmit",
        ctaUrl: `${BUSINESS.siteUrl}/portal`,
      }).catch(() => {});

      return NextResponse.json({ ok: true, status: "rejected" });
    }

    // APPROVE PAYMENT PROOF -> Issue sequential Receipt #, update billing_plan, create Confirmation Pack PDFs, upgrade user to active_confirmed!
    const counterRef = db.collection("counters").doc("receipts");
    const seq = await db.runTransaction(async (tx) => {
      const cSnap = await tx.get(counterRef);
      const next = (cSnap.exists ? (cSnap.data()?.value as number) || 0 : 0) + 1;
      tx.set(counterRef, { value: next }, { merge: true });
      return next;
    });
    const receiptNumber = generateReceiptNumber(seq);

    const userRef = db.collection("users").doc(proof.uid);
    const userSnap = await userRef.get();
    const user = (userSnap.exists ? userSnap.data() : {
      uid: proof.uid,
      email: proof.userEmail,
      displayName: proof.userName,
      role: proof.userRole,
      active: true,
      createdAt: now,
    }) as AppUser;

    const isFirstConfirmation = user.onboardingStatus !== "active_confirmed";
    let billingPlan: BillingPlan | null = null;
    let totalFee = proof.totalAmount;
    let balanceRemaining = 0;

    if (proof.purpose === "installment" && proof.billingPlanId && proof.installmentId) {
      const planRef = db.collection("billing_plans").doc(proof.billingPlanId);
      const planSnap = await planRef.get();
      if (planSnap.exists) {
        const planData = planSnap.data() as BillingPlan;
        const updatedInstallments = planData.installments.map((inst) =>
          inst.id === proof.installmentId
            ? {
                ...inst,
                status: "paid" as const,
                paidAt: now,
                receiptNumber,
                lateFeeAmount: proof.lateFeeAmount,
              }
            : inst
        );
        const totalPaid = updatedInstallments
          .filter((i) => i.status === "paid")
          .reduce((s, i) => s + i.amount, 0);
        totalFee = planData.finalAmount;
        balanceRemaining = Math.max(0, planData.finalAmount - totalPaid);
        billingPlan = { ...planData, installments: updatedInstallments, updatedAt: now };
        await planRef.update({ installments: updatedInstallments, updatedAt: now });
      }
    }

    const paymentRecord: PaymentRecord = {
      id: receiptNumber,
      receiptNumber,
      uid: proof.uid,
      payerName: proof.userName,
      payerEmail: proof.userEmail,
      payerPhone: proof.userPhone,
      purposeType:
        proof.purpose === "booking_fee"
          ? "booking_fee"
          : user.role === "client"
            ? "service_invoice"
            : user.role === "hardware_buyer"
              ? "store_order"
              : "course_fee",
      itemTitle: proof.itemTitle,
      billingPlanId: proof.billingPlanId,
      installmentId: proof.installmentId,
      baseAmount: proof.baseAmount,
      lateFeeAmount: proof.lateFeeAmount,
      amount: proof.totalAmount,
      totalFee,
      balanceRemaining,
      method: proof.paymentMode,
      transactionRef: proof.transactionId,
      status: "paid",
      notes: proof.remarks || `Verified by Admin (${decoded.email || decoded.uid})`,
      createdAt: now,
    };

    await db.collection("payments").doc(receiptNumber).set(paymentRecord);
    await proofRef.update({
      status: "approved",
      receiptNumber,
      reviewedAt: now,
      reviewedBy: decoded.email || decoded.uid,
    });

    if (proof.purpose === "booking_fee") {
      await userRef.update({ bookingFeeStatus: "approved" });
    } else {
      await userRef.update({
        onboardingStatus: "active_confirmed",
        confirmedAt: isFirstConfirmation ? now : undefined,
      });
    }

    // Generate & vault official PDFs + send Resend Email + WhatsApp
    const packResult = await issueConfirmationPackAndVault({
      user: {
        ...user,
        onboardingStatus:
          proof.purpose === "booking_fee" ? user.onboardingStatus : "active_confirmed",
      },
      payment: paymentRecord,
      billingPlan,
      isFirstConfirmation: proof.purpose !== "booking_fee" && isFirstConfirmation,
    });

    return NextResponse.json({
      ok: true,
      status: "approved",
      receiptNumber,
      documentsCreated: packResult.documents.length,
      whatsappUrl: packResult.whatsappUrl,
      message: `Approved! Receipt ${receiptNumber} generated, confirmation pack sent & vaulted.`,
    });
  } catch (err) {
    console.error("[Payment Proofs PATCH Error]", err);
    return NextResponse.json({ error: "Failed to approve payment proof." }, { status: 500 });
  }
}
