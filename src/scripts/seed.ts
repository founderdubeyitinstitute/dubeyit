/**
 * Firestore Seed Script for Dubey IT Group
 * Run with: npm run seed
 * Requires FIREBASE_ADMIN_* env vars in `.env.local`
 */
import { SEEDED_COURSES } from "../data/courses";
import { SEEDED_PRODUCTS } from "../data/store";
import { SEEDED_SERVICES } from "../data/services";
import { SEEDED_CORPORATE_PROGRAMS } from "../data/corporate";
import { getFirebaseAdmin } from "../lib/firebase/admin";

async function seed() {
  const { db, configured } = getFirebaseAdmin();
  if (!configured || !db) {
    console.error(
      "Firebase Admin is not configured. Add FIREBASE_ADMIN_* variables in .env.local before running seed."
    );
    process.exit(1);
  }

  console.log("Seeding courses...");
  for (const course of SEEDED_COURSES) {
    await db.collection("courses").doc(course.id).set(course, { merge: true });
  }

  console.log("Seeding hardware store products...");
  for (const product of SEEDED_PRODUCTS) {
    await db.collection("products").doc(product.id).set(product, { merge: true });
  }

  console.log("Seeding IT & IoT services...");
  for (const service of SEEDED_SERVICES) {
    await db.collection("services").doc(service.id).set(service, { merge: true });
  }

  console.log("Seeding corporate/college programs...");
  for (const prog of SEEDED_CORPORATE_PROGRAMS) {
    await db.collection("corporate_programs").doc(prog.id).set(prog, { merge: true });
  }

  console.log("Seed completed successfully.");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
