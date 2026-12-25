import React from "react";
import { buildOrganizationJsonLd, buildPageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/shared/json-ld";
import { GatewayClient } from "@/components/gateway/gateway-client";
import { getContactCMS, getHomepageCMS } from "@/lib/site-content-server";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Dubey IT Group — Institute, Hardware Store, IT Solutions & Corporate Training",
  description:
    "Official Master Gateway for Dubey IT Group (Thane West, Maharashtra). Choose Dubey IT Institute, Hardware & Kits Store, IT Solutions, or College & Corporate Training.",
  path: "/",
  keywords: [
    "Dubey IT Group",
    "Dubey IT Institute",
    "Dubey IT Solutions",
    "Thane West IT Institute",
    "Patlipada Ghodbunder Road",
  ],
});

export default async function HomePage() {
  const [homepage, contact] = await Promise.all([getHomepageCMS(), getContactCMS()]);
  return (
    <>
      <JsonLd data={buildOrganizationJsonLd()} />
      <GatewayClient homepage={homepage} contact={contact} />
    </>
  );
}
