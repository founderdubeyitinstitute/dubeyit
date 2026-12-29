import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { issueConfirmationPackAndVault } from "@/lib/confirmation-pack";
import { getPaymentConfig } from "@/lib/payment-config";
import { generateReceiptPdfBuffer } from "@/lib/pdf-generator";
import { sendReceiptEmail } from "@/lib/email";
import { recordReferralConversion } from "@/lib/referrals-server";
import { generateReceiptNumber, sanitizeText } from "@/lib/utils";
import type {
  AppUser,
  BillingPlan,
  PaymentProofSubmission,
  PaymentRecord,
} from "@/types";

export interface FinalizeVerifiedPaymentParams {
  userId: string;
  installmentId?: string;
  billingPlanId?: string;
  amount: number;
  baseAmount?: number;
  lateFeeAmount?: number;
  totalFee?: number;
  paymentMethod: PaymentRecord["method"];
  transactionRef?: string;
  purpose?: "booking_fee" | "installment";
  purposeType?: PaymentRecord["purposeType"];
  itemTitle: string;
  referenceId?: string;
  payerName?: string;
  payerEmail?: string;
  payerPhone?: string;
  proofId?: string;
  approvedBy?: string;
  notes?: string;
  referralCode?: string | null;
  gatewayMeta?: {
    razorpayOrderId?: string;
    razorpayPaymentId?: string;
    cashfreeOrderId?: string;
    cashfreePaymentId?: string;
    bankReference?: string;
    paymentGroup?: string;
    rawEvent?: string;
  };
}

export interface FinalizeVerifiedPaymentResult {
  alreadyProcessed: boolean;
  receiptNumber: string;
  receiptUrl: string;
  payment: PaymentRecord;
  documentsCreated: number;
  whatsappUrl: string;
}

/**
 * Shared, idempotent payment finalization helper used by:
 * 1. Admin Direct UPI / Bank / Cash Verification (`PATCH /api/payment-proofs`)
 * 2. Razorpay Checkout Signature Verification (`POST /api/payments/razorpay/verify`)
 * 3. Razorpay Webhook `payment.captured` (`POST /api/payments/razorpay/webhook`)
 * 4. Cashfree PG Order Verification (`POST /api/payments/cashfree/verify`)
 * 5. Cashfree PG Webhook `PAYMENT_SUCCESS_WEBHOOK` (`POST /api/payments/cashfree/webhook`)
 *
 * Guarantees Direct UPI, Cashfree & Razorpay identically:
 * - Prevent duplicate processing / duplicate emails / duplicate receipts
 * - Atomically update Firestore ledger, installment status & balance remaining
 * - Generate `pdf-lib` Official Receipt PDF & save to Lifetime Document Vault
 * - Send Gmail SMTP confirmation email with receipt attached
 */
export async function finalizeVerifiedPayment(
  params: FinalizeVerifiedPaymentParams
): Promise<FinalizeVerifiedPaymentResult> {
  const { db, configured } = getFirebaseAdmin();
  const now = new Date().toISOString();

  // 1. Strict idempotency check for Razorpay payment IDs (prevents double-fire from /verify + /webhook)
  const rzpPaymentId = params.gatewayMeta?.razorpayPaymentId?.trim();
  if (configured && db && rzpPaymentId) {
    const existingByDoc = await db.collection("payments").where("razorpayPaymentId", "==", rzpPaymentId).limit(1).get();
    if (!existingByDoc.empty) {
      const existing = existingByDoc.docs[0].data() as PaymentRecord;
      return {
        alreadyProcessed: true,
        receiptNumber: existing.receiptNumber,
        receiptUrl: `/api/receipts/${existing.receiptNumber}`,
        payment: existing,
        documentsCreated: 0,
        whatsappUrl: "",
      };
    }

    // Also check idempotency lock collection using a transaction
    const lockRef = db.collection("payment_idempotency").doc(`rzp_${rzpPaymentId}`);
    const existingLock = await db.runTransaction(async (tx) => {
      const snap = await tx.get(lockRef);
      if (snap.exists) {
        return snap.data() as { receiptNumber?: string; status?: string };
      }
      tx.set(lockRef, { status: "processing", startedAt: now });
      return null;
    });

    if (existingLock?.receiptNumber) {
      const pSnap = await db.collection("payments").doc(existingLock.receiptNumber).get();
      if (pSnap.exists) {
        const existing = pSnap.data() as PaymentRecord;
        return {
          alreadyProcessed: true,
          receiptNumber: existing.receiptNumber,
          receiptUrl: `/api/receipts/${existing.receiptNumber}`,
          payment: existing,
          documentsCreated: 0,
          whatsappUrl: "",
        };
      }
    }
  }

  // 1b. Strict idempotency check for Cashfree orders/payments (prevents double-fire from /verify + /webhook)
  const cfOrderId = params.gatewayMeta?.cashfreeOrderId?.trim();
  const cfPaymentId = params.gatewayMeta?.cashfreePaymentId?.trim();
  const cfLockKey = cfOrderId ? `cf_order_${cfOrderId}` : cfPaymentId ? `cf_${cfPaymentId}` : "";
  if (configured && db && cfLockKey) {
    if (cfOrderId) {
      const existingByOrder = await db
        .collection("payments")
        .where("cashfreeOrderId", "==", cfOrderId)
        .limit(1)
        .get();
      if (!existingByOrder.empty) {
        const existing = existingByOrder.docs[0].data() as PaymentRecord;
        return {
          alreadyProcessed: true,
          receiptNumber: existing.receiptNumber,
          receiptUrl: `/api/receipts/${existing.receiptNumber}`,
          payment: existing,
          documentsCreated: 0,
          whatsappUrl: "",
        };
      }
    }
    if (cfPaymentId) {
      const existingByPay = await db
        .collection("payments")
        .where("cashfreePaymentId", "==", cfPaymentId)
        .limit(1)
        .get();
      if (!existingByPay.empty) {
        const existing = existingByPay.docs[0].data() as PaymentRecord;
        return {
          alreadyProcessed: true,
          receiptNumber: existing.receiptNumber,
          receiptUrl: `/api/receipts/${existing.receiptNumber}`,
          payment: existing,
          documentsCreated: 0,
          whatsappUrl: "",
        };
      }
    }

    const cfLockRef = db.collection("payment_idempotency").doc(cfLockKey);
    const existingCfLock = await db.runTransaction(async (tx) => {
      const snap = await tx.get(cfLockRef);
      if (snap.exists) {
        return snap.data() as { receiptNumber?: string; status?: string };
      }
      tx.set(cfLockRef, { status: "processing", startedAt: now });
      return null;
    });

    if (existingCfLock?.receiptNumber) {
      const pSnap = await db.collection("payments").doc(existingCfLock.receiptNumber).get();
      if (pSnap.exists) {
        const existing = pSnap.data() as PaymentRecord;
        return {
          alreadyProcessed: true,
          receiptNumber: existing.receiptNumber,
          receiptUrl: `/api/receipts/${existing.receiptNumber}`,
          payment: existing,
          documentsCreated: 0,
          whatsappUrl: "",
        };
      }
    } else if (existingCfLock?.status === "processing") {
      // Another concurrent call (/verify or /webhook) is already finalizing this order.
      // Briefly re-check before failing so it can return the finalized receipt idempotently.
      await new Promise((r) => setTimeout(r, 1200));
      const recheckLock = await cfLockRef.get();
      const recheckData = recheckLock.exists
        ? (recheckLock.data() as { receiptNumber?: string })
        : null;
      if (recheckData?.receiptNumber) {
        const pSnap = await db.collection("payments").doc(recheckData.receiptNumber).get();
        if (pSnap.exists) {
          const existing = pSnap.data() as PaymentRecord;
          return {
            alreadyProcessed: true,
            receiptNumber: existing.receiptNumber,
            receiptUrl: `/api/receipts/${existing.receiptNumber}`,
            payment: existing,
            documentsCreated: 0,
            whatsappUrl: "",
          };
        }
      }
    }
  }

  // 2. Idempotency check when approving a payment proof twice
  if (configured && db && params.proofId) {
    const pSnap = await db.collection("payment_proofs").doc(params.proofId).get();
    if (pSnap.exists) {
      const existingProof = pSnap.data() as PaymentProofSubmission;
      if (existingProof.status === "approved" && existingProof.receiptNumber) {
        const paySnap = await db.collection("payments").doc(existingProof.receiptNumber).get();
        if (paySnap.exists) {
          const existing = paySnap.data() as PaymentRecord;
          return {
            alreadyProcessed: true,
            receiptNumber: existing.receiptNumber,
            receiptUrl: `/api/receipts/${existing.receiptNumber}`,
            payment: existing,
            documentsCreated: 0,
            whatsappUrl: "",
          };
        }
      }
    }
  }

  // 3. Allocate sequential receipt number atomically
  let seq = Math.floor(100 + Math.random() * 899);
  if (configured && db) {
    const counterRef = db.collection("counters").doc("receipts");
    seq = await db.runTransaction(async (tx) => {
      const cSnap = await tx.get(counterRef);
      const next = (cSnap.exists ? (cSnap.data()?.value as number) || 0 : 0) + 1;
      tx.set(counterRef, { value: next }, { merge: true });
      return next;
    });
  }
  const receiptNumber = generateReceiptNumber(seq);

  // 4. Load user profile if available
  let user: AppUser | null = null;
  if (configured && db && params.userId && params.userId !== "guest") {
    const userSnap = await db.collection("users").doc(params.userId).get();
    if (userSnap.exists) {
      user = userSnap.data() as AppUser;
    }
  }

  const effectiveUser: AppUser = user || {
    uid: params.userId || "guest",
    email: sanitizeText(params.payerEmail || "guest@dubeyitgroup.in"),
    displayName: sanitizeText(params.payerName || "Dubey IT Customer"),
    phone: params.payerPhone ? sanitizeText(params.payerPhone) : undefined,
    role: params.purposeType === "service_invoice" ? "client" : params.purposeType === "store_order" ? "hardware_buyer" : "student",
    onboardingStatus: "registered_pending_approval",
    active: true,
    createdAt: now,
  };

  const isFirstConfirmation =
    params.purpose !== "booking_fee" && effectiveUser.onboardingStatus !== "active_confirmed";

  // 5. Update billing plan installment atomically and compute ledger balances
  let billingPlan: BillingPlan | null = null;
  let totalFee = params.totalFee ?? params.amount;
  let totalPaid = params.amount;
  let balanceRemaining = Math.max(0, totalFee - totalPaid);
  const baseAmount = typeof params.baseAmount === "number" ? params.baseAmount : params.amount;
  const lateFeeAmount = typeof params.lateFeeAmount === "number" ? params.lateFeeAmount : 0;

  if (configured && db && params.billingPlanId && params.installmentId) {
    const planRef = db.collection("billing_plans").doc(params.billingPlanId);
    const updated = await db.runTransaction(async (tx) => {
      const planSnap = await tx.get(planRef);
      if (!planSnap.exists) return null;
      const planData = planSnap.data() as BillingPlan;
      const updatedInstallments = planData.installments.map((inst) =>
        inst.id === params.installmentId
          ? {
              ...inst,
              status: "paid" as const,
              paidAt: now,
              receiptNumber,
              lateFeeAmount,
            }
          : inst
      );
      tx.update(planRef, {
        installments: updatedInstallments,
        updatedAt: now,
      });
      return { ...planData, installments: updatedInstallments, updatedAt: now };
    });

    if (updated) {
      billingPlan = updated;
      totalFee = updated.finalAmount;
      totalPaid = updated.installments
        .filter((i) => i.status === "paid")
        .reduce((s, i) => s + Number(i.amount || 0), 0);
      balanceRemaining = Math.max(0, updated.finalAmount - totalPaid);
    }
  }

  const resolvedPurposeType: PaymentRecord["purposeType"] =
    params.purposeType ||
    (params.purpose === "booking_fee"
      ? "booking_fee"
      : effectiveUser.role === "client"
        ? "service_invoice"
        : effectiveUser.role === "hardware_buyer"
          ? "store_order"
          : "course_fee");

  const paymentRecord: PaymentRecord = {
    id: cfPaymentId || rzpPaymentId || receiptNumber,
    receiptNumber,
    uid: effectiveUser.uid,
    payerName: sanitizeText(params.payerName || effectiveUser.displayName),
    payerEmail: sanitizeText(params.payerEmail || effectiveUser.email),
    payerPhone: params.payerPhone || effectiveUser.phone || undefined,
    purposeType: resolvedPurposeType,
    itemTitle: sanitizeText(params.itemTitle),
    referenceId: params.referenceId,
    billingPlanId: params.billingPlanId,
    installmentId: params.installmentId,
    baseAmount,
    lateFeeAmount,
    amount: params.amount,
    totalFee,
    balanceRemaining,
    method: params.paymentMethod,
    transactionRef:
      params.transactionRef ||
      params.gatewayMeta?.bankReference ||
      cfPaymentId ||
      rzpPaymentId ||
      undefined,
    razorpayOrderId: params.gatewayMeta?.razorpayOrderId || undefined,
    razorpayPaymentId: rzpPaymentId || undefined,
    cashfreeOrderId: cfOrderId || undefined,
    cashfreePaymentId: cfPaymentId || undefined,
    bankReference: params.gatewayMeta?.bankReference || undefined,
    status: "paid",
    notes:
      params.notes ||
      (params.approvedBy
        ? `Verified by Admin (${params.approvedBy})`
        : cfPaymentId || cfOrderId
          ? `Auto-verified via Cashfree (${cfPaymentId || cfOrderId}${params.gatewayMeta?.paymentGroup ? ` · ${params.gatewayMeta.paymentGroup}` : ""})`
          : rzpPaymentId
            ? `Auto-verified via Razorpay (${rzpPaymentId})`
            : "Verified"),
    createdAt: now,
  };

  // 6. Commit immutable payment record, proof status, user ledger & idempotency record
  if (configured && db) {
    await db.collection("payments").doc(receiptNumber).set(paymentRecord);

    if (rzpPaymentId) {
      await db.collection("payment_idempotency").doc(`rzp_${rzpPaymentId}`).set({
        status: "completed",
        receiptNumber,
        completedAt: now,
      });
    }

    if (cfLockKey) {
      await db.collection("payment_idempotency").doc(cfLockKey).set({
        status: "completed",
        receiptNumber,
        completedAt: now,
      });
    }

    if (params.proofId) {
      await db.collection("payment_proofs").doc(params.proofId).update({
        status: "approved",
        verificationStatus: "VERIFIED",
        receiptNumber,
        reviewedAt: now,
        reviewedBy: params.approvedBy || "system",
      });
    }

    if (effectiveUser.uid !== "guest" && user) {
      const userRef = db.collection("users").doc(effectiveUser.uid);
      if (params.purpose === "booking_fee") {
        await userRef.update({
          bookingFeeStatus: "approved",
          totalPaid: Number((user as unknown as { totalPaid?: number }).totalPaid || 0) + params.amount,
          updatedAt: now,
        });
      } else {
        await userRef.update({
          onboardingStatus: "active_confirmed",
          ...(isFirstConfirmation ? { confirmedAt: now } : {}),
          totalPaid,
          remainingBalance: balanceRemaining,
          updatedAt: now,
        });
      }
    }

    // Track referral conversion cleanly (never blocks receipt delivery)
    if (params.referralCode) {
      await recordReferralConversion({
        referralCode: params.referralCode,
        referredUid: effectiveUser.uid !== "guest" ? effectiveUser.uid : undefined,
        referredName: paymentRecord.payerName,
        referredEmail: paymentRecord.payerEmail,
        referredPhone: paymentRecord.payerPhone,
        purposeType:
          paymentRecord.purposeType === "booking_fee" ? "course_fee" : paymentRecord.purposeType,
        itemId: params.referenceId || params.billingPlanId,
        itemTitle: paymentRecord.itemTitle,
        orderTotal: paymentRecord.totalFee,
        paidNow: paymentRecord.amount,
        receiptNumber,
      }).catch((e) => console.error("[Referral Conversion Error]", e));
    }
  }

  // 7. Generate pdf-lib Official Receipt + Lifetime Vault Storage + Gmail SMTP Confirmation Email
  let documentsCreated = 0;
  let whatsappUrl = "";

  if (effectiveUser.uid !== "guest") {
    const packResult = await issueConfirmationPackAndVault({
      user: {
        ...effectiveUser,
        onboardingStatus:
          params.purpose === "booking_fee" ? effectiveUser.onboardingStatus : "active_confirmed",
      },
      payment: paymentRecord,
      billingPlan,
      isFirstConfirmation: params.purpose !== "booking_fee" && isFirstConfirmation,
    });
    documentsCreated = packResult.documents.length;
    whatsappUrl = packResult.whatsappUrl;
  } else {
    // Guest catalog checkout (no portal account yet) still generates PDF & sends Gmail SMTP email
    let pdfBuffer: Buffer | undefined;
    try {
      const paymentConfig = await getPaymentConfig();
      pdfBuffer = await generateReceiptPdfBuffer(paymentRecord, billingPlan, paymentConfig);
    } catch (pdfErr) {
      console.error("[Guest Receipt PDF Error]", pdfErr);
    }
    await sendReceiptEmail({ payment: paymentRecord, pdfBuffer }).catch((e) =>
      console.error("[Guest Receipt Email Error]", e)
    );
  }

  return {
    alreadyProcessed: false,
    receiptNumber,
    receiptUrl: `/api/receipts/${receiptNumber}`,
    payment: paymentRecord,
    documentsCreated,
    whatsappUrl,
  };
}
