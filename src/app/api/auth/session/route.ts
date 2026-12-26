import { NextResponse } from "next/server";
import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { isFounderAdminEmail, syncFounderAdminIfMatch } from "@/lib/auth-server";

const COOKIE_NAME = process.env.SESSION_COOKIE_NAME || "dit_session";
const MAX_AGE_DAYS = Number(process.env.SESSION_COOKIE_MAX_AGE_DAYS || 5);

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { idToken?: string };
    const { auth, configured } = getFirebaseAdmin();

    if (!configured || !auth) {
      return NextResponse.json(
        { error: "Firebase Admin SDK is not configured on the server." },
        { status: 503 }
      );
    }

    const { idToken } = body;
    if (!idToken || typeof idToken !== "string") {
      return NextResponse.json({ error: "Missing ID token" }, { status: 400 });
    }

    const decoded = await auth.verifyIdToken(idToken, true);
    const isFounderAdmin = isFounderAdminEmail(decoded.email);

    if (isFounderAdmin) {
      await syncFounderAdminIfMatch({
        uid: decoded.uid,
        email: decoded.email,
        displayName: decoded.name as string | undefined,
      });
    }

    const expiresIn = MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
    const sessionCookie = await auth.createSessionCookie(idToken, { expiresIn });

    const response = NextResponse.json({
      ok: true,
      isFounderAdmin,
      role: isFounderAdmin ? "admin" : (decoded.role as string) || "student",
    });
    response.cookies.set(COOKIE_NAME, sessionCookie, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: Math.floor(expiresIn / 1000),
      path: "/",
    });
    return response;
  } catch (err) {
    console.error("[Auth Session Error]", err);
    return NextResponse.json({ error: "Invalid credentials" }, { status: 401 });
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(COOKIE_NAME, "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/",
  });
  return response;
}
