import { NextResponse } from "next/server";
import { createPaymentOrderSchema } from "@/lib/validators";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { getRazorpayInstance, isRazorpayConfigured } from "@/lib/razorpay";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { getCoursesCMS, getStoreCMS } from "@/lib/site-content-server";
import { calculateInstallmentLateFee } from "@/lib/billing-math";
import type { BillingPlan } from "@/types";

/**
 * Shared server-side order creator for BOTH `/api/razorpay/create-order`
 * and `/api/payments/create-order`.
 *
 * STRICT PRICING ENFORCEMENT:
 * 1. Public orders default strictly to the FULL standard catalog price from Firestore CMS (or defaults).
 * 2. Custom discounted / partial / EMI amounts are allowed ONLY when tied to an active
 *    Admin-approved `billing_plans` document owned by the authenticated user's `uid`,
 *    and the requested amount matches an exact pending installment (or remaining balance).
 */
export async function handleCreateRazorpayOrder(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit({ key: `rzp-order:${ip}`, limit: 12, windowMs: 5 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: `Rate limit exceeded. Retry in ${limit.resetInSeconds}s.` },
      { status: 429 }
    );
  }

  try {
    const body = await request.json();
    const parsed = createPaymentOrderSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid order details" },
        { status: 400 }
      );
    }

    const input = parsed.data;
    const { db, configured } = getFirebaseAdmin();
    const decoded = await verifyServerSession(request);

    let verifiedAmount: number | null = null;
    let verifiedTotalFee: number | null = null;

    // CASE A: Admin-approved custom billing plan installment
    if (input.billingPlanId && input.installmentId) {
      let plan: BillingPlan | undefined;

      if (!configured || !db) {
        return NextResponse.json(
          { error: "Billing plans require Firebase Admin configuration." },
          { status: 503 }
        );
      }
      if (!decoded) {
        return NextResponse.json(
          { error: "Authentication required to pay an assigned billing plan." },
          { status: 401 }
        );
      }
      const planSnap = await db.collection("billing_plans").doc(input.billingPlanId).get();
      if (planSnap.exists) {
        plan = planSnap.data() as BillingPlan;
      }
      if (!plan || !plan.active) {
        return NextResponse.json({ error: "Active billing plan not found." }, { status: 404 });
      }
      if (plan.uid !== decoded.uid && decoded.role !== "admin") {
        return NextResponse.json(
          { error: "Forbidden: This billing plan belongs to another account." },
          { status: 403 }
        );
      }

      const installment = plan.installments.find((i) => i.id === input.installmentId);
      if (!installment || installment.status === "paid") {
        return NextResponse.json(
          { error: "Selected installment is invalid or already paid." },
          { status: 400 }
        );
      }

      const calc = calculateInstallmentLateFee(installment, plan.lateFeePolicy);
      if (input.amount !== installment.amount && input.amount !== calc.totalPayable) {
        return NextResponse.json(
          {
            error: `Amount mismatch. Expected exact payable of ₹${calc.totalPayable} (base ₹${installment.amount} + late fee ₹${calc.computedLateFee}).`,
          },
          { status: 400 }
        );
      }

      verifiedAmount = input.amount;
      verifiedTotalFee = plan.finalAmount;
    } else if (input.purposeType === "course_fee") {
      // CASE B: Public course enrollment — strictly full standard price
      const { courses } = await getCoursesCMS();
      const course = courses.find((c) => c.id === input.itemId || c.slug === input.itemId);
      if (!course) {
        return NextResponse.json({ error: "Course not found." }, { status: 404 });
      }
      if (input.amount !== course.standardFee) {
        return NextResponse.json(
          {
            error: `Public enrollment requires the full standard fee of ₹${course.standardFee}. Custom plans require Admin approval.`,
          },
          { status: 400 }
        );
      }
      verifiedAmount = course.standardFee;
      verifiedTotalFee = course.standardFee;
    } else if (input.purposeType === "store_order") {
      // CASE C: Public hardware store order — compute exact sum from catalog prices
      const { products } = await getStoreCMS();
      let computedTotal = 0;

      if (input.cartItems && input.cartItems.length > 0) {
        for (const item of input.cartItems) {
          const prod = products.find((p) => p.id === item.productId || p.slug === item.productId);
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
        }
      } else {
        const ids = input.itemId.split(",").map((s) => s.trim()).filter(Boolean);
        for (const id of ids) {
          const prod = products.find((p) => p.id === id || p.slug === id);
          if (!prod) {
            return NextResponse.json({ error: `Product not found: ${id}` }, { status: 400 });
          }
          computedTotal += prod.price;
        }
      }

      if (computedTotal <= 0 || input.amount !== computedTotal) {
        return NextResponse.json(
          {
            error: `Order total mismatch. Public checkout requires exact standard total of ₹${computedTotal}.`,
          },
          { status: 400 }
        );
      }

      verifiedAmount = computedTotal;
      verifiedTotalFee = computedTotal;
    } else {
      // CASE D: Service invoices cannot accept arbitrary public amounts without an Admin billing plan
      return NextResponse.json(
        {
          error: "Service invoices must be paid via an Admin-approved billing plan in your Client Portal.",
        },
        { status: 403 }
      );
    }

    const amountPaise = verifiedAmount * 100;

    if (!isRazorpayConfigured()) {
      return NextResponse.json({
        demoMode: true,
        orderId: `order_demo_${Date.now()}`,
        amountPaise,
        amount: verifiedAmount,
        totalFee: verifiedTotalFee,
        currency: "INR",
        message: "Razorpay keys not configured — returning verified demo order.",
      });
    }

    const razorpay = getRazorpayInstance();
    if (!razorpay) {
      return NextResponse.json({ error: "Razorpay initialization failed." }, { status: 500 });
    }

    const order = await razorpay.orders.create({
      amount: amountPaise,
      currency: "INR",
      receipt: `rcpt_${Date.now()}`,
      notes: {
        purposeType: input.purposeType,
        itemId: input.itemId.slice(0, 120),
        payerEmail: input.payerEmail,
        billingPlanId: input.billingPlanId || "",
        installmentId: input.installmentId || "",
        verifiedUid: decoded?.uid || "guest",
      },
    });

    return NextResponse.json({
      demoMode: false,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
      orderId: order.id,
      amountPaise: order.amount,
      amount: verifiedAmount,
      totalFee: verifiedTotalFee,
      currency: order.currency,
    });
  } catch (err) {
    console.error("[Razorpay Create Order Error]", err);
    return NextResponse.json({ error: "Could not create Razorpay order." }, { status: 500 });
  }
}
