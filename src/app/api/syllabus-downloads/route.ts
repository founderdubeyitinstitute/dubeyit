import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { DEMO_SYLLABUS_DOWNLOADS } from "@/data/demo-portal";
import type { SyllabusDownloadLead } from "@/types";

export async function GET(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({ downloads: DEMO_SYLLABUS_DOWNLOADS, demoMode: true });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    const snap = await db
      .collection("syllabus_downloads")
      .orderBy("timestamp", "desc")
      .limit(200)
      .get();
    const downloads = snap.docs.map((doc) => ({
      id: doc.id,
      ...(doc.data() as Omit<SyllabusDownloadLead, "id">),
    }));
    return NextResponse.json({ downloads, demoMode: false });
  } catch (err) {
    console.error("[Syllabus Downloads GET Error]", err);
    return NextResponse.json({ error: "Failed to fetch syllabus download leads." }, { status: 500 });
  }
}
