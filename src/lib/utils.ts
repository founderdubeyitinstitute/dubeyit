import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatINR(amount: number): string {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatDateIN(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(date.getTime())) return String(dateInput);
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function generateReceiptNumber(sequence: number, year?: number): string {
  const y = year ?? new Date().getFullYear();
  return `DIT-${y}-${String(sequence).padStart(4, "0")}`;
}

export function sanitizeText(input: string): string {
  return input
    .replace(/[<>]/g, "")
    .replace(/\u0000/g, "")
    .trim();
}

export function getRoleDashboardPath(role: string): string {
  switch (role) {
    case "admin":
      return "/portal/admin";
    case "student":
      return "/portal/student";
    case "client":
    case "hardware_buyer":
      return "/portal/client";
    case "employee":
      return "/portal/employee";
    case "partner":
      return "/portal/partner";
    default:
      return "/portal";
  }
}

export function isFirebaseClientConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID &&
      !process.env.NEXT_PUBLIC_FIREBASE_API_KEY.startsWith("your_")
  );
}
