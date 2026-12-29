import type { Metadata } from "next";
import { CompliancePageShell } from "@/components/shared/compliance-page-shell";
import { BUSINESS } from "@/config/business";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description:
    "Terms and Conditions for enrollment, courses, IT services, hardware kits, intellectual property, and governing law at Dubey IT Solutions / Dubey IT Institute.",
};

export default function TermsAndConditionsPage() {
  return (
    <CompliancePageShell
      currentPath="/terms-and-conditions"
      eyebrow="Legal & Compliance"
      title="Terms & Conditions"
      subtitle="Terms governing access to our website, training programs, portal workspaces, IT development services, and hardware store orders."
    >
      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">1. Acceptance of Terms</h2>
        <p>
          By accessing <strong>{BUSINESS.siteUrl}</strong>, registering on our portal, enrolling in
          any course, placing a hardware order, or engaging{" "}
          <strong>
            {BUSINESS.entities.solutions} / {BUSINESS.entities.institute}
          </strong>{" "}
          for IT services, you agree to be bound by these Terms &amp; Conditions, our Privacy Policy,
          Refund Policy, and Service Delivery Policy.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">2. Enrollment, KYC &amp; Course Access</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            All enrollments and service engagements require accurate registration and KYC details.
            Submission of false identity information or duplicate/fabricated payment UTR references
            may result in immediate account suspension.
          </li>
          <li>
            Live batch schedules, portal modules, and Lifetime Document Vault access are activated
            upon verification of the applicable booking fee or approved installment payment.
          </li>
          <li>
            Course access is personal and non-transferable. Sharing portal credentials, live meeting
            links, or paid course recordings with unauthorized third parties is strictly prohibited.
          </li>
          <li>
            All published fees and prices are stated transparently in <strong>Indian Rupees (INR)</strong>.
            As a Non-GST registered entity, official receipts are issued in Non-GST invoice format.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">3. Payments, Installments &amp; Late Fees</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            Payments may be completed through Direct Business UPI / Bank Transfer or Razorpay (when
            enabled in checkout). Installment schedules and discounts are valid only when formally
            assigned inside the portal by Administration.
          </li>
          <li>
            Overdue installments may attract late fees strictly according to the grace period and
            policy displayed inside the student/client portal prior to payment.
          </li>
          <li>
            Official PDF receipts generated via our platform are computer-generated and stored
            permanently inside the user&apos;s portal Document Vault.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">4. Code of Conduct</h2>
        <p>
          Students, trainees, clients, and partners must maintain respectful, professional conduct
          during live classes, lab sessions, online chats, and project collaborations. Harassment,
          plagiarism of assessments, disruption of live sessions, or misuse of institute hardware/lab
          equipment may lead to termination of access without refund.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">5. Intellectual Property</h2>
        <p>
          All course curricula, syllabus PDFs, lecture notes, presentation slides, code templates,
          portal software, logos, and branding belong exclusively to{" "}
          <strong>{BUSINESS.entities.institute} / {BUSINESS.entities.solutions}</strong> unless
          explicitly licensed otherwise. Reproducing, reselling, or redistributing training material
          without prior written consent is prohibited. For custom software/IT client projects, final
          deliverable ownership transfers upon full settlement of agreed project invoices.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">6. Limitation of Liability</h2>
        <p>
          While we maintain high standards in training delivery, embedded hardware testing, and
          software engineering, we do not guarantee specific job offers, salary outcomes, or
          third-party platform uptime. To the maximum extent permitted by law, total liability for
          any claim arising out of a service or course shall not exceed the actual amount paid by
          the user for that specific course, order, or invoice.
        </p>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900">7. Governing Law &amp; Jurisdiction</h2>
        <p>
          These Terms &amp; Conditions shall be governed by and construed in accordance with the laws
          of India. Any dispute arising out of or relating to these terms, payments, courses, or
          services shall be subject to the exclusive jurisdiction of the competent courts located in{" "}
          <strong>Thane, Maharashtra, India</strong>.
        </p>
      </section>
    </CompliancePageShell>
  );
}
