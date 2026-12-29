import crypto from "crypto";

export const CASHFREE_API_VERSION = "2025-01-01";

export type CashfreeEnvMode = "sandbox" | "production";

export interface CashfreeOrderRequest {
  order_id: string;
  order_amount: number;
  order_currency?: "INR";
  customer_details: {
    customer_id: string;
    customer_name?: string;
    customer_email?: string;
    customer_phone: string;
  };
  order_meta?: {
    return_url?: string;
    notify_url?: string;
    payment_methods?: string;
  };
  order_note?: string;
  order_tags?: Record<string, string>;
}

export interface CashfreeOrderResponse {
  cf_order_id?: string | number;
  order_id: string;
  entity?: string;
  order_currency: string;
  order_amount: number;
  order_status: "ACTIVE" | "PAID" | "EXPIRED" | "TERMINATED" | "TERMINATION_REQUESTED" | string;
  payment_session_id: string;
  order_expiry_time?: string;
  order_note?: string;
  created_at?: string;
  order_meta?: {
    return_url?: string | null;
    notify_url?: string | null;
    payment_methods?: string | null;
  };
  order_tags?: Record<string, string> | null;
}

export interface CashfreePaymentEntity {
  cf_payment_id?: string | number;
  order_id?: string;
  entity?: string;
  payment_currency?: string;
  payment_amount?: number;
  payment_time?: string;
  payment_completion_time?: string;
  payment_status?: "SUCCESS" | "NOT_ATTEMPTED" | "FAILED" | "USER_DROPPED" | "VOID" | "CANCELLED" | "PENDING" | string;
  payment_message?: string;
  bank_reference?: string | null;
  auth_id?: string | null;
  payment_group?: string | null;
  payment_method?: Record<string, unknown> | null;
}

function getClientId(): string | null {
  const val = process.env.CASHFREE_CLIENT_ID?.trim() || "";
  if (!val || val.startsWith("your_") || val.includes("xxxx")) return null;
  return val;
}

function getClientSecret(): string | null {
  const val = process.env.CASHFREE_CLIENT_SECRET?.trim() || "";
  if (!val || val.startsWith("your_") || val.includes("xxxx")) return null;
  return val;
}

export function getCashfreeMode(): CashfreeEnvMode {
  return process.env.CASHFREE_ENV?.trim().toLowerCase() === "production"
    ? "production"
    : "sandbox";
}

export function getCashfreeBaseUrl(): string {
  return getCashfreeMode() === "production"
    ? "https://api.cashfree.com/pg"
    : "https://sandbox.cashfree.com/pg";
}

export function isCashfreeConfigured(): boolean {
  return Boolean(getClientId() && getClientSecret());
}

/**
 * Cashfree PG v2025-01-01 requires a valid 10-digit Indian mobile number (or +91 format).
 */
export function sanitizeCashfreePhone(phone?: string | null): string {
  const digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 10 && /^[6-9]/.test(digits)) {
    return digits;
  }
  if (digits.length === 12 && digits.startsWith("91") && /^[6-9]/.test(digits.slice(2))) {
    return digits.slice(2);
  }
  if (digits.length > 10) {
    const tail = digits.slice(-10);
    if (/^[6-9]/.test(tail)) return tail;
    return tail;
  }
  return "9999999999";
}

function getCashfreeHeaders(): Record<string, string> {
  const clientId = getClientId();
  const clientSecret = getClientSecret();
  if (!clientId || !clientSecret) {
    throw new Error("Cashfree PG environment credentials are not configured.");
  }
  return {
    "Content-Type": "application/json",
    Accept: "application/json",
    "x-client-id": clientId,
    "x-client-secret": clientSecret,
    "x-api-version": CASHFREE_API_VERSION,
  };
}

async function parseCashfreeError(response: Response): Promise<string> {
  try {
    const data = (await response.json()) as {
      message?: string;
      code?: string;
      type?: string;
    };
    return data.message || data.code || `Cashfree API error (HTTP ${response.status})`;
  } catch {
    return `Cashfree API error (HTTP ${response.status})`;
  }
}

export async function createCashfreeOrder(
  payload: CashfreeOrderRequest
): Promise<CashfreeOrderResponse> {
  const res = await fetch(`${getCashfreeBaseUrl()}/orders`, {
    method: "POST",
    headers: getCashfreeHeaders(),
    body: JSON.stringify({
      ...payload,
      order_currency: payload.order_currency || "INR",
    }),
    cache: "no-store",
  });

  if (!res.ok) {
    const message = await parseCashfreeError(res);
    throw new Error(message);
  }

  return (await res.json()) as CashfreeOrderResponse;
}

export async function getCashfreeOrder(orderId: string): Promise<CashfreeOrderResponse> {
  const res = await fetch(
    `${getCashfreeBaseUrl()}/orders/${encodeURIComponent(orderId)}`,
    {
      method: "GET",
      headers: getCashfreeHeaders(),
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const message = await parseCashfreeError(res);
    throw new Error(message);
  }

  return (await res.json()) as CashfreeOrderResponse;
}

export async function getCashfreeOrderPayments(
  orderId: string
): Promise<CashfreePaymentEntity[]> {
  const res = await fetch(
    `${getCashfreeBaseUrl()}/orders/${encodeURIComponent(orderId)}/payments`,
    {
      method: "GET",
      headers: getCashfreeHeaders(),
      cache: "no-store",
    }
  );

  if (!res.ok) {
    const message = await parseCashfreeError(res);
    throw new Error(message);
  }

  const data = await res.json();
  return Array.isArray(data) ? (data as CashfreePaymentEntity[]) : [];
}

/**
 * Timing-safe HMAC-SHA256 verification of Cashfree PG Webhook signature:
 * Base64(HMAC-SHA256(CASHFREE_CLIENT_SECRET, timestamp + rawBody))
 */
export function verifyCashfreeWebhookSignature(
  rawBody: string,
  timestamp: string,
  signature: string
): boolean {
  const secret = getClientSecret();
  if (!secret || !timestamp || !signature) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(timestamp + rawBody)
    .digest("base64");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signature.trim(), "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
