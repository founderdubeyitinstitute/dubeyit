import crypto from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import { BUSINESS } from "@/config/business";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { calculateInstallmentLateFee } from "@/lib/billing-math";
import { getPaymentConfig } from "@/lib/payment-config";
import { getOnboardingSettings } from "@/lib/auth-server";
import { getCoursesCMS, getStoreCMS } from "@/lib/site-content-server";
import {
  createCashfreeOrder,
  getCashfreeMode,
  isCashfreeConfigured,
  sanitizeCashfreePhone,
} from "@/lib/cashfree";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import type { AppUser, BillingPlan } from "@/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const cashfreeCreateOrderSchema = z.object({
  purpose: z.enum(["installment", "booking_fee", "catalog_order"]).default("installment"),
  purposeType: z.enum(["course_fee", "store_order", "service_invoice", "booking_fee"]).optional(),
  billingPlanId: z.string().max(120).optional(),
  installmentId: z.string().max(120).optional(),
  itemId: z.string().max(300).optional(),
  itemTitle: z.string().max(220).optional(),
  cartItems: z
    .array(
      z.object({
        productId: z.string().min(1).max(120),
        qty: z.number().int().min(1).max(100),
      })
    )
    .optional(),
  returnPath: z.string().max(240).optional(),
});

function resolveAppOrigin(request: Request): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, "");
  }

  const forwardedHost = request.headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || request.headers.get("host")?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();

  if (host) {
    const proto =
      forwardedProto || (host.includes("localhost") || host.startsWith("127.") ? "http" : "https");
    return `${proto}://${host}`.replace(/\/+$/, "");
  }

  return BUSINESS.siteUrl.replace(/\/+$/, "");
}

function resolveSafeReturnPath(rawPath: string | undefined, role: AppUser["role"]): string {
  if (rawPath && rawPath.startsWith("/") && !rawPath.startsWith("//")) {
    return rawPath.split("?")[0];
  }
  if (role === "student") return "/portal/student";
  if (role === "client" || role === "hardware_buyer") return "/portal/client";
  return "/portal";
}

/**
 * POST /api/payments/cashfree/create-order
 *
 * Authenticates the logged-in user and computes the authoritative pending amount
 * strictly from Firestore (NEVER trusts client-sent amounts).
 */
export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit({ key: `cf-order:${ip}`, limit: 15, windowMs: 5 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Retry in ${limit.resetInSeconds}s.` },
      { status: 429 }
    );
  }

  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json(
      { error: "Firebase Admin SDK is not configured." },
      { status: 503 }
    );
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json(
      { error: "Please sign in to create a Cashfree payment order." },
      { status: 401 }
    );
  }

  const paymentConfig = await getPaymentConfig();
  const modeAllowsCashfree =
    paymentConfig.activeMode === "CASHFREE" ||
    paymentConfig.activeMode === "UPI_AND_CASHFREE" ||
    paymentConfig.activeMode === "BOTH";

  if (!paymentConfig.cashfreeEnabled || !modeAllowsCashfree || !isCashfreeConfigured()) {
    return NextResponse.json(
      { error: "Online Cashfree checkout is currently disabled. Please pay via Direct UPI QR." },
      { status: 503 }
    );
  }

  try {
    const body = await request.json();
    const parsed = cashfreeCreateOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid Cashfree order request." },
        { status: 400 }
      );
    }

    const userSnap = await db.collection("users").doc(decoded.uid).get();
    if (!userSnap.exists) {
      return NextResponse.json({ error: "User profile not found." }, { status: 404 });
    }
    const user = userSnap.data() as AppUser;

    let exactBaseAmount = 0;
    let exactLateFee = 0;
    let exactTotalAmount = 0;
    let totalFee = 0;
    let itemTitle = "";
    let referenceId = "";
    let checkoutContext = "Dubey IT Fee";
    let purpose: "booking_fee" | "installment" = "installment";
    let purposeType: "course_fee" | "store_order" | "service_invoice" | "booking_fee" =
      "course_fee";

    if (parsed.data.purpose === "booking_fee") {
      const settings = await getOnboardingSettings();
      const roleKey = (user.requestedRole || user.role) as keyof typeof settings.bookingFees;
      const fee =
        typeof user.bookingFeeRequired === "number"
          ? user.bookingFeeRequired
          : settings.bookingFees[roleKey] ?? 0;

      if (fee <= 0) {
        return NextResponse.json(
          { error: "No booking fee is required for your account." },
          { status: 400 }
        );
      }
      if (user.bookingFeeStatus === "approved") {
        return NextResponse.json(
          { error: "Your booking fee has already been verified." },
          { status: 400 }
        );
      }

      exactBaseAmount = fee;
      exactTotalAmount = fee;
      totalFee = fee;
      purpose = "booking_fee";
      purposeType = "booking_fee";
      itemTitle = `Seat / Registration Booking Fee (${user.role.replace(/_/g, " ").toUpperCase()})`;
      checkoutContext = `Dubey IT Fee - Booking Fee`;
    } else if (parsed.data.purpose === "catalog_order") {
      if (parsed.data.purposeType === "course_fee" && parsed.data.itemId) {
        const { courses } = await getCoursesCMS();
        const course = courses.find(
          (c) => c.id === parsed.data.itemId || c.slug === parsed.data.itemId
        );
        if (!course) {
          return NextResponse.json({ error: "Course not found." }, { status: 404 });
        }
        exactBaseAmount = course.standardFee;
        exactTotalAmount = course.standardFee;
        totalFee = course.standardFee;
        purposeType = "course_fee";
        referenceId = course.id;
        itemTitle = course.title;
        checkoutContext = `Dubey IT Fee - ${course.shortTitle || course.title}`;
      } else if (parsed.data.purposeType === "store_order") {
        const { products } = await getStoreCMS();
        let computedTotal = 0;
        const names: string[] = [];

        if (parsed.data.cartItems && parsed.data.cartItems.length > 0) {
          for (const item of parsed.data.cartItems) {
            const prod = products.find(
              (p) => p.id === item.productId || p.slug === item.productId
            );
            if (!prod) {
              return NextResponse.json(
                { error: `Product not found: ${item.productId}` },
                { status: 400 }
              );
            }
            if (!prod.inStock) {
              return NextResponse.json(
                { error: `${prod.name} is currently out of stock.` },
                { status: 400 }
              );
            }
            computedTotal += prod.price * item.qty;
            names.push(`${prod.name} x${item.qty}`);
          }
        } else if (parsed.data.itemId) {
          const ids = parsed.data.itemId.split(",").map((s) => s.trim()).filter(Boolean);
          for (const id of ids) {
            const prod = products.find((p) => p.id === id || p.slug === id);
            if (!prod) {
              return NextResponse.json({ error: `Product not found: ${id}` }, { status: 400 });
            }
            if (!prod.inStock) {
              return NextResponse.json(
                { error: `${prod.name} is currently out of stock.` },
                { status: 400 }
              );
            }
            computedTotal += prod.price;
            names.push(prod.name);
          }
        }

        if (computedTotal <= 0) {
          return NextResponse.json(
            { error: "Unable to resolve valid store order total." },
            { status: 400 }
          );
        }

        exactBaseAmount = computedTotal;
        exactTotalAmount = computedTotal;
        totalFee = computedTotal;
        purposeType = "store_order";
        referenceId = parsed.data.itemId || "";
        itemTitle = names.join(", ").slice(0, 180) || "Hardware Store Order";
        checkoutContext = `Dubey IT Fee - Store Order`;
      } else {
        return NextResponse.json(
          { error: "Service invoices must be paid via an assigned billing plan in your portal." },
          { status: 403 }
        );
      }
    } else {
      if (!parsed.data.billingPlanId || !parsed.data.installmentId) {
        return NextResponse.json(
          { error: "billingPlanId and installmentId are required for installment checkout." },
          { status: 400 }
        );
      }

      const planSnap = await db.collection("billing_plans").doc(parsed.data.billingPlanId).get();
      if (!planSnap.exists) {
        return NextResponse.json({ error: "Billing plan not found." }, { status: 404 });
      }
      const plan = planSnap.data() as BillingPlan;
      if (!plan.active) {
        return NextResponse.json({ error: "Billing plan is inactive." }, { status: 400 });
      }
      if (plan.uid !== decoded.uid && decoded.role !== "admin") {
        return NextResponse.json(
          { error: "Forbidden: This billing plan belongs to another account." },
          { status: 403 }
        );
      }

      const inst = plan.installments.find((i) => i.id === parsed.data.installmentId);
      if (!inst) {
        return NextResponse.json({ error: "Installment not found." }, { status: 404 });
      }
      if (inst.status === "paid") {
        return NextResponse.json(
          { error: "This installment has already been paid." },
          { status: 400 }
        );
      }

      const calc = calculateInstallmentLateFee(inst, plan.lateFeePolicy);
      exactBaseAmount = inst.amount;
      exactLateFee = calc.computedLateFee;
      exactTotalAmount = calc.totalPayable;
      totalFee = plan.finalAmount;
      purposeType = plan.purposeType;
      referenceId = plan.itemId || plan.id;
      itemTitle = `${plan.itemTitle} — ${inst.label}`;
      checkoutContext = `Dubey IT Fee - ${plan.itemTitle} (${inst.label})`;
    }

    if (exactTotalAmount <= 0) {
      return NextResponse.json({ error: "Payable amount must be greater than ₹0." }, { status: 400 });
    }

    const shortId = crypto.randomBytes(3).toString("hex").toUpperCase();
    const orderId = `DIT_CF_${Date.now()}_${shortId}`;
    const appOrigin = resolveAppOrigin(request);
    const returnPath = resolveSafeReturnPath(parsed.data.returnPath, user.role);
    const returnUrl = `${appOrigin}${returnPath}?cf_order_id={order_id}`;
    const notifyUrl = `${appOrigin}/api/payments/cashfree/webhook`;
    const mode = getCashfreeMode();

    const cfOrder = await createCashfreeOrder({
      order_id: orderId,
      order_amount: Number(exactTotalAmount.toFixed(2)),
      order_currency: "INR",
      customer_details: {
        customer_id: decoded.uid.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 50) || "customer",
        customer_name: (user.displayName || "Dubey IT Customer").slice(0, 100),
        customer_email: (user.email || "guest@dubeyitgroup.in").slice(0, 100),
        customer_phone: sanitizeCashfreePhone(user.phone),
      },
      order_meta: {
        return_url: returnUrl,
        notify_url: notifyUrl,
      },
      order_note: itemTitle.slice(0, 200),
      order_tags: {
        checkout_context: checkoutContext.slice(0, 200),
      },
    });

    await db.collection("cashfree_orders").doc(orderId).set({
      orderId,
      userId: decoded.uid,
      purpose,
      purposeType,
      billingPlanId: parsed.data.billingPlanId || null,
      installmentId: parsed.data.installmentId || null,
      referenceId: referenceId || null,
      itemTitle,
      baseAmount: exactBaseAmount,
      lateFeeAmount: exactLateFee,
      expectedAmount: Number(exactTotalAmount.toFixed(2)),
      totalFee,
      paymentSessionId: cfOrder.payment_session_id,
      mode,
      payerName: user.displayName,
      payerEmail: user.email,
      payerPhone: user.phone || "",
      status: "CREATED",
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      ok: true,
      orderId,
      paymentSessionId: cfOrder.payment_session_id,
      mode,
      amount: exactTotalAmount,
      baseAmount: exactBaseAmount,
      lateFeeAmount: exactLateFee,
      itemTitle,
    });
  } catch (err) {
    console.error("[Cashfree Create Order Error]", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not initialize Cashfree order. Please try again or use Direct UPI.",
      },
      { status: 500 }
    );
  }
}
