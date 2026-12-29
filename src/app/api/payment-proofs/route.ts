import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { paymentProofInputSchema } from "@/lib/validators";
import { calculateInstallmentLateFee } from "@/lib/billing-math";
import { checkDuplicateUtr } from "@/lib/payment-config";
import { finalizeVerifiedPayment } from "@/lib/finalize-payment";
import { sendAdminAlertEmail, sendUserLifecycleEmail } from "@/lib/email";
import { sanitizeText, formatINR } from "@/lib/utils";
import { BUSINESS } from "@/config/business";
import type { AppUser, BillingPlan, PaymentProofSubmission } from "@/types";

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

    const normalizedUtr = sanitizeText(input.transactionId || "").trim();
    if (
      totalAmount > 0 &&
      input.paymentMode !== "cash" &&
      input.paymentMode !== "razorpay"
    ) {
      if (!/^\d{12}$/.test(normalizedUtr)) {
        return NextResponse.json(
          { error: "Please enter a valid 12-digit UTR / Transaction Reference Number." },
          { status: 400 }
        );
      }
      const dupCheck = await checkDuplicateUtr(normalizedUtr);
      if (dupCheck.duplicate) {
        return NextResponse.json(
          {
            error:
              "This 12-digit UTR / Transaction Reference Number has already been submitted. Duplicate UTR reuse is blocked.",
          },
          { status: 409 }
        );
      }
    }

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
      paymentApp: input.paymentApp,
      transactionId: normalizedUtr || undefined,
      screenshotUrl: input.screenshotUrl?.trim() || undefined,
      paidAt: input.paidAt,
      remarks: sanitizeText(input.remarks || ""),
      status: "pending",
      verificationStatus: "PENDING",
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
        verificationStatus: "REJECTED",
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

    // APPROVE PAYMENT PROOF via shared idempotent finalizer (updates ledger, generates pdf-lib receipt, vaults doc & emails via Gmail SMTP)
    const result = await finalizeVerifiedPayment({
      userId: proof.uid,
      billingPlanId: proof.billingPlanId,
      installmentId: proof.installmentId,
      purpose: proof.purpose,
      amount: proof.totalAmount,
      baseAmount: proof.baseAmount,
      lateFeeAmount: proof.lateFeeAmount,
      paymentMethod: proof.paymentMode,
      transactionRef: proof.transactionId,
      itemTitle: proof.itemTitle,
      payerName: proof.userName,
      payerEmail: proof.userEmail,
      payerPhone: proof.userPhone,
      proofId: proofRef.id,
      approvedBy: decoded.email || decoded.uid,
      notes: proof.remarks || `Verified by Admin (${decoded.email || decoded.uid})`,
    });

    return NextResponse.json({
      ok: true,
      status: "approved",
      verificationStatus: "VERIFIED",
      alreadyProcessed: result.alreadyProcessed,
      receiptNumber: result.receiptNumber,
      receiptUrl: result.receiptUrl,
      documentsCreated: result.documentsCreated,
      whatsappUrl: result.whatsappUrl,
      message: result.alreadyProcessed
        ? `Payment was already verified (Receipt ${result.receiptNumber}).`
        : `Verified & Approved! Receipt ${result.receiptNumber} generated, emailed & vaulted.`,
    });
  } catch (err) {
    console.error("[Payment Proofs PATCH Error]", err);
    return NextResponse.json({ error: "Failed to approve payment proof." }, { status: 500 });
  }
}
