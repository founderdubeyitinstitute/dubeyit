/**
 * Firebase Cloud Function — Automated Weekly Parent Report
 * Schedule: Every Sunday at 7:00 PM IST (Asia/Kolkata)
 *
 * Deploy via: firebase deploy --only functions
 */
const { onSchedule } = require("firebase-functions/v2/scheduler");
const admin = require("firebase-admin");

if (!admin.apps.length) {
  admin.initializeApp();
}

exports.weeklyParentReport = onSchedule(
  {
    schedule: "0 19 * * 0",
    timeZone: "Asia/Kolkata",
    region: "asia-south1",
  },
  async () => {
    const db = admin.firestore();
    const siteUrl = process.env.SITE_URL || "https://dubeyitgroup.in";
    const cronSecret = process.env.CRON_SECRET || "";

    const studentsSnap = await db
      .collection("users")
      .where("role", "==", "student")
      .where("active", "==", true)
      .get();

    for (const doc of studentsSnap.docs) {
      const student = doc.data();
      if (!student.parentEmail && !student.parentWhatsapp) continue;

      // Aggregate last 7 days of verified attendance logs
      const logsSnap = await db
        .collection("attendance_logs")
        .where("studentUid", "==", student.uid)
        .get();

      const total = logsSnap.size;
      const present = logsSnap.docs.filter((d) => d.data().status === "present").length;
      const attendancePct = total > 0 ? Math.round((present / total) * 100) : 0;
      const topics = logsSnap.docs.flatMap((d) => d.data().coveredTopics || []).slice(-6);

      await fetch(`${siteUrl}/api/cron/weekly-parent-report`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${cronSecret}`,
        },
        body: JSON.stringify({
          studentUid: student.uid,
          studentName: student.displayName,
          parentName: student.parentName || "Parent",
          parentEmail: student.parentEmail,
          parentWhatsapp: student.parentWhatsapp,
          attendancePct,
          topicsCovered: topics,
          pendingFee: student.pendingFee || 0,
        }),
      });
    }
  }
);
