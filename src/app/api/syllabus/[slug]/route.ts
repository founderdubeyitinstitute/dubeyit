import React from "react";
import { NextResponse } from "next/server";
import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import { SyllabusPdfDocument } from "@/lib/pdf-templates";
import { SEEDED_COURSES } from "@/data/courses";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { getCoursesCMS } from "@/lib/site-content-server";
import type { Course } from "@/types";

export const runtime = "nodejs";

function parseDemoCookie(request: Request): { uid: string; email: string; name?: string; phone?: string } | null {
  const cookieName = process.env.SESSION_COOKIE_NAME || "dit_session";
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));
  if (!match) return null;
  const raw = decodeURIComponent(match.slice(cookieName.length + 1));
  if (!raw.startsWith("demo:")) return null;
  try {
    const parsed = JSON.parse(raw.slice(5)) as { uid?: string; email?: string; name?: string; phone?: string };
    if (!parsed.uid || !parsed.email) return null;
    return { uid: parsed.uid, email: parsed.email, name: parsed.name, phone: parsed.phone };
  } catch {
    return null;
  }
}

export async function GET(
  request: Request,
  context: { params: Promise<{ slug: string }> }
) {
  try {
    const { db, configured } = getFirebaseAdmin();

    // STRICT SERVER-SIDE AUTH GATE: Return 401 Unauthorized if unauthenticated
    let leadUser: { uid: string; email: string; name?: string; phone?: string } | null = null;

    if (configured && db) {
      const decoded = await verifyServerSession(request);
      if (!decoded) {
        return NextResponse.json(
          { error: "Unauthorized: Please sign in to download the official syllabus PDF." },
          { status: 401 }
        );
      }

      let phone = decoded.phone_number || "";
      let name = (decoded.name as string | undefined) || "";
      try {
        const userSnap = await db.collection("users").doc(decoded.uid).get();
        if (userSnap.exists) {
          const userData = userSnap.data();
          if (!phone && userData?.phone) phone = String(userData.phone);
          if (!name && userData?.displayName) name = String(userData.displayName);
        }
      } catch {
        // non-blocking lookup
      }

      leadUser = {
        uid: decoded.uid,
        email: decoded.email || "",
        name: name || undefined,
        phone: phone || undefined,
      };
    } else {
      leadUser = parseDemoCookie(request);
      if (!leadUser) {
        return NextResponse.json(
          { error: "Unauthorized: Please sign in to download the official syllabus PDF." },
          { status: 401 }
        );
      }
    }

    const { slug } = await context.params;
    const cleanSlug = slug.replace(/[^a-z0-9-]/gi, "");

    const { courses: cmsCourses } = await getCoursesCMS();
    let course: Course | undefined = cmsCourses.find(
      (c) => c.slug === cleanSlug || c.id === cleanSlug
    );

    if (!course && configured && db) {
      const snap = await db.collection("courses").doc(cleanSlug).get();
      if (snap.exists) course = snap.data() as Course;
    }

    if (!course) {
      course = SEEDED_COURSES.find((c) => c.slug === cleanSlug || c.id === cleanSlug);
    }

    if (!course) {
      return NextResponse.json({ error: "Course syllabus not found" }, { status: 404 });
    }

    // Log lead in Firestore `syllabus_downloads` collection
    if (configured && db) {
      try {
        await db.collection("syllabus_downloads").add({
          uid: leadUser.uid,
          name: leadUser.name || null,
          email: leadUser.email,
          phone: leadUser.phone || null,
          courseSlug: course.slug,
          courseTitle: course.title,
          timestamp: new Date().toISOString(),
        });
      } catch (logErr) {
        console.error("[Syllabus Lead Log Error]", logErr);
      }
    }

    const buffer = await renderToBuffer(
      React.createElement(SyllabusPdfDocument, { course }) as unknown as React.ReactElement<DocumentProps>
    );

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="DubeyIT-${course.slug}-syllabus.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    console.error("[Syllabus PDF Error]", err);
    return NextResponse.json({ error: "Failed to generate syllabus PDF" }, { status: 500 });
  }
}
