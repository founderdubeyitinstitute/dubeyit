import React from "react";
import { getHomepageCMS, getServicesCMS } from "@/lib/site-content-server";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildLocalBusinessJsonLd,
  buildPageMetadata,
  buildServicesJsonLd,
} from "@/lib/seo";
import { JsonLd } from "@/components/shared/json-ld";
import { ServicesClient } from "@/components/services/services-client";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Dubey IT Solutions — Custom Software, AI Automation & IoT Development | Thane & Mumbai",
  description:
    "Custom software & IoT development Thane, Next.js web apps, Android apps, AI RAG chatbots, automation workflows, and STM32/ESP32 prototyping in Patlipada, Thane West, Navi Mumbai, Mumbai & Pan-India.",
  path: "/services",
  keywords: [
    "Custom software IoT development Thane",
    "Web development agency Thane West",
    "AI automation chatbot agency India",
    "ESP32 STM32 prototyping engineer Mumbai",
  ],
});

export default async function ServicesPage() {
  const [{ services, portfolio, faqs }, homepage] = await Promise.all([
    getServicesCMS(),
    getHomepageCMS(),
  ]);
  const visibleServices = services.filter((s) => s.isVisible !== false);
  const visiblePortfolio = portfolio.filter((p) => p.isVisible !== false);
  const visibleFaqs = faqs.filter((f) => f.isVisible !== false);
  return (
    <>
      <JsonLd data={buildLocalBusinessJsonLd()} />
      <JsonLd data={buildServicesJsonLd(visibleServices)} />
      <JsonLd data={buildFaqJsonLd(visibleFaqs)} />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "IT Solutions", path: "/services" },
        ])}
      />
      <ServicesClient
        services={visibleServices}
        portfolio={visiblePortfolio}
        faqs={visibleFaqs}
        feedbackItems={homepage.feedbackItems || []}
      />
    </>
  );
}
