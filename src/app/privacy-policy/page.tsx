import type { Metadata } from "next";
import { CompliancePageShell } from "@/components/shared/compliance-page-shell";
import { BUSINESS } from "@/config/business";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "Official Privacy Policy for Dubey IT Solutions / Dubey IT Institute covering data collection, Firebase security, payment protection, and user rights.",
};

export default function PrivacyPolicyPage() {
  return (
    <CompliancePageShell
      currentPath="/privacy-policy"
      eyebrow="Legal & Compliance"
      title="Privacy Policy"
      subtitle="How Dubey IT Solutions and Dubey IT Institute collect, use, protect, and safeguard your personal, academic, and payment information."
    >
      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">1. Who We Are</h2>
        <p>
          This website (<strong>{BUSINESS.siteUrl}</strong>) is owned and operated by{" "}
          <strong>
            {BUSINESS.entities.solutions} / {BUSINESS.entities.institute}
          </strong>{" "}
          ({BUSINESS.parentBrand}), a proprietorship founded by <strong>{BUSINESS.founder}</strong>,
          registered at {BUSINESS.address.full}.
        </p>
        <p>
          We are registered under Udyam MSME (<strong>{BUSINESS.registrations.udyam}</strong>) and
          Maharashtra Shops &amp; Establishments / Gumasta (
          <strong>{BUSINESS.registrations.gumasta}</strong>).
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">2. Information We Collect</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>
            <strong>Identity &amp; Contact Information:</strong> Full name, email address, phone /
            WhatsApp number, mailing/billing address, date of birth (for student admissions), and
            guardian/emergency contact details where required.
          </li>
          <li>
            <strong>Academic &amp; Onboarding Records:</strong> Selected course/service, batch
            preferences, educational qualifications, attendance logs, and KYC documents submitted
            voluntarily through our secure onboarding portal.
          </li>
          <li>
            <strong>Payment Verification Metadata:</strong> 12-digit UPI UTR / transaction reference
            numbers, payment app used, optional payment screenshots, installment schedules, and
            gateway order/payment IDs (such as Razorpay Order ID and Payment ID).
          </li>
          <li>
            <strong>Technical &amp; Usage Data:</strong> Standard session cookies required for
            authenticated portal access, basic browser/device metadata, and anonymized site
            analytics for improving learning and service delivery.
          </li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">3. How We Use Your Information</h2>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>To verify registrations, complete course/client/partner onboarding, and grant portal access.</li>
          <li>To verify fee or order payments, update installment ledgers, and issue official Non-GST PDF receipts.</li>
          <li>To store verified admission documents and receipts inside your private Lifetime Document Vault.</li>
          <li>To send payment confirmations, batch schedules, reminders, and weekly parent progress reports via email/WhatsApp.</li>
          <li>To fulfill hardware kit shipments or IT project deliverables and respond to support inquiries.</li>
        </ul>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">4. Firebase &amp; Payment Security</h2>
        <p>
          All application data is hosted on <strong>Google Firebase (Cloud Firestore &amp; Firebase Auth)</strong>{" "}
          protected by strict role-based security rules and HTTPS/TLS encryption in transit. User
          documents, receipts, and payment records are isolated strictly to the authenticated owner
          and authorized administrators.
        </p>
        <p>
          When online card/UPI/netbanking payments are processed via <strong>Razorpay</strong> (when
          enabled), sensitive financial credentials (card numbers, CVV, UPI PINs, or netbanking
          passwords) are handled directly by Razorpay&apos;s PCI-DSS compliant checkout and are{" "}
          <strong>never stored on our servers</strong>. We verify payment authenticity using
          cryptographic HMAC-SHA256 signatures and store only transaction IDs, receipts, and ledger
          summaries.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">5. Zero Third-Party Data Selling</h2>
        <p>
          We <strong>never sell, rent, trade, or monetize</strong> your personal, student, parent,
          or client data to any third-party advertiser, broker, or marketing agency. Data is shared
          only with essential infrastructure providers required to operate our platform (Firebase,
          Razorpay for payments when used, and SMTP/email delivery for receipts and notifications)
          or when legally mandated by Indian law enforcement/regulatory authorities.
        </p>
      </section>

      <section className="space-y-2.5">
        <h2 className="text-lg font-bold text-slate-900">6. Data Retention &amp; Your Rights</h2>
        <p>
          Financial receipts, fee ledgers, and compliance records are retained for statutory
          accounting purposes. Under applicable Indian data protection guidelines, you may request:
        </p>
        <ul className="list-disc pl-5 space-y-1.5">
          <li>Access to or a copy of the personal data held under your account.</li>
          <li>Correction of inaccurate contact or profile details.</li>
          <li>Deletion of non-statutory personal account data (subject to completion of pending dues or legal retention obligations).</li>
        </ul>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-bold text-slate-900">7. Contact Grievance Officer</h2>
        <p>
          For any privacy question, data access request, or concern, contact:{" "}
          <strong>{BUSINESS.founder}</strong> at{" "}
          <a href={`mailto:${BUSINESS.email}`} className="text-indigo-600 font-semibold underline">
            {BUSINESS.email}
          </a>{" "}
          or call/WhatsApp <strong>{BUSINESS.phone}</strong>.
        </p>
      </section>
    </CompliancePageShell>
  );
}
