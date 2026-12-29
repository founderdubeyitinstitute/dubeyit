import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { getOnboardingSettings } from "@/lib/auth-server";
import { checkDuplicateUtr } from "@/lib/payment-config";
import { paymentModeSchema, upiAppNameSchema } from "@/lib/validators";
import { sendAdminAlertEmail } from "@/lib/email";
import { sanitizeText } from "@/lib/utils";
import type { AppUser, PaymentProofSubmission } from "@/types";

export async function POST(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ error: "Firebase Admin SDK not configured." }, { status: 503 });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = (await request.json()) as {
      kycData?: Record<string, unknown>;
      bookingPayment?: {
        paymentMode: string;
        paymentApp?: string;
        transactionId?: string;
        screenshotUrl?: string;
        paidAt?: string;
        remarks?: string;
      };
    };

    const userRef = db.collection("users").doc(decoded.uid);
    const snap = await userRef.get();
    if (!snap.exists) {
      return NextResponse.json({ error: "User profile not found." }, { status: 404 });
    }
    const user = snap.data() as AppUser;
    if (user.onboardingStatus !== "approved_fill_kyc" && user.onboardingStatus !== "kyc_submitted") {
      return NextResponse.json(
        { error: "KYC form is only available after Admin approves your registration." },
        { status: 403 }
      );
    }

    if (!body.kycData || typeof body.kycData !== "object") {
      return NextResponse.json({ error: "KYC form data is required." }, { status: 400 });
    }

    if (!body.kycData.declarationAccepted) {
      return NextResponse.json(
        { error: "Please accept the terms & declaration checkbox before submitting." },
        { status: 400 }
      );
    }

    // Enforce compulsory KYC uploads UNLESS Admin approved a document waiver (kycDocsOptional === true)
    if (user.kycDocsOptional !== true) {
      const uploadedDocs = ((body.kycData.documents || {}) as Record<string, string>);
      const requiredKeys: Record<string, string[]> = {
        student: ["passportPhotoUrl", "aadhaarFrontUrl", "aadhaarBackUrl", "marksheetOrIdUrl"],
        client: ["companyProofUrl"],
        hardware_buyer: ["idProofUrl"],
        employee: ["aadhaarFrontUrl", "panCardUrl", "resumeUrl", "qualificationCertUrl"],
        partner: ["idProofUrl"],
      };
      const needed = requiredKeys[user.role] || [];
      const missing = needed.filter((k) => !uploadedDocs[k] || !String(uploadedDocs[k]).trim());
      if (missing.length > 0) {
        return NextResponse.json(
          {
            error:
              "Please upload all compulsory KYC documents, OR submit a Document Waiver Request so Admin can make uploads optional for your account.",
          },
          { status: 400 }
        );
      }
    }

    const settings = await getOnboardingSettings();
    const roleKey = (user.requestedRole || user.role) as keyof typeof settings.bookingFees;
    const feeRequired =
      typeof user.bookingFeeRequired === "number"
        ? user.bookingFeeRequired
        : settings.bookingFees[roleKey] ?? 0;

    const now = new Date().toISOString();
    let bookingProofId: string | undefined;

    if (feeRequired > 0) {
      const bp = body.bookingPayment;
      const modeParsed = paymentModeSchema.safeParse(bp?.paymentMode);
      if (!bp || !modeParsed.success) {
        return NextResponse.json(
          {
            error: `Booking fee of INR ${feeRequired.toLocaleString("en-IN")} is required before submitting KYC. Select Cash or Online/UPI.`,
          },
          { status: 400 }
        );
      }

      const mode = modeParsed.data;
      const appParsed = upiAppNameSchema.safeParse(bp.paymentApp);
      const txnId = sanitizeText(bp.transactionId || "").trim();
      const screenshotUrl = (bp.screenshotUrl || "").trim();

      if (mode !== "cash" && mode !== "razorpay") {
        if (!/^\d{12}$/.test(txnId)) {
          return NextResponse.json(
            {
              error:
                "Please enter the exact 12-digit UTR / Transaction Reference Number for UPI/bank booking fee payments (or choose Cash).",
            },
            { status: 400 }
          );
        }
        const dup = await checkDuplicateUtr(txnId);
        if (dup.duplicate) {
          return NextResponse.json(
            {
              error:
                "This 12-digit UTR number has already been used. Duplicate UTR reuse is not allowed.",
            },
            { status: 409 }
          );
        }
      }

      const proofDocRef = db.collection("payment_proofs").doc();
      bookingProofId = proofDocRef.id;
      const proof: PaymentProofSubmission = {
        id: proofDocRef.id,
        uid: decoded.uid,
        userName: user.displayName,
        userEmail: user.email,
        userPhone:
          String((body.kycData.mobile || body.kycData.whatsapp || user.phone || "")).trim() || undefined,
        userRole: user.role,
        purpose: "booking_fee",
        itemTitle: `Seat / Registration Booking Fee (${user.role.replace("_", " ").toUpperCase()})`,
        baseAmount: feeRequired,
        lateFeeAmount: 0,
        totalAmount: feeRequired,
        paymentMode: mode,
        paymentApp: appParsed.success ? appParsed.data : undefined,
        transactionId: txnId || undefined,
        screenshotUrl: screenshotUrl || undefined,
        paidAt: bp.paidAt || now,
        remarks: sanitizeText(bp.remarks || (mode === "cash" ? "Cash payment — pending Admin approval" : "")),
        status: "pending",
        verificationStatus: "PENDING",
        createdAt: now,
      };
      await proofDocRef.set(proof);
    }

    const updatedPhone = String(body.kycData.mobile || body.kycData.whatsapp || user.phone || "").trim();
    const updatedName = String(
      body.kycData.fullName ||
        body.kycData.contactPersonName ||
        body.kycData.fullNameOrInstitution ||
        user.displayName
    ).trim();

    await userRef.update({
      displayName: updatedName || user.displayName,
      phone: updatedPhone || user.phone || "",
      kycData: body.kycData,
      kycSubmittedAt: now,
      onboardingStatus: "kyc_submitted",
      bookingFeeRequired: feeRequired,
      bookingFeeProofId: bookingProofId || null,
      bookingFeeStatus: feeRequired > 0 ? "pending" : "not_required",
      ...(user.role === "student" && body.kycData.guardianName
        ? {
            parentName: String(body.kycData.guardianName),
            parentWhatsapp: String(body.kycData.guardianPhone || ""),
          }
        : {}),
    });

    await sendAdminAlertEmail({
      subject: `[KYC SUBMITTED] ${updatedName} (${user.role.toUpperCase()})`,
      heading: "New KYC & Booking Fee Submitted — Review Required",
      lines: [
        `<strong>Name:</strong> ${updatedName}`,
        `<strong>Email:</strong> ${user.email}`,
        `<strong>Role:</strong> ${user.role.replace("_", " ").toUpperCase()}`,
        feeRequired > 0
          ? `<strong>Booking Fee:</strong> INR ${feeRequired.toLocaleString("en-IN")} (${body.bookingPayment?.paymentMode?.toUpperCase()} — Pending Verification)`
          : `<strong>Booking Fee:</strong> Waived / ₹0`,
        `Inspect documents & assign the custom payment plan inside Admin Command Center → Onboarding Queue.`,
      ],
    }).catch((e) => console.error("[KYC Submitted Email Error]", e));

    return NextResponse.json({
      ok: true,
      onboardingStatus: "kyc_submitted",
      bookingFeeProofId: bookingProofId,
      message: "KYC submitted successfully! Admin will verify your details and assign your schedule.",
    });
  } catch (err) {
    console.error("[Onboarding KYC POST Error]", err);
    return NextResponse.json({ error: "Failed to submit KYC form." }, { status: 500 });
  }
}
