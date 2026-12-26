import { initializeApp, getApps, cert, type App } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { getStorage, type Storage } from "firebase-admin/storage";

let adminApp: App | null = null;

export function isFirebaseAdminConfigured(): boolean {
  return Boolean(
    process.env.FIREBASE_ADMIN_PROJECT_ID &&
      process.env.FIREBASE_ADMIN_CLIENT_EMAIL &&
      process.env.FIREBASE_ADMIN_PRIVATE_KEY &&
      !process.env.FIREBASE_ADMIN_PROJECT_ID.startsWith("your")
  );
}

export function getFirebaseAdmin(): {
  app: App | null;
  auth: Auth | null;
  db: Firestore | null;
  storage: Storage | null;
  configured: boolean;
} {
  if (!isFirebaseAdminConfigured()) {
    return { app: null, auth: null, db: null, storage: null, configured: false };
  }

  if (!adminApp) {
    const existing = getApps();
    if (existing.length > 0) {
      adminApp = existing[0];
    } else {
      const privateKey = process.env.FIREBASE_ADMIN_PRIVATE_KEY!.replace(/\\n/g, "\n");
      adminApp = initializeApp({
        credential: cert({
          projectId: process.env.FIREBASE_ADMIN_PROJECT_ID,
          clientEmail: process.env.FIREBASE_ADMIN_CLIENT_EMAIL,
          privateKey,
        }),
        storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET,
      });
    }
  }

  return {
    app: adminApp,
    auth: getAuth(adminApp),
    db: getFirestore(adminApp),
    storage: getStorage(adminApp),
    configured: true,
  };
}

/**
 * Verifies a Firebase ID token or session cookie from an incoming Request.
 * Never trusts client-provided roles — always reads verified Custom Claims.
 */
export async function verifyServerSession(request: Request) {
  const { auth, configured } = getFirebaseAdmin();
  if (!configured || !auth) return null;

  const founderEmail = (
    process.env.ADMIN_NOTIFICATION_EMAIL || "founder.dubeyitinstitute@gmail.com"
  )
    .trim()
    .toLowerCase();

  const applyFounderAdmin = <T extends { email?: string; role?: unknown }>(decoded: T) => {
    if (decoded.email && decoded.email.trim().toLowerCase() === founderEmail) {
      return { ...decoded, role: "admin" as const };
    }
    return decoded;
  };

  const authHeader = request.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ")) {
    const idToken = authHeader.slice(7).trim();
    try {
      const decoded = await auth.verifyIdToken(idToken, true);
      return applyFounderAdmin(decoded);
    } catch {
      return null;
    }
  }

  const cookieName = process.env.SESSION_COOKIE_NAME || "dit_session";
  const cookieHeader = request.headers.get("cookie") || "";
  const match = cookieHeader
    .split(";")
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));

  if (!match) return null;
  const sessionCookie = decodeURIComponent(match.slice(cookieName.length + 1));

  try {
    const decoded = await auth.verifySessionCookie(sessionCookie, true);
    return applyFounderAdmin(decoded);
  } catch {
    return null;
  }
}
