import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { buildWhatsAppLink, getOnboardingSettings } from "@/lib/auth-server";
import { billingPlanSchema } from "@/lib/validators";
import { calculateInstallmentLateFee } from "@/lib/billing-math";
import { sendUserLifecycleEmail } from "@/lib/email";
import { sendPaymentPlanAssignedWhatsApp, sendPaymentReminderWhatsApp } from "@/lib/whatsapp";
import { BUSINESS } from "@/config/business";
import { formatINR } from "@/lib/utils";
import type { AppUser, BillingPlan, LateFeePolicy, PaymentProofSubmission } from "@/types";

export async function GET(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ users: [], proofs: [], billingPlans: [], configured: false });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    const [usersSnap, proofsSnap, plansSnap, settings] = await Promise.all([
      db.collection("users").get(),
      db.collection("payment_proofs").orderBy("createdAt", "desc").limit(200).get(),
      db.collection("billing_plans").get(),
      getOnboardingSettings(),
    ]);

    const users = usersSnap.docs
      .map((d) => ({ uid: d.id, ...(d.data() as Omit<AppUser, "uid">) }))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

    const proofs = proofsSnap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<PaymentProofSubmission, "id">),
    }));

    const billingPlans = plansSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<BillingPlan, "id">) }))
      .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

    return NextResponse.json({ users, proofs, billingPlans, settings, configured: true });
  } catch (err) {
    console.error("[Admin Onboarding GET Error]", err);
    return NextResponse.json({ error: "Failed to load onboarding queue." }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  const { db, auth, configured } = getFirebaseAdmin();
  if (!configured || !db || !auth) {
    return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    const body = (await request.json()) as {
      action?:
        | "approve_registration"
        | "reject_registration"
        | "activate_staff"
        | "approve_doc_waiver"
        | "reject_doc_waiver"
        | "toggle_docs_optional"
        | "assign_payment_plan"
        | "update_installment"
        | "send_manual_reminder";
      uid?: string;
      docsOptional?: boolean;
      rejectionReason?: string;
      bookingFeeOverride?: number;
      plan?: Record<string, unknown>;
      billingPlanId?: string;
      installmentId?: string;
      dueDate?: string;
      dueDateTime?: string;
      lateFeeAmount?: number;
      lateFeeWaived?: boolean;
      lateFeeNotes?: string;
      lateFeePolicy?: LateFeePolicy;
    };

    const now = new Date().toISOString();

    if (body.action === "approve_registration" && body.uid) {
      const userRef = db.collection("users").doc(body.uid);
      const snap = await userRef.get();
      if (!snap.exists) return NextResponse.json({ error: "User not found." }, { status: 404 });
      const user = snap.data() as AppUser;
      const settings = await getOnboardingSettings();
      const roleKey = (user.requestedRole || user.role) as keyof typeof settings.bookingFees;
      const fee =
        typeof body.bookingFeeOverride === "number"
          ? Math.max(0, body.bookingFeeOverride)
          : settings.bookingFees[roleKey] ?? 0;

      await userRef.update({
        onboardingStatus: "approved_fill_kyc",
        bookingFeeRequired: fee,
        bookingFeeStatus: fee > 0 ? "pending" : "not_required",
        approvedAt: now,
        approvedBy: decoded.email || decoded.uid,
      });

      await sendUserLifecycleEmail({
        to: user.email,
        subject: `Account Approved! Complete Your Onboarding & KYC — ${BUSINESS.parentBrand}`,
        heading: "Registration Approved — Action Required",
        greetingName: user.displayName,
        paragraphs: [
          `Your registration for the <strong>${user.role.replace("_", " ").toUpperCase()}</strong> portal has been approved.`,
          fee > 0
            ? `Please log in to complete your KYC form and submit the booking/registration fee of <strong>${formatINR(fee)}</strong> (Online/UPI or Cash option available).`
            : `Please log in to complete your detailed onboarding & KYC form.`,
        ],
        ctaLabel: "Complete KYC Form",
        ctaUrl: `${BUSINESS.siteUrl}/portal`,
      }).catch(() => {});

      const waMsg = `Namaste ${user.displayName}! Your Dubey IT Group account (${user.role.replace("_", " ")}) is approved. Please login to complete your KYC${fee > 0 ? ` and submit the ${formatINR(fee)} booking fee` : ""}: ${BUSINESS.siteUrl}/portal`;

      return NextResponse.json({
        ok: true,
        onboardingStatus: "approved_fill_kyc",
        whatsappUrl: buildWhatsAppLink(user.phone, waMsg),
      });
    }

    if (body.action === "reject_registration" && body.uid) {
      await db.collection("users").doc(body.uid).update({
        onboardingStatus: "rejected",
        rejectionReason: body.rejectionReason || "Registration could not be approved.",
      });
      return NextResponse.json({ ok: true, onboardingStatus: "rejected" });
    }

    if (body.action === "approve_doc_waiver" && body.uid) {
      const userRef = db.collection("users").doc(body.uid);
      const snap = await userRef.get();
      if (!snap.exists) return NextResponse.json({ error: "User not found." }, { status: 404 });
      const user = snap.data() as AppUser;

      await userRef.update({
        kycDocsOptional: true,
        kycDocsWaiverStatus: "approved",
        kycDocsWaiverApprovedBy: decoded.email || decoded.uid,
      });

      await sendUserLifecycleEmail({
        to: user.email,
        subject: `KYC Documents Made Optional — Submit Your Form Now | ${BUSINESS.parentBrand}`,
        heading: "Document Waiver Approved",
        greetingName: user.displayName,
        paragraphs: [
          `Admin has approved your request to make KYC document uploads <strong>optional</strong>.`,
          `You can now submit your onboarding/KYC form smoothly and share your documents later if needed.`,
        ],
        ctaLabel: "Complete & Submit Form",
        ctaUrl: `${BUSINESS.siteUrl}/portal`,
      }).catch(() => {});

      const waMsg = `Namaste ${user.displayName}! Admin has made KYC document uploads optional for your Dubey IT Group account. Please log in and submit your form now: ${BUSINESS.siteUrl}/portal`;

      return NextResponse.json({
        ok: true,
        kycDocsOptional: true,
        kycDocsWaiverStatus: "approved",
        whatsappUrl: buildWhatsAppLink(user.phone, waMsg),
      });
    }

    if (body.action === "reject_doc_waiver" && body.uid) {
      await db.collection("users").doc(body.uid).update({
        kycDocsOptional: false,
        kycDocsWaiverStatus: "rejected",
      });
      return NextResponse.json({ ok: true, kycDocsOptional: false, kycDocsWaiverStatus: "rejected" });
    }

    if (body.action === "toggle_docs_optional" && body.uid) {
      const optional = Boolean(body.docsOptional);
      await db.collection("users").doc(body.uid).update({
        kycDocsOptional: optional,
        kycDocsWaiverStatus: optional ? "approved" : "none",
        kycDocsWaiverApprovedBy: decoded.email || decoded.uid,
      });
      return NextResponse.json({ ok: true, kycDocsOptional: optional });
    }

    if (body.action === "activate_staff" && body.uid) {
      const userRef = db.collection("users").doc(body.uid);
      const snap = await userRef.get();
      if (!snap.exists) return NextResponse.json({ error: "User not found." }, { status: 404 });
      const user = snap.data() as AppUser;
      await userRef.update({
        onboardingStatus: "active_confirmed",
        kycVerifiedAt: now,
        approvedBy: decoded.email || decoded.uid,
      });
      if (user.role === "partner") {
        const existingPartner = await db.collection("referral_partners").doc(body.uid).get();
        if (!existingPartner.exists) {
          const code = `REF-${(user.displayName || "DIT").replace(/[^A-Za-z0-9]/g, "").slice(0, 4).toUpperCase()}${Math.floor(10 + Math.random() * 89)}`;
          await db.collection("referral_partners").doc(body.uid).set({
            id: body.uid,
            uid: body.uid,
            name: user.displayName,
            email: user.email,
            phone: user.phone || "",
            referralCode: code,
            totalClicks: 0,
            totalLeads: 0,
            pendingEarnings: 0,
            eligibleEarnings: 0,
            paidEarnings: 0,
            active: true,
            createdAt: now,
          });
        }
      }
      return NextResponse.json({ ok: true, onboardingStatus: "active_confirmed" });
    }

    if (body.action === "assign_payment_plan" && body.plan) {
      const parsed = billingPlanSchema.safeParse(body.plan);
      if (!parsed.success) {
        return NextResponse.json(
          { error: parsed.error.issues[0]?.message || "Invalid payment plan" },
          { status: 400 }
        );
      }

      const data = parsed.data;
      const docId = data.id || `plan_${Date.now()}`;
      const plan: BillingPlan = {
        ...data,
        id: docId,
        createdBy: decoded.email || decoded.uid,
        createdAt: now,
        updatedAt: now,
      };

      await db.collection("billing_plans").doc(docId).set(plan);
      await db.collection("users").doc(data.uid).update({
        onboardingStatus: "payment_plan_assigned",
        kycVerifiedAt: now,
        ...(data.lateFeePolicy ? { lateFeePolicy: data.lateFeePolicy } : {}),
      });

      const slotMsg =
        "Your slot/request is booked! Please log in to your Dubey IT Portal to confirm your admission/order by completing payment as per your approved payment schedule.";

      await sendUserLifecycleEmail({
        to: data.userEmail,
        subject: `Slot Booked! Payment Schedule Assigned — ${BUSINESS.parentBrand}`,
        heading: "KYC Verified & Custom Payment Schedule Assigned",
        greetingName: data.userName,
        paragraphs: [
          slotMsg,
          `<strong>Program / Order:</strong> ${data.itemTitle}`,
          `<strong>Final Approved Payable:</strong> ${formatINR(data.finalAmount)} across <strong>${data.installments.length}</strong> installment(s).`,
        ],
        ctaLabel: "View Schedule & Pay Now",
        ctaUrl: `${BUSINESS.siteUrl}/portal`,
      }).catch(() => {});

      if (data.userPhone) {
        await sendPaymentPlanAssignedWhatsApp({
          to: data.userPhone,
          userName: data.userName,
          itemTitle: data.itemTitle,
          totalAmountINR: data.finalAmount,
        }).catch(() => {});
      }

      return NextResponse.json({
        ok: true,
        plan,
        whatsappUrl: buildWhatsAppLink(
          data.userPhone,
          `Namaste ${data.userName}! ${slotMsg} Total: ${formatINR(data.finalAmount)} for ${data.itemTitle}. Portal: ${BUSINESS.siteUrl}/portal`
        ),
      });
    }

    if (body.action === "update_installment" && body.billingPlanId && body.installmentId) {
      const planRef = db.collection("billing_plans").doc(body.billingPlanId);
      const snap = await planRef.get();
      if (!snap.exists) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
      const plan = snap.data() as BillingPlan;

      const updatedInstallments = plan.installments.map((inst) => {
        if (inst.id !== body.installmentId) return inst;
        return {
          ...inst,
          ...(body.dueDate ? { dueDate: body.dueDate } : {}),
          ...(typeof body.dueDateTime === "string" ? { dueDateTime: body.dueDateTime } : {}),
          ...(typeof body.lateFeeAmount === "number" ? { lateFeeAmount: Math.max(0, body.lateFeeAmount) } : {}),
          ...(typeof body.lateFeeWaived === "boolean" ? { lateFeeWaived: body.lateFeeWaived } : {}),
          ...(typeof body.lateFeeNotes === "string" ? { lateFeeNotes: body.lateFeeNotes } : {}),
        };
      });

      await planRef.update({
        installments: updatedInstallments,
        ...(body.lateFeePolicy ? { lateFeePolicy: body.lateFeePolicy } : {}),
        updatedAt: now,
      });

      return NextResponse.json({ ok: true, message: "Installment & penalty rules updated." });
    }

    if (body.action === "send_manual_reminder" && body.billingPlanId && body.installmentId) {
      const planSnap = await db.collection("billing_plans").doc(body.billingPlanId).get();
      if (!planSnap.exists) return NextResponse.json({ error: "Plan not found." }, { status: 404 });
      const plan = planSnap.data() as BillingPlan;
      const inst = plan.installments.find((i) => i.id === body.installmentId);
      if (!inst) return NextResponse.json({ error: "Installment not found." }, { status: 404 });

      const calc = calculateInstallmentLateFee(inst, plan.lateFeePolicy);
      await sendUserLifecycleEmail({
        to: plan.userEmail,
        subject: `Payment Reminder: ${inst.label} — ${BUSINESS.parentBrand}`,
        heading: calc.isOverdue ? "Overdue Installment Reminder" : "Upcoming Installment Reminder",
        greetingName: plan.userName,
        paragraphs: [
          `This is a reminder for your installment <strong>${inst.label}</strong> (${plan.itemTitle}).`,
          `<strong>Due Date:</strong> ${inst.dueDate}`,
          `<strong>Base Amount:</strong> ${formatINR(inst.amount)} | <strong>Late Fee:</strong> ${formatINR(calc.computedLateFee)} | <strong>Total Payable:</strong> ${formatINR(calc.totalPayable)}`,
        ],
        ctaLabel: "Submit Payment Proof",
        ctaUrl: `${BUSINESS.siteUrl}/portal`,
      }).catch(() => {});

      if (plan.userPhone) {
        await sendPaymentReminderWhatsApp({
          to: plan.userPhone,
          userName: plan.userName,
          installmentLabel: inst.label,
          dueLabel: inst.dueDate,
          baseAmountINR: inst.amount,
          lateFeeINR: calc.computedLateFee,
          totalPayableINR: calc.totalPayable,
        }).catch(() => {});
      }

      const waMsg = `Reminder from ${BUSINESS.parentBrand}: ${inst.label} (${plan.itemTitle}) due ${inst.dueDate}. Base: ${formatINR(inst.amount)} + Late Fee: ${formatINR(calc.computedLateFee)} = Total Payable: ${formatINR(calc.totalPayable)}. Login: ${BUSINESS.siteUrl}/portal`;

      return NextResponse.json({
        ok: true,
        whatsappUrl: buildWhatsAppLink(plan.userPhone, waMsg),
      });
    }

    return NextResponse.json({ error: "Unsupported admin onboarding action." }, { status: 400 });
  } catch (err) {
    console.error("[Admin Onboarding PATCH Error]", err);
    return NextResponse.json({ error: "Admin onboarding action failed." }, { status: 500 });
  }
}
