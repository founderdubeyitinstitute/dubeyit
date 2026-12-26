import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { calculateInstallmentLateFee } from "@/lib/billing-math";
import { sendUserLifecycleEmail } from "@/lib/email";
import { sendPaymentReminderWhatsApp } from "@/lib/whatsapp";
import { BUSINESS } from "@/config/business";
import { formatINR } from "@/lib/utils";
import type { BillingPlan } from "@/types";

function getReminderKey(hoursUntilDue: number): string | null {
  // Upcoming thresholds (triggered once when entering window)
  if (hoursUntilDue > 0) {
    if (hoursUntilDue <= 1.2) return "1h_before";
    if (hoursUntilDue <= 2.3) return "2h_before";
    if (hoursUntilDue <= 12.5) return "12h_before";
    if (hoursUntilDue <= 25) return "1d_before";
    if (hoursUntilDue <= 49) return "2d_before";
    if (hoursUntilDue <= 169) return "7d_before";
    return null;
  }

  // On-time & Post-due / Overdue escalating schedule
  const hoursOverdue = Math.abs(hoursUntilDue);
  if (hoursOverdue <= 2) return "on_time";
  if (hoursOverdue >= 24 && hoursOverdue < 72) return "overdue_24h";
  if (hoursOverdue >= 72 && hoursOverdue < 168) return "overdue_3d";
  if (hoursOverdue >= 168) {
    const weekNumber = Math.floor(hoursOverdue / 168);
    return weekNumber <= 1 ? "overdue_7d" : `overdue_w${weekNumber}`;
  }
  return null;
}

const REMINDER_LABELS: Record<string, string> = {
  "7d_before": "Due in 7 days",
  "2d_before": "Due in 2 days",
  "1d_before": "Due tomorrow",
  "12h_before": "Due in 12 hours",
  "2h_before": "Due in 2 hours",
  "1h_before": "Due in 1 hour",
  on_time: "Due today",
  overdue_24h: "Overdue by 24 hours",
  overdue_3d: "Overdue by 3 days",
  overdue_7d: "Overdue by 7 days",
};

async function runPaymentReminders(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const { searchParams } = new URL(request.url);
  const querySecret = searchParams.get("secret");

  const secretOk = Boolean(
    cronSecret && (authHeader === `Bearer ${cronSecret}` || querySecret === cronSecret)
  );

  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ ok: true, processed: 0, sent: 0, configured: false });
  }

  if (!secretOk) {
    const decoded = await verifyServerSession(request);
    if (!decoded || decoded.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized: Invalid CRON_SECRET or role." }, { status: 401 });
    }
  }

  try {
    const nowMs = Date.now();
    const nowIso = new Date(nowMs).toISOString();
    const snap = await db.collection("billing_plans").where("active", "==", true).get();

    let checked = 0;
    let sentCount = 0;
    const sentDetails: Array<{ uid: string; installment: string; key: string; totalPayable: number }> = [];

    for (const docSnap of snap.docs) {
      const plan = { id: docSnap.id, ...(docSnap.data() as Omit<BillingPlan, "id">) };
      let planModified = false;

      const nextInstallments = await Promise.all(
        plan.installments.map(async (inst) => {
          if (inst.status === "paid") return inst;
          checked += 1;

          const calc = calculateInstallmentLateFee(inst, plan.lateFeePolicy, nowMs);
          const hoursUntilDue = (calc.dueAtMs - nowMs) / (1000 * 60 * 60);
          const key = getReminderKey(hoursUntilDue);
          const alreadySent = inst.remindersSent || [];

          if (!key || alreadySent.includes(key)) {
            return inst;
          }

          const label = REMINDER_LABELS[key] || `Overdue (${calc.overdueDays} days)`;
          const isOverdue = hoursUntilDue < 0;

          await sendUserLifecycleEmail({
            to: plan.userEmail,
            subject: `[${isOverdue ? "OVERDUE" : "REMINDER"}] ${inst.label} (${label}) — ${BUSINESS.parentBrand}`,
            heading: isOverdue ? `Overdue Payment Alert · ${label}` : `Upcoming Payment Reminder · ${label}`,
            greetingName: plan.userName,
            paragraphs: [
              `Your installment <strong>${inst.label}</strong> for <strong>${plan.itemTitle}</strong> is <strong>${label}</strong>.`,
              `<strong>Base Installment:</strong> ${formatINR(inst.amount)}<br/><strong>Late Fee / Penalty:</strong> ${formatINR(calc.computedLateFee)}<br/><strong>Total Payable:</strong> <strong>${formatINR(calc.totalPayable)}</strong>`,
              `Please log in to your Dubey IT Portal to complete payment via UPI/Bank/Razorpay (or select Cash if paying in person) and upload proof.`,
            ],
            ctaLabel: "Pay / Submit Proof Now",
            ctaUrl: `${BUSINESS.siteUrl}/portal`,
          }).catch((e) => console.error("[Reminder Email Error]", e));

          if (plan.userPhone) {
            await sendPaymentReminderWhatsApp({
              to: plan.userPhone,
              userName: plan.userName,
              installmentLabel: inst.label,
              dueLabel: `${inst.dueDate} (${label})`,
              baseAmountINR: inst.amount,
              lateFeeINR: calc.computedLateFee,
              totalPayableINR: calc.totalPayable,
            }).catch((e) => console.error("[Reminder WA Error]", e));
          }

          planModified = true;
          sentCount += 1;
          sentDetails.push({
            uid: plan.uid,
            installment: inst.label,
            key,
            totalPayable: calc.totalPayable,
          });

          return {
            ...inst,
            remindersSent: [...alreadySent, key],
            lastReminderAt: nowIso,
          };
        })
      );

      if (planModified) {
        await docSnap.ref.update({
          installments: nextInstallments,
          updatedAt: nowIso,
        });
      }
    }

    return NextResponse.json({
      ok: true,
      checked,
      sent: sentCount,
      sentDetails,
      executedAt: nowIso,
    });
  } catch (err) {
    console.error("[Payment Reminders Cron Error]", err);
    return NextResponse.json({ error: "Payment reminder cron failed." }, { status: 500 });
  }
}

export async function GET(request: Request) {
  return runPaymentReminders(request);
}

export async function POST(request: Request) {
  return runPaymentReminders(request);
}
