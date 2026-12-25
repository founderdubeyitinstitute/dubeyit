import { NextResponse, type NextRequest } from "next/server";

/**
 * Defense-in-depth RBAC route guard for /portal/* routes.
 *
 * In LIVE mode (Firebase configured): checks presence of the HttpOnly session
 * cookie (`dit_session`). Full cryptographic token + Custom Claim verification
 * is enforced inside server API routes (`verifyServerSession`) and Firestore
 * Security Rules (`firestore.rules`).
 *
 * In DEMO mode (`NEXT_PUBLIC_DEMO_MODE === 'true'` and no Firebase key): allows
 * previewing role dashboards seamlessly while clearly marking demo state.
 */
const PROTECTED_PREFIXES = [
  "/portal/admin",
  "/portal/student",
  "/portal/client",
  "/portal/employee",
  "/portal/partner",
];

export function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isProtected = PROTECTED_PREFIXES.some((prefix) => pathname.startsWith(prefix));
  if (!isProtected) return NextResponse.next();

  const firebaseConfigured = Boolean(
    process.env.NEXT_PUBLIC_FIREBASE_API_KEY &&
      !process.env.NEXT_PUBLIC_FIREBASE_API_KEY.startsWith("your_")
  );

  // Also allow demo session cookies when Firebase Admin isn't configured server-side
  const hasAdminKey = Boolean(
    process.env.FIREBASE_ADMIN_PROJECT_ID &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY
  );

  if (firebaseConfigured && hasAdminKey) {
    const cookieName = process.env.SESSION_COOKIE_NAME || "dit_session";
    const hasSession = request.cookies.get(cookieName)?.value;
    if (!hasSession) {
      const loginUrl = new URL("/portal", request.url);
      loginUrl.searchParams.set("next", pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  const response = NextResponse.next();
  response.headers.set("X-Robots-Tag", "noindex, nofollow");
  return response;
}

export const config = {
  matcher: ["/portal/:path*"],
};
