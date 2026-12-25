import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { DEFAULT_REFERRAL_SETTINGS } from "@/data/referrals";
import type { CommissionType, ReferralSettings } from "@/types";

export function generateReferralCode(name: string): string {
  const clean = name
    .replace(/[^a-zA-Z]/g, "")
    .toUpperCase()
    .slice(0, 4)
    .padEnd(3, "X");
  const rand = Math.random().toString(36).slice(2, 5).toUpperCase();
  return `REF-${clean}${rand}`;
}

export async function getReferralSettings(): Promise<ReferralSettings> {
  try {
    const { db, configured } = getFirebaseAdmin();
    if (!configured || !db) return DEFAULT_REFERRAL_SETTINGS;
    const snap = await db.collection("referral_settings").doc("config").get();
    if (!snap.exists) return DEFAULT_REFERRAL_SETTINGS;
    return { ...DEFAULT_REFERRAL_SETTINGS, ...(snap.data() as Partial<ReferralSettings>) };
  } catch {
    return DEFAULT_REFERRAL_SETTINGS;
  }
}

export function calculateCommission(params: {
  settings: ReferralSettings;
  purposeType: "course_fee" | "store_order" | "service_invoice" | "inquiry" | "signup";
  itemId?: string;
  orderTotal: number;
}): { type: CommissionType; value: number; amount: number } {
  const { settings, purposeType, itemId, orderTotal } = params;
  const rule =
    (itemId && settings.itemRules.find((r) => r.itemId === itemId)) ||
    settings.itemRules.find((r) => r.itemId === purposeType) ||
    (purposeType === "service_invoice"
      ? settings.itemRules.find((r) => r.itemId === "services")
      : undefined);

  const type = rule?.type ?? settings.defaultCommissionType;
  const value = rule?.value ?? settings.defaultCommissionValue;
  const amount =
    type === "flat"
      ? Math.max(0, Math.round(value))
      : Math.max(0, Math.round((orderTotal * value) / 100));

  return { type, value, amount };
}

export function getReferralCodeFromCookie(request: Request): string | null {
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader
    .split(";")
    .map((p) => p.trim())
    .find((p) => p.startsWith("dit_ref="));
  if (!match) return null;
  const code = decodeURIComponent(match.slice(8)).trim().toUpperCase();
  return /^REF-[A-Z0-9]{3,12}$/.test(code) ? code : null;
}

/**
 * Records or updates a referral entry upon verified payment.
 * STRICT PAYOUT RULE: Moves to "eligible" ONLY when paidTotal >= orderTotal (100% paid).
 */
export async function recordReferralConversion(params: {
  referralCode?: string | null;
  referredUid?: string;
  referredName: string;
  referredEmail: string;
  referredPhone?: string;
  purposeType: "course_fee" | "store_order" | "service_invoice";
  itemId?: string;
  itemTitle: string;
  orderTotal: number;
  paidNow: number;
  receiptNumber: string;
}) {
  const code = params.referralCode?.trim().toUpperCase();
  if (!code || !/^REF-[A-Z0-9]{3,12}$/.test(code)) return;

  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) return;

  const partnerSnap = await db
    .collection("referral_partners")
    .where("referralCode", "==", code)
    .limit(1)
    .get();
  if (partnerSnap.empty) return;

  const partnerDoc = partnerSnap.docs[0];
  const partner = partnerDoc.data() as {
    uid: string;
    name: string;
    active?: boolean;
    pendingEarnings?: number;
    eligibleEarnings?: number;
  };
  if (partner.active === false) return;
  if (params.referredUid && params.referredUid === partner.uid) return; // block self-referral

  const settings = await getReferralSettings();
  if (!settings.programEnabled) return;

  const existingSnap = await db
    .collection("referrals")
    .where("partnerCode", "==", code)
    .where("referredEmail", "==", params.referredEmail)
    .where("itemTitle", "==", params.itemTitle)
    .limit(1)
    .get();

  const now = new Date().toISOString();

  if (!existingSnap.empty) {
    const refDoc = existingSnap.docs[0];
    const prev = refDoc.data() as { paidTotal?: number; orderTotal?: number; commissionAmount?: number; status?: string };
    const newPaidTotal = (prev.paidTotal || 0) + params.paidNow;
    const total = prev.orderTotal || params.orderTotal;
    const pct = total > 0 ? Math.min(100, Math.round((newPaidTotal / total) * 100)) : 0;
    const becomesEligible = pct >= 100 && prev.status === "pending";
    const nextStatus = pct >= 100 ? (prev.status === "paid" ? "paid" : "eligible") : "pending";

    await refDoc.ref.update({
      paidTotal: newPaidTotal,
      paymentPct: pct,
      status: nextStatus,
      receiptNumber: params.receiptNumber,
      updatedAt: now,
    });

    if (becomesEligible) {
      const amt = prev.commissionAmount || 0;
      await partnerDoc.ref.update({
        pendingEarnings: Math.max(0, (partner.pendingEarnings || 0) - amt),
        eligibleEarnings: (partner.eligibleEarnings || 0) + amt,
      });
    }
    return;
  }

  const comm = calculateCommission({
    settings,
    purposeType: params.purposeType,
    itemId: params.itemId,
    orderTotal: params.orderTotal,
  });
  const pct = params.orderTotal > 0 ? Math.min(100, Math.round((params.paidNow / params.orderTotal) * 100)) : 0;
  const status = pct >= 100 ? "eligible" : "pending";

  await db.collection("referrals").add({
    partnerUid: partner.uid,
    partnerCode: code,
    partnerName: partner.name,
    referredUid: params.referredUid || null,
    referredName: params.referredName,
    referredEmail: params.referredEmail,
    referredPhone: params.referredPhone || null,
    purposeType: params.purposeType,
    itemId: params.itemId || null,
    itemTitle: params.itemTitle,
    orderTotal: params.orderTotal,
    paidTotal: params.paidNow,
    paymentPct: pct,
    commissionType: comm.type,
    commissionValue: comm.value,
    commissionAmount: comm.amount,
    status,
    receiptNumber: params.receiptNumber,
    createdAt: now,
    updatedAt: now,
  });

  await partnerDoc.ref.update({
    totalLeads: (partnerDoc.data().totalLeads || 0) + 1,
    pendingEarnings: (partner.pendingEarnings || 0) + (status === "pending" ? comm.amount : 0),
    eligibleEarnings: (partner.eligibleEarnings || 0) + (status === "eligible" ? comm.amount : 0),
  });
}
