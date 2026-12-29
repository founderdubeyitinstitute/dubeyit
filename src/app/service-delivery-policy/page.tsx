import type { Metadata } from "next";
import { CompliancePageShell } from "@/components/shared/compliance-page-shell";
import { BUSINESS } from "@/config/business";

export const metadata: Metadata = {
  title: "Shipping & Service Delivery Policy",
  description:
    "Shipping and Service Delivery Policy for Dubey IT Solutions / Dubey IT Institute covering instant digital portal onboarding, live training batches, PDF receipts, and optional hardware kit dispatch timelines.",
};

export default function ServiceDeliveryPolicyPage() {
  return (
    <CompliancePageShell
      currentPath="/service-delivery-policy"
      eyebrow="Legal & Compliance"
      title="Shipping & Service Delivery Policy"
      subtitle="Clear fulfillment timelines for our primary digital/online live training & IT services, plus dispatch timelines for optional physical hardware kits."
    >
      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">1. Primary Offering — Digital &amp; Online Services</h2>
        <p>
          The primary business of{" "}
          <strong>
            {BUSINESS.entities.solutions} / {BUSINESS.entities.institute}
          </strong>{" "}
          is <strong>Digital / Online Live Training, Classroom Coaching (Thane West), and Custom IT / Software Services</strong>.
          For all training programs, digital syllabi, portal access, and software consultations,{" "}
          <strong>no physical shipping is involved</strong>.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">2. Digital Onboarding &amp; Receipt Delivery Timeline</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Official PDF Receipt &amp; Document Vault:</strong> Immediately upon payment
            verification (instant for Razorpay automated checkout; within 24 hours for Direct UPI
            12-digit UTR verification), your official Non-GST PDF receipt is generated, saved inside
            your portal&apos;s <strong>Lifetime Document Vault</strong>, and emailed to your
            registered address.
          </li>
          <li>
            <strong>Portal Account Onboarding:</strong> Active student/client dashboard access,
            admission/onboarding summary PDFs, and welcome pack documents are unlocked immediately
            upon verification of the confirming payment.
          </li>
          <li>
            <strong>Live Batch Access:</strong> Live session meeting links, batch timetable, and
            syllabus orientation details are delivered digitally via the portal, email, and WhatsApp
            at least 24 hours before your scheduled batch start date.
          </li>
          <li>
            <strong>IT &amp; Software Services:</strong> Milestone deliverables (source code
            repositories, staging URLs, documentation, and technical walkthroughs) are delivered
            digitally according to the timeline specified in your approved Client Portal scope.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">3. Optional Physical Hardware Kits &amp; Custom PCs</h2>
        <p>
          When physical embedded kits (Arduino / ESP32 / STM32 starter kits), college lab kits, or
          custom PC builds are ordered from the Hardware Store:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Dispatch Timeline:</strong> Standard in-stock hardware kits are tested, packed,
            and dispatched within <strong>5–7 business days</strong> from our Thane West office
            after payment verification.
          </li>
          <li>
            <strong>Delivery Coverage &amp; Transit Time:</strong> Local pickup/handover is
            available in Thane West, Mumbai &amp; Navi Mumbai. Pan-India courier shipments typically
            arrive within 3–7 business days after dispatch depending on pin-code serviceability.
          </li>
          <li>
            <strong>Custom PC Builds &amp; Bulk Lab Orders:</strong> Lead times for custom builds
            or bulk institutional orders are communicated transparently before order confirmation
            inside your order tracker.
          </li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900">4. Delivery Support</h2>
        <p>
          If you have not received your digital onboarding email, PDF receipt, or courier tracking
          details within the stated timeline, please contact us at{" "}
          <a href={`mailto:${BUSINESS.email}`} className="text-indigo-600 font-semibold underline">
            {BUSINESS.email}
          </a>{" "}
          or WhatsApp/call <strong>{BUSINESS.phone}</strong> ({BUSINESS.hours}).
        </p>
      </section>
    </CompliancePageShell>
  );
}
