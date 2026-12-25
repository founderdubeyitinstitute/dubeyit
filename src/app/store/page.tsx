import React from "react";
import { getHomepageCMS, getStoreCMS } from "@/lib/site-content-server";
import {
  buildBreadcrumbJsonLd,
  buildFaqJsonLd,
  buildPageMetadata,
  buildStoreProductsJsonLd,
} from "@/lib/seo";
import { JsonLd } from "@/components/shared/json-ld";
import { StoreClient } from "@/components/store/store-client";

export const dynamic = "force-dynamic";

export const metadata = buildPageMetadata({
  title: "Dubey IT Hardware Store — Arduino/ESP32 Starter Kits, STM32 Labs & Custom PCs | Thane",
  description:
    "Pre-tested Arduino/ESP32 starter kits, STM32 ARM industrial lab kits, bulk 10-station college IoT lab packs, custom coding/AI desktops & business laptops. Pan-India dispatch with Non-GST invoices.",
  path: "/store",
  keywords: [
    "Arduino ESP32 starter kits India",
    "STM32 lab kit Thane",
    "Custom PC build Thane West",
    "College IoT lab kit supplier Maharashtra",
  ],
});

export default async function StorePage() {
  const [{ products, faqs }, homepage] = await Promise.all([getStoreCMS(), getHomepageCMS()]);
  const visibleProducts = products.filter((p) => p.isVisible !== false);
  const visibleFaqs = faqs.filter((f) => f.isVisible !== false);
  return (
    <>
      <JsonLd data={buildStoreProductsJsonLd(visibleProducts)} />
      <JsonLd data={buildFaqJsonLd(visibleFaqs)} />
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Hardware & Kits Store", path: "/store" },
        ])}
      />
      <StoreClient
        products={visibleProducts}
        faqs={visibleFaqs}
        feedbackItems={homepage.feedbackItems || []}
      />
    </>
  );
}
