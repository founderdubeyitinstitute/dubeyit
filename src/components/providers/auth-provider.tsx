"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updateProfile,
} from "firebase/auth";
import { createGoogleProvider, getFirebaseClient } from "@/lib/firebase/client";
import type { OnboardingStatus, UserRole } from "@/types";
import { isFirebaseClientConfigured } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";

export interface AuthSessionUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  onboardingStatus?: OnboardingStatus;
  isDemo: boolean;
}

interface AuthContextValue {
  user: AuthSessionUser | null;
  loading: boolean;
  firebaseReady: boolean;
  signInEmail: (email: string, password: string) => Promise<AuthSessionUser>;
  signUpEmail: (
    name: string,
    email: string,
    password: string,
    role?: Exclude<UserRole, "admin">,
    phone?: string
  ) => Promise<AuthSessionUser>;
  signInGoogle: (preferredRole?: Exclude<UserRole, "admin">) => Promise<AuthSessionUser>;
  refreshSession: () => Promise<void>;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const firebaseReady = isFirebaseClientConfigured();

  async function syncServerSession(idToken: string): Promise<{ role?: UserRole; isFounderAdmin?: boolean }> {
    const res = await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
    if (!res.ok) return {};
    return (await res.json().catch(() => ({}))) as { role?: UserRole; isFounderAdmin?: boolean };
  }

  async function loadServerProfile(fallback: AuthSessionUser): Promise<AuthSessionUser> {
    try {
      const res = await fetch("/api/onboarding/me", { credentials: "include" });
      if (!res.ok) return fallback;
      const data = await res.json();
      if (data.user) {
        return {
          uid: data.user.uid || fallback.uid,
          email: data.user.email || fallback.email,
          displayName: data.user.displayName || fallback.displayName,
          role: (data.user.role as UserRole) || fallback.role,
          onboardingStatus: data.user.onboardingStatus as OnboardingStatus | undefined,
          isDemo: false,
        };
      }
    } catch {
      // keep fallback
    }
    return fallback;
  }

  useEffect(() => {
    if (!firebaseReady) {
      setUser(null);
      setLoading(false);
      return;
    }

    const { auth } = getFirebaseClient();
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, async (fbUser) => {
      if (!fbUser) {
        setUser(null);
        setLoading(false);
        return;
      }
      try {
        const idToken = await fbUser.getIdToken(false);
        const sessionMeta = await syncServerSession(idToken);
        const token = await fbUser.getIdTokenResult(false);
        const claimRole = token.claims.role as UserRole | undefined;
        const resolvedRole: UserRole =
          sessionMeta.isFounderAdmin || sessionMeta.role === "admin"
            ? "admin"
            : claimRole &&
                ["admin", "student", "client", "hardware_buyer", "employee", "partner"].includes(
                  claimRole
                )
              ? claimRole
              : "student";

        const baseUser: AuthSessionUser = {
          uid: fbUser.uid,
          email: fbUser.email || "",
          displayName: fbUser.displayName || fbUser.email || "Member",
          role: resolvedRole,
          isDemo: false,
        };
        const fullUser = await loadServerProfile(baseUser);
        setUser(fullUser);
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [firebaseReady]);

  async function refreshSession() {
    if (!firebaseReady || !user) return;
    const fullUser = await loadServerProfile(user);
    setUser(fullUser);
  }

  async function signInEmail(email: string, password: string): Promise<AuthSessionUser> {
    if (!firebaseReady) {
      throw new Error("Firebase Authentication is not configured.");
    }

    const { auth } = getFirebaseClient();
    if (!auth) throw new Error("Firebase Auth not initialized");
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const idToken = await cred.user.getIdToken(true);
    const sessionMeta = await syncServerSession(idToken);

    // Refresh token once more if founder admin claim was just granted
    const refreshedToken = sessionMeta.isFounderAdmin
      ? await cred.user.getIdTokenResult(true)
      : await cred.user.getIdTokenResult(false);
    const role: UserRole = sessionMeta.isFounderAdmin
      ? "admin"
      : ((refreshedToken.claims.role as UserRole) || "student");

    const baseUser: AuthSessionUser = {
      uid: cred.user.uid,
      email: cred.user.email || email,
      displayName: cred.user.displayName || email,
      role,
      isDemo: false,
    };
    const fullUser = await loadServerProfile(baseUser);
    setUser(fullUser);
    return fullUser;
  }

  async function signUpEmail(
    name: string,
    email: string,
    password: string,
    requestedRole: Exclude<UserRole, "admin"> = "student",
    phone?: string
  ): Promise<AuthSessionUser> {
    if (!firebaseReady) {
      throw new Error("Firebase Authentication is not configured.");
    }

    const { auth } = getFirebaseClient();
    if (!auth) throw new Error("Firebase not initialized");
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    const idToken = await cred.user.getIdToken(true);
    const sessionMeta = await syncServerSession(idToken);

    const referredBy =
      typeof window !== "undefined" ? window.localStorage.getItem("dit_ref_code") || null : null;

    const regRes = await fetch("/api/onboarding/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        displayName: name,
        phone,
        requestedRole,
        referredBy,
      }),
    });
    const regData = (await regRes.json().catch(() => ({}))) as {
      role?: UserRole;
      onboardingStatus?: OnboardingStatus;
    };

    if (requestedRole === "partner") {
      trackEvent("referral_signup", { method: "email" });
    }

    const sessionUser: AuthSessionUser = {
      uid: cred.user.uid,
      email,
      displayName: name,
      role: sessionMeta.isFounderAdmin ? "admin" : regData.role || requestedRole,
      onboardingStatus: sessionMeta.isFounderAdmin
        ? "active_confirmed"
        : regData.onboardingStatus || "registered_pending_approval",
      isDemo: false,
    };
    setUser(sessionUser);
    return sessionUser;
  }

  async function signInGoogle(
    preferredRole: Exclude<UserRole, "admin"> = "student"
  ): Promise<AuthSessionUser> {
    if (!firebaseReady) {
      throw new Error("Firebase Authentication is not configured.");
    }
    const { auth } = getFirebaseClient();
    if (!auth) throw new Error("Firebase not initialized");
    const cred = await signInWithPopup(auth, createGoogleProvider());
    const idToken = await cred.user.getIdToken(true);
    const sessionMeta = await syncServerSession(idToken);

    const referredBy =
      typeof window !== "undefined" ? window.localStorage.getItem("dit_ref_code") || null : null;

    // Idempotent register call creates users/{uid} ONLY if missing
    await fetch("/api/onboarding/register", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({
        displayName: cred.user.displayName || cred.user.email || "Member",
        requestedRole: preferredRole,
        referredBy,
      }),
    }).catch(() => {});

    const baseUser: AuthSessionUser = {
      uid: cred.user.uid,
      email: cred.user.email || "",
      displayName: cred.user.displayName || "Member",
      role: sessionMeta.isFounderAdmin ? "admin" : preferredRole,
      isDemo: false,
    };
    const fullUser = await loadServerProfile(baseUser);
    setUser(fullUser);
    return fullUser;
  }

  async function signOut() {
    if (firebaseReady) {
      const { auth } = getFirebaseClient();
      if (auth) await firebaseSignOut(auth);
    }
    await fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
    setUser(null);
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        firebaseReady,
        signInEmail,
        signUpEmail,
        signInGoogle,
        refreshSession,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
