import { NextResponse } from "next/server";
import { getFirebaseAdmin } from "@/lib/firebase/admin";

const COOKIE_NAME = process.env.SESSION_COOKIE_NAME || "dit_session";
const MAX_AGE_DAYS = Number(process.env.SESSION_COOKIE_MAX_AGE_DAYS || 5);

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      idToken?: string;
      demoUser?: { uid: string; email: string; name?: string; phone?: string };
    };

    const { auth, configured } = getFirebaseAdmin();

    // Local preview mode ONLY when Firebase Admin is not configured
    if (!configured || !auth) {
      if (!body.demoUser?.uid || !body.demoUser?.email) {
        return NextResponse.json({ ok: true, mode: "demo" });
      }
      const response = NextResponse.json({ ok: true, mode: "demo" });
      response.cookies.set(
        COOKIE_NAME,
        `demo:${JSON.stringify({
          uid: body.demoUser.uid,
          email: body.demoUser.email,
          name: body.demoUser.name,
          phone: body.demoUser.phone,
        })}`,
        {
          httpOnly: true,
          secure: process.env.NODE_ENV === "production",
          sameSite: "lax",
          maxAge: MAX_AGE_DAYS * 24 * 60 * 60,
          path: "/",
        }
      );
      return response;
    }

    const { idToken } = body;
    if (!idToken || typeof idToken !== "string") {
      return NextResponse.json({ error: "Missing ID token" }, { status: 400 });
    }

    const expiresIn = MAX_AGE_DAYS * 24 * 60 * 60 * 1000;
    const sessionCookie = await auth.createSessionCookie(idToken, { expiresIn });

    const response = NextResponse.json({ ok: true });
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
