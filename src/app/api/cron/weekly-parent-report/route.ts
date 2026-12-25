import { NextResponse } from "next/server";
import { weeklyReportTriggerSchema } from "@/lib/validators";
import { sendWeeklyParentReportEmail } from "@/lib/email";
import { sendWeeklyParentWhatsApp } from "@/lib/whatsapp";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";

export async function POST(request: Request) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = request.headers.get("authorization");
  const isCronAuthorized = Boolean(cronSecret && authHeader === `Bearer ${cronSecret}`);

  const { configured } = getFirebaseAdmin();
  if (configured && !isCronAuthorized) {
    const decoded = await verifyServerSession(request);
    if (!decoded || decoded.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  try {
    const body = await request.json();
    const parsed = weeklyReportTriggerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid report payload" }, { status: 400 });
    }

    const d = parsed.data;
    const studentName = d.studentName || "Student";
    const parentName = d.parentName || "Parent";
    const parentEmail = d.parentEmail || "parent@example.com";
    const parentWhatsapp = d.parentWhatsapp || "+919987823257";
    const attendancePct = d.attendancePct ?? 0;
    const topicsCovered = d.topicsCovered || [];
    const pendingFee = d.pendingFee ?? 0;

    const [emailResult, waResult] = await Promise.all([
      sendWeeklyParentReportEmail({
        parentEmail,
        parentName,
        studentName,
        courseTitle: d.courseTitle || "Dubey IT Institute Program",
        attendancePct,
        topicsCovered,
        pendingFee,
      }),
      sendWeeklyParentWhatsApp({
        parentWhatsapp,
        parentName,
        studentName,
        attendancePct,
        topicsSummary: topicsCovered.join(", "),
        pendingFeeINR: pendingFee,
      }),
    ]);

    return NextResponse.json({
      ok: true,
      emailMode: emailResult.mode,
      whatsappMode: waResult.mode,
      message: `Email (${emailResult.mode}) & WhatsApp (${waResult.mode}) processed for ${parentName}.`,
    });
  } catch (err) {
    console.error("[Weekly Report Error]", err);
    return NextResponse.json({ error: "Report dispatch failed" }, { status: 500 });
  }
}
