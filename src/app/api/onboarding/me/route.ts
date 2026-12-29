import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { getOnboardingSettings, isFounderAdminEmail, syncFounderAdminIfMatch } from "@/lib/auth-server";
import { getPublicPaymentConfig } from "@/lib/payment-config";
import type {
  AppUser,
  AttendanceLog,
  BillingPlan,
  ClientOrderProject,
  PaymentProofSubmission,
  PaymentRecord,
  UserVaultDocument,
} from "@/types";

export async function GET(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({
      configured: false,
      user: null,
      settings: await getOnboardingSettings(),
      paymentConfig: await getPublicPaymentConfig(),
      billingPlans: [],
      payments: [],
      paymentProofs: [],
      documents: [],
      attendanceLogs: [],
      projects: [],
    });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const isAdmin = decoded.role === "admin" || isFounderAdminEmail(decoded.email);
    if (isAdmin) {
      await syncFounderAdminIfMatch({
        uid: decoded.uid,
        email: decoded.email,
        displayName: decoded.name as string | undefined,
      });
    }

    const [
      userSnap,
      settings,
      paymentConfig,
      plansSnap,
      paymentsSnap,
      proofsSnap,
      docsSnap,
      attSnap,
      projectsSnap,
    ] = await Promise.all([
      db.collection("users").doc(decoded.uid).get(),
      getOnboardingSettings(),
      getPublicPaymentConfig(),
      db.collection("billing_plans").where("uid", "==", decoded.uid).get(),
      db.collection("payments").where("uid", "==", decoded.uid).get(),
      db.collection("payment_proofs").where("uid", "==", decoded.uid).get(),
      db.collection("documents").where("uid", "==", decoded.uid).get(),
      db.collection("attendance_logs").where("studentUid", "==", decoded.uid).get(),
      db.collection("projects").where("clientUid", "==", decoded.uid).get(),
    ]);

    const userData: AppUser = userSnap.exists
      ? (userSnap.data() as AppUser)
      : {
          uid: decoded.uid,
          email: decoded.email || "",
          displayName: (decoded.name as string) || decoded.email || "Member",
          role: isAdmin ? "admin" : ((decoded.role as AppUser["role"]) || "student"),
          onboardingStatus: isAdmin ? "active_confirmed" : "registered_pending_approval",
          active: true,
          createdAt: new Date().toISOString(),
        };

    const billingPlans = plansSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<BillingPlan, "id">) }))
      .filter((p) => p.active !== false);

    const payments = paymentsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentRecord, "id">) }))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

    const paymentProofs = proofsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<PaymentProofSubmission, "id">) }))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

    const documents = docsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<UserVaultDocument, "id">) }))
      .sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));

    const attendanceLogs = attSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<AttendanceLog, "id">) }))
      .sort((a, b) => (b.sessionDate || "").localeCompare(a.sessionDate || ""));

    const projects = projectsSnap.docs
      .map((d) => ({ id: d.id, ...(d.data() as Omit<ClientOrderProject, "id">) }))
      .sort((a, b) => (b.updatedAt || "").localeCompare(a.updatedAt || ""));

    return NextResponse.json({
      configured: true,
      user: {
        ...userData,
        role: isAdmin ? "admin" : userData.role,
        onboardingStatus: isAdmin ? "active_confirmed" : userData.onboardingStatus || "registered_pending_approval",
      },
      settings,
      paymentConfig,
      billingPlans,
      payments,
      paymentProofs,
      documents,
      attendanceLogs,
      projects,
    });
  } catch (err) {
    console.error("[Onboarding Me GET Error]", err);
    return NextResponse.json({ error: "Failed to load user workspace data." }, { status: 500 });
  }
}
