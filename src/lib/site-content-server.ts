import { getFirebaseAdmin } from "@/lib/firebase/admin";
import { SEEDED_COURSES, INSTITUTE_FAQS } from "@/data/courses";
import { SEEDED_PRODUCTS, STORE_FAQS } from "@/data/store";
import { SEEDED_SERVICES, SEEDED_PORTFOLIO, SERVICES_FAQS } from "@/data/services";
import { SEEDED_CORPORATE_PROGRAMS, CORPORATE_FAQS } from "@/data/corporate";
import { DEFAULT_CONTACT_CMS, DEFAULT_HOMEPAGE_CMS } from "@/data/site-content";
import type {
  ContactCMS,
  CorporateCMS,
  CoursesCMS,
  HomepageCMS,
  ServicesCMS,
  SiteContentSection,
  StoreCMS,
} from "@/types";

export async function getSiteSection<T>(section: SiteContentSection, fallback: T): Promise<T> {
  try {
    const { db, configured } = getFirebaseAdmin();
    if (!configured || !db) return fallback;
    const snap = await db.collection("site_content").doc(section).get();
    if (!snap.exists) return fallback;
    const data = snap.data();
    if (!data || Object.keys(data).length === 0) return fallback;
    return { ...fallback, ...data } as T;
  } catch {
    return fallback;
  }
}

export async function getHomepageCMS(): Promise<HomepageCMS> {
  return getSiteSection<HomepageCMS>("homepage", DEFAULT_HOMEPAGE_CMS);
}

export async function getCoursesCMS(): Promise<CoursesCMS> {
  return getSiteSection<CoursesCMS>("courses", {
    courses: SEEDED_COURSES,
    faqs: INSTITUTE_FAQS,
  });
}

export async function getStoreCMS(): Promise<StoreCMS> {
  return getSiteSection<StoreCMS>("store", {
    products: SEEDED_PRODUCTS,
    faqs: STORE_FAQS,
  });
}

export async function getServicesCMS(): Promise<ServicesCMS> {
  return getSiteSection<ServicesCMS>("services", {
    services: SEEDED_SERVICES,
    portfolio: SEEDED_PORTFOLIO,
    faqs: SERVICES_FAQS,
  });
}

export async function getCorporateCMS(): Promise<CorporateCMS> {
  return getSiteSection<CorporateCMS>("corporate", {
    programs: SEEDED_CORPORATE_PROGRAMS,
    faqs: CORPORATE_FAQS,
  });
}

export async function getContactCMS(): Promise<ContactCMS> {
  return getSiteSection<ContactCMS>("contact", DEFAULT_CONTACT_CMS);
}
