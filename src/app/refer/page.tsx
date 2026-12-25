import React from "react";
import { getReferralSettings } from "@/lib/referrals-server";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/shared/json-ld";
import { ReferClient } from "@/components/refer/refer-client";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Referral & Affiliate Partner Program — Earn With Dubey IT Group",
  description:
    "Partner with Dubey IT Group (Thane West & Pan-India). Refer students for AI/ML & Embedded IoT courses, hardware kits, or IT solutions and earn verified flat ₹ or % commissions.",
  path: "/refer",
  keywords: [
    "Dubey IT referral program",
    "tech course affiliate India",
    "campus ambassador program Thane Mumbai",
    "IT services referral commission",
  ],
});

export default async function ReferPage() {
  const settings = await getReferralSettings();
  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Referral Partner Program", path: "/refer" },
        ])}
      />
      <ReferClient settings={settings} />
    </>
  );
}
