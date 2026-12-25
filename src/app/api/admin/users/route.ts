import { NextResponse } from "next/server";
import { getFirebaseAdmin, verifyServerSession } from "@/lib/firebase/admin";
import { provisionUserSchema } from "@/lib/validators";
import { DEMO_CLIENTS, DEMO_STUDENTS } from "@/data/demo-portal";

export async function GET(request: Request) {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    return NextResponse.json({
      demoMode: true,
      users: [
        ...DEMO_STUDENTS.map((s) => ({
          uid: s.uid,
          displayName: s.name,
          email: s.email,
          phone: s.phone,
          role: "student",
        })),
        ...DEMO_CLIENTS.map((c) => ({
          uid: c.uid,
          displayName: c.name,
          email: c.email,
          phone: c.phone,
          role: "client",
        })),
      ],
    });
  }

  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    const snap = await db.collection("users").limit(250).get();
    const users = snap.docs.map((d) => ({ uid: d.id, ...d.data() }));
    return NextResponse.json({ users, demoMode: false });
  } catch (err) {
    console.error("[Admin Users GET Error]", err);
    return NextResponse.json({ error: "Failed to load users" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  const { auth, db, configured } = getFirebaseAdmin();
  if (!configured || !auth || !db) {
    return NextResponse.json({
      ok: true,
      demoMode: true,
      message: "Firebase Admin SDK not configured yet. Add FIREBASE_ADMIN_* env vars to create live RBAC accounts.",
    });
  }

  // Enforce strict Admin Custom Claim
  const decoded = await verifyServerSession(request);
  if (!decoded || decoded.role !== "admin") {
    return NextResponse.json({ error: "Forbidden: Admin role required." }, { status: 403 });
  }

  try {
    const body = await request.json();
    const parsed = provisionUserSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid user fields" },
        { status: 400 }
      );
    }

    const { email, password, displayName, role, phone, designation } = parsed.data;
    const userRecord = await auth.createUser({
      email,
      password,
      displayName,
      phoneNumber: phone && phone.startsWith("+") ? phone : undefined,
    });

    await auth.setCustomUserClaims(userRecord.uid, { role });

    await db.collection("users").doc(userRecord.uid).set({
      uid: userRecord.uid,
      email,
      displayName,
      phone: phone || null,
      role,
      designation: designation || null,
      active: true,
      createdAt: new Date().toISOString(),
    });

    return NextResponse.json({
      ok: true,
      uid: userRecord.uid,
      message: `Created ${role} account for ${email}.`,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create user" },
      { status: 400 }
    );
  }
}
