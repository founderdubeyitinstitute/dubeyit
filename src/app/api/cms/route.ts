import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { cmsSectionSchema } from "@/lib/validators";
import {
  getContactCMS,
  getCorporateCMS,
  getCoursesCMS,
  getHomepageCMS,
  getServicesCMS,
  getStoreCMS,
} from "@/lib/site-content-server";
import type { SiteContentSection } from "@/types";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const section = searchParams.get("section") as SiteContentSection | null;

  try {
    if (section === "homepage") return NextResponse.json({ data: await getHomepageCMS() });
    if (section === "courses") return NextResponse.json({ data: await getCoursesCMS() });
    if (section === "store") return NextResponse.json({ data: await getStoreCMS() });
    if (section === "services") return NextResponse.json({ data: await getServicesCMS() });
    if (section === "corporate") return NextResponse.json({ data: await getCorporateCMS() });
    if (section === "contact") return NextResponse.json({ data: await getContactCMS() });

    const [homepage, courses, store, services, corporate, contact] = await Promise.all([
      getHomepageCMS(),
      getCoursesCMS(),
      getStoreCMS(),
      getServicesCMS(),
      getCorporateCMS(),
      getContactCMS(),
    ]);

    return NextResponse.json({
      homepage,
      courses,
      store,
      services,
      corporate,
      contact,
    });
  } catch (err) {
    console.error("[CMS GET Error]", err);
    return NextResponse.json({ error: "Failed to load CMS content." }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  let body: { section?: string; data?: Record<string, unknown> };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsedSection = cmsSectionSchema.safeParse(body.section);
  if (!parsedSection.success || !body.data || typeof body.data !== "object") {
    return NextResponse.json({ error: "Valid CMS section and data object required." }, { status: 400 });
  }

  if (!configured || !db) {
    return NextResponse.json({
      ok: true,
      demoMode: true,
      section: parsedSection.data,
      message: "Saved in preview mode. Configure Firebase Admin SDK to persist CMS edits live in Firestore.",
    });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    await db
      .collection("site_content")
      .doc(parsedSection.data)
      .set(
        {
          ...body.data,
          updatedAt: new Date().toISOString(),
          updatedBy: decoded.uid,
        },
        { merge: true }
      );

    // Revalidate affected public pages so CMS changes go live immediately
    revalidatePath("/");
    if (parsedSection.data === "courses") revalidatePath("/institute");
    if (parsedSection.data === "store") revalidatePath("/store");
    if (parsedSection.data === "services") revalidatePath("/services");
    if (parsedSection.data === "corporate") revalidatePath("/corporate");
    if (parsedSection.data === "contact") revalidatePath("/feedback");

    return NextResponse.json({
      ok: true,
      demoMode: false,
      section: parsedSection.data,
      message: `Saved ${parsedSection.data} CMS content & refreshed live site.`,
    });
  } catch (err) {
    console.error("[CMS PUT Error]", err);
    return NextResponse.json({ error: "Failed to save CMS section." }, { status: 500 });
  }
}
