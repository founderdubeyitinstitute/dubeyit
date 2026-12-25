import React from "react";
import { getCorporateCMS, getHomepageCMS } from "@/lib/site-content-server";
import { buildBreadcrumbJsonLd, buildFaqJsonLd, buildPageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/shared/json-ld";
import { CorporateClient } from "@/components/corporate/corporate-client";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "College Workshops, FDP & Corporate Training | Dubey IT Group",
  description:
    "Formal institutional training, on-campus AI/ML & IoT workshops, Faculty Development Programs (FDP), and turnkey engineering lab setup across Thane, Mumbai, Navi Mumbai & Panvel.",
  path: "/corporate",
  keywords: [
    "Engineering college workshops Thane Mumbai",
    "Faculty Development Program FDP IoT AI",
    "Turnkey embedded systems lab setup Maharashtra",
    "Corporate GenAI training India",
  ],
});

export default async function CorporatePage() {
  const [{ programs, faqs }, homepage] = await Promise.all([getCorporateCMS(), getHomepageCMS()]);
  const visiblePrograms = programs.filter((p) => p.isVisible !== false);
  const visibleFaqs = faqs.filter((f) => f.isVisible !== false);
  return (
    <>
      <JsonLd data={buildFaqJsonLd(visibleFaqs)} />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "College & Corporate Training", path: "/corporate" },
        ])}
      />
      <CorporateClient
        programs={visiblePrograms}
        faqs={visibleFaqs}
        feedbackItems={homepage.feedbackItems || []}
      />
    </>
  );
}
