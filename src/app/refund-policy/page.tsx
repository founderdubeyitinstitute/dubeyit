import type { Metadata } from "next";
import { CompliancePageShell } from "@/components/shared/compliance-page-shell";
import { BUSINESS } from "@/config/business";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description:
    "Clear Refund and Cancellation Policy for Dubey IT Solutions / Dubey IT Institute covering booking fees, installments, IT services, hardware orders, and 5-7 business day refund processing.",
};

export default function RefundPolicyPage() {
  return (
    <CompliancePageShell
      currentPath="/refund-policy"
      eyebrow="Legal & Compliance"
      title="Refund & Cancellation Policy"
      subtitle="Transparent policy detailing seat booking fees, course installments, cancellations, and approved refund processing timelines."
    >
      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">1. General Policy</h2>
        <p>
          At{" "}
          <strong>
            {BUSINESS.entities.solutions} / {BUSINESS.entities.institute}
          </strong>
          , we publish transparent INR pricing, detailed module syllabi, and batch schedules before
          you pay. Because live seats, faculty allocations, digital onboarding resources, and custom
          engineering slots are reserved specifically for each enrolled student or client, all fees
          are governed by the rules below.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">2. Seat / Registration Booking Fee</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            The initial seat or onboarding <strong>booking fee is non-refundable</strong> once a
            slot is reserved and KYC verification begins, as it covers administrative processing,
            portal setup, and seat allocation.
          </li>
          <li>
            The booking fee is <strong>100% adjustable</strong> against your approved total course
            fee, hardware order, or project invoice upon final confirmation.
          </li>
          <li>
            If <strong>Dubey IT Institute / Solutions</strong> cancels a scheduled batch or is
            unable to deliver an accepted order prior to commencement, the full booking fee will be
            refunded or credited toward another batch at your choice.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">3. Course Fees &amp; Installments</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Before Batch Commencement:</strong> Written cancellation requests submitted at
            least 7 days before the batch start date are eligible for a refund of tuition fees paid
            <em> (excluding the non-refundable booking fee)</em> or a one-time free transfer to the
            next upcoming cohort.
          </li>
          <li>
            <strong>After Batch Commencement:</strong> Once live classes begin or digital course
            materials/syllabus packs are accessed inside the portal, tuition fees and paid
            installments are generally <strong>non-refundable</strong>. Students facing genuine
            emergencies may request a batch pause/deferral to a future cohort subject to founder
            approval.
          </li>
          <li>
            <strong>Duplicate / Accidental Overpayments:</strong> Verified duplicate transactions or
            excess amounts transferred by mistake will be refunded in full after reconciliation.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">4. IT Services &amp; Hardware Store Orders</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Custom Software / IoT Services:</strong> Milestone payments cover completed
            design, development, or prototyping work and are non-refundable once the respective
            milestone work has started or been delivered.
          </li>
          <li>
            <strong>Hardware Kits &amp; Custom PCs:</strong> Orders may be cancelled prior to
            dispatch/assembly. Dispatched hardware kits are eligible for replacement/refund only if
            received physically damaged or defective and reported with unboxing proof within 48 hours
            of delivery.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">5. Refund Processing Timeline</h2>
        <p>
          To request a cancellation or refund, email{" "}
          <a href={`mailto:${BUSINESS.email}`} className="text-indigo-600 font-semibold underline">
            {BUSINESS.email}
          </a>{" "}
          with your registered name, email, receipt number (e.g., <code>DIT-2026-XXXX</code>), and
          reason for request.
        </p>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-emerald-950 font-medium">
          Once a refund is reviewed and approved, it will be initiated within 2 business days and
          credited to the <strong>original source of payment</strong> (UPI / Bank Account / Card /
          NetBanking) within <strong>5–7 business days</strong>, depending on your bank or payment
          gateway&apos;s settlement cycle.
        </div>
      </section>
    </CompliancePageShell>
  );
}
