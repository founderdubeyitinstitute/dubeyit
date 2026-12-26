import type { BillingInstallment, LateFeePolicy, OnboardingSettings } from "@/types";
import { BUSINESS } from "@/config/business";

export const DEFAULT_ONBOARDING_SETTINGS: OnboardingSettings = {
  bookingFees: {
    student: 2000,
    client: 1000,
    hardware_buyer: 500,
    employee: 0,
    partner: 0,
  },
  bankDetails: {
    accountName: BUSINESS.parentBrand,
    bankName: "Axis Bank",
    accountNumber: "",
    ifsc: "",
    upiId: "9987823257@axisbank",
    branch: "Thane West",
  },
  defaultLateFeePolicy: {
    enabled: true,
    type: "flat_per_day",
    value: 100,
    graceHours: 24,
    maxCap: 2000,
  },
};

export interface InstallmentDueCalculation {
  dueAtMs: number;
  isOverdue: boolean;
  overdueHours: number;
  overdueDays: number;
  computedLateFee: number;
  totalPayable: number;
}

export function getInstallmentDueTimestamp(inst: Pick<BillingInstallment, "dueDate" | "dueDateTime">): number {
  if (inst.dueDateTime) {
    const parsed = new Date(inst.dueDateTime).getTime();
    if (!Number.isNaN(parsed)) return parsed;
  }
  // Treat YYYY-MM-DD as end of day in IST (23:59:59+05:30) so an installment due today is NOT marked overdue today
  const fallback = new Date(`${inst.dueDate}T23:59:59+05:30`).getTime();
  return Number.isNaN(fallback) ? Date.now() : fallback;
}

export function calculateInstallmentLateFee(
  inst: BillingInstallment,
  policy?: LateFeePolicy,
  nowMs: number = Date.now()
): InstallmentDueCalculation {
  const dueAtMs = getInstallmentDueTimestamp(inst);
  if (inst.status === "paid") {
    return {
      dueAtMs,
      isOverdue: false,
      overdueHours: 0,
      overdueDays: 0,
      computedLateFee: 0,
      totalPayable: inst.amount,
    };
  }

  const diffMs = nowMs - dueAtMs;
  const overdueHours = diffMs > 0 ? Math.floor(diffMs / (1000 * 60 * 60)) : 0;
  const overdueDays = diffMs > 0 ? Math.ceil(diffMs / (1000 * 60 * 60 * 24)) : 0;
  const isOverdue = diffMs > 0;

  if (inst.lateFeeWaived) {
    return {
      dueAtMs,
      isOverdue,
      overdueHours,
      overdueDays,
      computedLateFee: 0,
      totalPayable: inst.amount,
    };
  }

  // Respect explicit Admin manual late fee override when set (> 0 or explicitly numeric)
  if (typeof inst.lateFeeAmount === "number" && inst.lateFeeAmount >= 0) {
    return {
      dueAtMs,
      isOverdue,
      overdueHours,
      overdueDays,
      computedLateFee: inst.lateFeeAmount,
      totalPayable: inst.amount + inst.lateFeeAmount,
    };
  }

  const activePolicy = policy || DEFAULT_ONBOARDING_SETTINGS.defaultLateFeePolicy;
  if (!activePolicy.enabled || !isOverdue || overdueHours <= activePolicy.graceHours) {
    return {
      dueAtMs,
      isOverdue,
      overdueHours,
      overdueDays,
      computedLateFee: 0,
      totalPayable: inst.amount,
    };
  }

  let fee = 0;
  if (activePolicy.type === "flat_once") {
    fee = activePolicy.value;
  } else if (activePolicy.type === "flat_per_day") {
    const billableDays = Math.max(1, Math.ceil((overdueHours - activePolicy.graceHours) / 24));
    fee = billableDays * activePolicy.value;
  } else if (activePolicy.type === "percent_per_day") {
    const billableDays = Math.max(1, Math.ceil((overdueHours - activePolicy.graceHours) / 24));
    fee = Math.round(((inst.amount * activePolicy.value) / 100) * billableDays);
  }

  if (activePolicy.maxCap > 0) {
    fee = Math.min(fee, activePolicy.maxCap);
  }

  return {
    dueAtMs,
    isOverdue,
    overdueHours,
    overdueDays,
    computedLateFee: Math.max(0, Math.round(fee)),
    totalPayable: inst.amount + Math.max(0, Math.round(fee)),
  };
}
