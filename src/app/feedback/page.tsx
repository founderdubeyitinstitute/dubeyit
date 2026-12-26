import React from "react";
import { buildBreadcrumbJsonLd, buildPageMetadata } from "@/lib/seo";
import { JsonLd } from "@/components/shared/json-ld";
import { FeedbackFormClient } from "@/components/feedback/feedback-form-client";

export const metadata = buildPageMetadata({
  title: "Submit Verified Review — Dubey IT Group",
  description:
    "Share your genuine experience with Dubey IT Institute, Hardware Store, IT Solutions, or Corporate Training. Every review is manually verified before publishing.",
  path: "/feedback",
  keywords: [
    "Dubey IT Group review",
    "Dubey IT Institute feedback",
    "submit verified review",
  ],
});

export default function FeedbackPage() {
  return (
    <>
      <JsonLd
        data={buildBreadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Verified Feedback", path: "/feedback" },
        ])}
      />
      <FeedbackFormClient />
    </>
  );
}
