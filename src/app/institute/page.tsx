import React from "react";
import { getCoursesCMS, getHomepageCMS } from "@/lib/site-content-server";
import {
  buildBreadcrumbJsonLd,
  buildEducationalOrgJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
} from "@/lib/seo";
import { JsonLd } from "@/components/shared/json-ld";
import { InstituteClient } from "@/components/institute/institute-client";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Dubey IT Institute — AI/ML & GenAI, STM32/ESP32 IoT Training | Thane, Mumbai & India",
  description:
    "Live founder-led AI/ML & GenAI live online course India, Embedded Systems & STM32/ESP32 training in Thane/Navi Mumbai/Mumbai, Final-Year Engineering Projects, Full-Stack Next.js & Java/Android.",
  path: "/institute",
  keywords: [
    "Embedded Systems STM32 ESP32 training Thane Navi Mumbai Mumbai",
    "AI ML GenAI live online course India",
    "Final year engineering project guidance Thane",
    "Full stack Next.js course Mumbai",
    "Java Android Kotlin course Thane West",
  ],
});

export default async function InstitutePage() {
  const [{ courses, faqs }, homepage] = await Promise.all([getCoursesCMS(), getHomepageCMS()]);
  const visibleCourses = courses.filter((c) => c.isVisible !== false);
  const visibleFaqs = faqs.filter((f) => f.isVisible !== false);
  return (
    <>
      <JsonLd data={buildEducationalOrgJsonLd(visibleCourses)} />
      <JsonLd data={buildFaqJsonLd(visibleFaqs)} />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Dubey IT Institute", path: "/institute" },
        ])}
      />
      <InstituteClient
        courses={visibleCourses}
        faqs={visibleFaqs}
        feedbackItems={homepage.feedbackItems || []}
      />
    </>
  );
}
