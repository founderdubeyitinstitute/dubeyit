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
import { doc, getDoc, setDoc } from "firebase/firestore";
import { createGoogleProvider, getFirebaseClient } from "@/lib/firebase/client";
import type { UserRole } from "@/types";
import { isFirebaseClientConfigured } from "@/lib/utils";
import { trackEvent } from "@/lib/analytics";

export interface AuthSessionUser {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  isDemo: boolean;
}

interface AuthContextValue {
  user: AuthSessionUser | null;
  loading: boolean;
  firebaseReady: boolean;
  signInEmail: (email: string, password: string) => Promise<AuthSessionUser>;
  signUpEmail: (name: string, email: string, password: string, role?: "student" | "client" | "partner") => Promise<AuthSessionUser>;
  signInGoogle: () => Promise<AuthSessionUser>;
  enterDemoRole: (role: UserRole) => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);
const DEMO_STORAGE_KEY = "dubeyit_demo_user";

const DEMO_USERS: Record<UserRole, AuthSessionUser> = {
  student: {
    uid: "demo-student-1",
    email: "aarav.student@demo.local",
    displayName: "Aarav Deshmukh",
    role: "student",
    isDemo: true,
  },
  employee: {
    uid: "demo-employee-1",
    email: "priya.trainer@demo.local",
    displayName: "Priya Sharma (Faculty)",
    role: "employee",
    isDemo: true,
  },
  client: {
    uid: "demo-client-1",
    email: "ops@apexprecision.example",
    displayName: "Apex Precision Works",
    role: "client",
    isDemo: true,
  },
  admin: {
    uid: "demo-admin-1",
    email: "vikasashokdubey98@gmail.com",
    displayName: "Vikas Ashok Dubey (Founder)",
    role: "admin",
    isDemo: true,
  },
  partner: {
    uid: "demo-partner-1",
    email: "partner.rohit@demo.local",
    displayName: "Rohit Verma (Partner)",
    role: "partner",
    isDemo: true,
  },
};

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthSessionUser | null>(null);
  const [loading, setLoading] = useState(true);
  const firebaseReady = isFirebaseClientConfigured();

  useEffect(() => {
    if (!firebaseReady) {
      try {
        const stored = window.localStorage.getItem(DEMO_STORAGE_KEY);
        if (stored) {
          setUser(JSON.parse(stored) as AuthSessionUser);
        }
      } catch {
        // ignore storage errors
      }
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
        const token = await fbUser.getIdTokenResult(true);
        const claimRole = token.claims.role as UserRole | undefined;
        const resolvedRole: UserRole =
          claimRole && ["admin", "student", "client", "employee", "partner"].includes(claimRole)
            ? claimRole
            : "student";

        setUser({
          uid: fbUser.uid,
          email: fbUser.email || "",
          displayName: fbUser.displayName || fbUser.email || "Member",
          role: resolvedRole,
          isDemo: false,
        });
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    });

    return () => unsubscribe();
  }, [firebaseReady]);

  async function syncServerSession(idToken: string) {
    await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idToken }),
    });
  }

  async function syncDemoSession(demoUser: AuthSessionUser) {
    await fetch("/api/auth/session", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        demoUser: {
          uid: demoUser.uid,
          email: demoUser.email,
          name: demoUser.displayName,
        },
      }),
    }).catch(() => {});
  }

  async function signInEmail(email: string, password: string): Promise<AuthSessionUser> {
    if (!firebaseReady) {
      const normalized = email.toLowerCase();
      const role: UserRole = normalized.includes("admin") || normalized.includes("vikas")
        ? "admin"
        : normalized.includes("emp") || normalized.includes("teacher")
          ? "employee"
          : normalized.includes("client")
            ? "client"
            : "student";
      const demoUser = { ...DEMO_USERS[role], email };
      setUser(demoUser);
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoUser));
      await syncDemoSession(demoUser);
      return demoUser;
    }

    const { auth } = getFirebaseClient();
    if (!auth) throw new Error("Firebase Auth not initialized");
    const cred = await signInWithEmailAndPassword(auth, email, password);
    const idToken = await cred.user.getIdToken(true);
    await syncServerSession(idToken);
    const tokenResult = await cred.user.getIdTokenResult();
    const role = (tokenResult.claims.role as UserRole) || "student";
    const sessionUser: AuthSessionUser = {
      uid: cred.user.uid,
      email: cred.user.email || email,
      displayName: cred.user.displayName || email,
      role,
      isDemo: false,
    };
    setUser(sessionUser);
    return sessionUser;
  }

  async function signUpEmail(
    name: string,
    email: string,
    password: string,
    role: "student" | "client" | "partner" = "student"
  ): Promise<AuthSessionUser> {
    if (!firebaseReady) {
      const demoUser: AuthSessionUser = {
        uid: `demo-${role}-${Date.now()}`,
        email,
        displayName: name,
        role,
        isDemo: true,
      };
      setUser(demoUser);
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoUser));
      await syncDemoSession(demoUser);
      if (role === "partner") trackEvent("referral_signup", { method: "email_demo" });
      return demoUser;
    }

    const { auth, db } = getFirebaseClient();
    if (!auth || !db) throw new Error("Firebase not initialized");
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName: name });
    await setDoc(doc(db, "users", cred.user.uid), {
      uid: cred.user.uid,
      email,
      displayName: name,
      role,
      active: true,
      referredBy: typeof window !== "undefined" ? window.localStorage.getItem("dit_ref_code") || null : null,
      createdAt: new Date().toISOString(),
    });
    const idToken = await cred.user.getIdToken(true);
    await syncServerSession(idToken);
    if (role === "partner") {
      await fetch("/api/referrals/partners", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, email }),
      }).catch(() => {});
      trackEvent("referral_signup", { method: "email" });
    }
    const tokenResult = await cred.user.getIdTokenResult();
    const resolvedRole = (tokenResult.claims.role as UserRole) || role;
    const sessionUser: AuthSessionUser = {
      uid: cred.user.uid,
      email,
      displayName: name,
      role: resolvedRole,
      isDemo: false,
    };
    setUser(sessionUser);
    return sessionUser;
  }

  async function signInGoogle(): Promise<AuthSessionUser> {
    if (!firebaseReady) {
      const demoUser = DEMO_USERS.student;
      setUser(demoUser);
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoUser));
      await syncDemoSession(demoUser);
      return demoUser;
    }
    const { auth, db } = getFirebaseClient();
    if (!auth || !db) throw new Error("Firebase not initialized");
    const cred = await signInWithPopup(auth, createGoogleProvider());
    const userRef = doc(db, "users", cred.user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        uid: cred.user.uid,
        email: cred.user.email || "",
        displayName: cred.user.displayName || "Member",
        role: "student",
        active: true,
        createdAt: new Date().toISOString(),
      });
    }
    const idToken = await cred.user.getIdToken(true);
    await syncServerSession(idToken);
    const tokenResult = await cred.user.getIdTokenResult();
    const role = (tokenResult.claims.role as UserRole) || "student";
    const sessionUser: AuthSessionUser = {
      uid: cred.user.uid,
      email: cred.user.email || "",
      displayName: cred.user.displayName || "Member",
      role,
      isDemo: false,
    };
    setUser(sessionUser);
    return sessionUser;
  }

  function enterDemoRole(role: UserRole) {
    const demoUser = DEMO_USERS[role];
    setUser(demoUser);
    try {
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(demoUser));
    } catch {
      // ignore
    }
    void syncDemoSession(demoUser);
  }

  async function signOut() {
    if (firebaseReady) {
      const { auth } = getFirebaseClient();
      if (auth) await firebaseSignOut(auth);
    }
    await fetch("/api/auth/session", { method: "DELETE" }).catch(() => {});
    try {
      window.localStorage.removeItem(DEMO_STORAGE_KEY);
    } catch {
      // ignore
    }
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
        enterDemoRole,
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
