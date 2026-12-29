import crypto from "crypto";
import Razorpay from "razorpay";

export function getRazorpayKeyId(): string | null {
  const key =
    process.env.RAZORPAY_KEY_ID?.trim() ||
    process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() ||
    "";
  if (!key || key.startsWith("your_") || key.includes("xxxx")) return null;
  return key;
}

export function getPublicRazorpayKeyId(): string | null {
  const key = process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID?.trim() || "";
  if (!key || key.startsWith("your_") || key.includes("xxxx")) return null;
  return key;
}

export function isRazorpayConfigured(): boolean {
  const keyId = getRazorpayKeyId();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim() || "";
  return Boolean(keyId && secret && !secret.startsWith("your_") && !secret.includes("xxxx"));
}

export function isRazorpayFrontendReady(): boolean {
  return Boolean(isRazorpayConfigured() && getPublicRazorpayKeyId());
}

export function getRazorpayInstance(): Razorpay | null {
  if (!isRazorpayConfigured()) return null;
  const keyId = getRazorpayKeyId();
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!keyId || !secret) return null;
  return new Razorpay({
    key_id: keyId,
    key_secret: secret,
  });
}

/**
 * Timing-safe HMAC-SHA256 verification of Razorpay Checkout payment signature.
 */
export function verifyRazorpayPaymentSignature(params: {
  orderId: string;
  paymentId: string;
  signature: string;
}): boolean {
  const secret = process.env.RAZORPAY_KEY_SECRET?.trim();
  if (!secret || !params.orderId || !params.paymentId || !params.signature) return false;

  const expected = crypto
    .createHmac("sha256", secret)
    .update(`${params.orderId}|${params.paymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(params.signature, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

/**
 * Timing-safe HMAC-SHA256 verification of Razorpay Webhook raw body.
 */
export function verifyRazorpayWebhookSignature(rawBody: string, signature: string): boolean {
  const secret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  if (!secret || !signature) return false;

  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(signature, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}
