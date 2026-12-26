import React from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { BUSINESS } from "@/config/business";
import type { AppUser, BillingPlan, Course, PaymentRecord } from "@/types";

export const COMPUTER_GENERATED_DISCLAIMER =
  "This is a computer-generated document and does not require any physical signature or stamp.";

const receiptStyles = StyleSheet.create({
  page: { padding: 36, fontSize: 9.5, color: "#0f172a", fontFamily: "Helvetica" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 2,
    borderBottomColor: "#0a1628",
    paddingBottom: 14,
    marginBottom: 16,
  },
  brand: { fontSize: 18, fontWeight: 700, color: "#0a1628" },
  subBrand: { fontSize: 8.5, color: "#475569", marginTop: 2 },
  badge: {
    backgroundColor: "#eef2ff",
    color: "#3730a3",
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 8.5,
    fontWeight: 700,
    borderRadius: 4,
    alignSelf: "flex-start",
  },
  section: { marginBottom: 13 },
  label: { fontSize: 7.5, color: "#64748b", textTransform: "uppercase", marginBottom: 2 },
  value: { fontSize: 10, color: "#0f172a", fontWeight: 700 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 16 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#0a1628",
    color: "#ffffff",
    paddingVertical: 7,
    paddingHorizontal: 10,
    fontSize: 8.5,
    fontWeight: 700,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  totalsBox: {
    marginTop: 12,
    marginLeft: "auto",
    width: 240,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 6,
    padding: 10,
  },
  totalLine: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  gridBox: {
    flexDirection: "row",
    flexWrap: "wrap",
    borderWidth: 1,
    borderColor: "#e2e8f0",
    borderRadius: 6,
    padding: 10,
    backgroundColor: "#f8fafc",
  },
  gridCell: {
    width: "50%",
    paddingRight: 10,
    marginBottom: 8,
  },
  footer: {
    marginTop: 22,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "#cbd5e1",
    fontSize: 7.8,
    color: "#475569",
    lineHeight: 1.45,
  },
  disclaimer: {
    marginTop: 6,
    padding: 6,
    backgroundColor: "#f1f5f9",
    borderRadius: 4,
    fontSize: 7.8,
    fontWeight: 700,
    color: "#0f172a",
    textAlign: "center",
  },
});

const fmt = (n: number) => `INR ${Number(n || 0).toLocaleString("en-IN")}`;

function PdfLegalFooter({ extraNote }: { extraNote?: string }) {
  return (
    <View style={receiptStyles.footer}>
      <Text style={{ fontWeight: 700, color: "#0f172a" }}>Official Registrations:</Text>
      <Text>
        Udyam MSME: {BUSINESS.registrations.udyam} ({BUSINESS.registrations.udyamNic}) |{" "}
        {BUSINESS.registrations.gumastaLabel}: {BUSINESS.registrations.gumasta}
      </Text>
      <Text>
        {BUSINESS.address.full} | GST Status: {BUSINESS.registrations.gstStatus}
      </Text>
      {extraNote ? <Text style={{ marginTop: 4 }}>{extraNote}</Text> : null}
      <Text style={receiptStyles.disclaimer}>{COMPUTER_GENERATED_DISCLAIMER}</Text>
    </View>
  );
}

export function ReceiptPdfDocument({
  payment,
  billingPlan,
}: {
  payment: PaymentRecord;
  billingPlan?: BillingPlan | null;
}) {
  const dateStr = new Date(payment.createdAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

  const baseAmt = typeof payment.baseAmount === "number" ? payment.baseAmount : payment.amount;
  const lateAmt = typeof payment.lateFeeAmount === "number" ? payment.lateFeeAmount : 0;

  return (
    <Document>
      <Page size="A4" style={receiptStyles.page}>
        <View style={receiptStyles.header}>
          <View style={{ maxWidth: 340 }}>
            <Text style={receiptStyles.brand}>{BUSINESS.parentBrand}</Text>
            <Text style={receiptStyles.subBrand}>{BUSINESS.registeredLine}</Text>
            <Text style={receiptStyles.subBrand}>{BUSINESS.address.full}</Text>
            <Text style={receiptStyles.subBrand}>
              Phone: {BUSINESS.phone} | Email: {BUSINESS.email}
            </Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={receiptStyles.badge}>NON-GST RECEIPT / INVOICE</Text>
            <Text style={{ fontSize: 12, fontWeight: 700, marginTop: 8 }}>
              {payment.receiptNumber}
            </Text>
            <Text style={receiptStyles.subBrand}>Issued: {dateStr}</Text>
          </View>
        </View>

        <View style={[receiptStyles.section, receiptStyles.row]}>
          <View style={{ flex: 1 }}>
            <Text style={receiptStyles.label}>Received From</Text>
            <Text style={receiptStyles.value}>{payment.payerName}</Text>
            <Text style={{ fontSize: 9, color: "#334155", marginTop: 2 }}>{payment.payerEmail}</Text>
            {payment.payerPhone ? (
              <Text style={{ fontSize: 9, color: "#334155" }}>{payment.payerPhone}</Text>
            ) : null}
          </View>
          <View style={{ flex: 1, alignItems: "flex-end" }}>
            <Text style={receiptStyles.label}>Transaction / UTR Reference</Text>
            <Text style={receiptStyles.value}>
              {payment.transactionRef || payment.razorpayPaymentId || payment.method.toUpperCase()}
            </Text>
            <Text style={{ fontSize: 9, color: "#334155", marginTop: 2 }}>
              Mode: {payment.method.replace("_", " ").toUpperCase()}
            </Text>
            <Text style={{ fontSize: 9, color: "#059669", fontWeight: 700 }}>
              STATUS: VERIFIED &amp; PAID
            </Text>
          </View>
        </View>

        <View style={receiptStyles.section}>
          <View style={receiptStyles.tableHeader}>
            <Text style={{ flex: 3 }}>Description / Installment</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>Base Amt</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>Late Fee</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>Paid Now</Text>
          </View>
          <View style={receiptStyles.tableRow}>
            <Text style={{ flex: 3 }}>{payment.itemTitle}</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>{fmt(baseAmt)}</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>{fmt(lateAmt)}</Text>
            <Text style={{ flex: 1, textAlign: "right", fontWeight: 700 }}>
              {fmt(payment.amount)}
            </Text>
          </View>
        </View>

        <View style={receiptStyles.totalsBox}>
          <View style={receiptStyles.totalLine}>
            <Text style={{ color: "#475569" }}>Total Agreed Fee / Order</Text>
            <Text>{fmt(payment.totalFee)}</Text>
          </View>
          <View style={receiptStyles.totalLine}>
            <Text style={{ color: "#059669", fontWeight: 700 }}>Amount Paid (This Receipt)</Text>
            <Text style={{ color: "#059669", fontWeight: 700 }}>{fmt(payment.amount)}</Text>
          </View>
          <View style={receiptStyles.totalLine}>
            <Text style={{ color: "#475569" }}>Balance Remaining</Text>
            <Text style={{ fontWeight: 700 }}>{fmt(payment.balanceRemaining)}</Text>
          </View>
          <Text style={{ fontSize: 7.5, color: "#64748b", marginTop: 6 }}>
            GST: Not Applicable (Unregistered / Non-GST Format)
          </Text>
        </View>

        {billingPlan && billingPlan.installments.length > 0 ? (
          <View style={[receiptStyles.section, { marginTop: 14 }]}>
            <Text style={{ fontSize: 10, fontWeight: 700, marginBottom: 6 }}>
              Payment Schedule Breakdown
            </Text>
            <View style={receiptStyles.tableHeader}>
              <Text style={{ flex: 2.5 }}>Installment / Milestone</Text>
              <Text style={{ flex: 1.2 }}>Due Date</Text>
              <Text style={{ flex: 1, textAlign: "right" }}>Amount</Text>
              <Text style={{ flex: 1, textAlign: "right" }}>Status</Text>
            </View>
            {billingPlan.installments.map((inst) => (
              <View key={inst.id} style={receiptStyles.tableRow}>
                <Text style={{ flex: 2.5 }}>{inst.label}</Text>
                <Text style={{ flex: 1.2 }}>{inst.dueDate}</Text>
                <Text style={{ flex: 1, textAlign: "right" }}>{fmt(inst.amount)}</Text>
                <Text
                  style={{
                    flex: 1,
                    textAlign: "right",
                    fontWeight: 700,
                    color: inst.status === "paid" ? "#059669" : "#b45309",
                  }}
                >
                  {inst.status.toUpperCase()}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {payment.notes ? (
          <View style={[receiptStyles.section, { marginTop: 8 }]}>
            <Text style={receiptStyles.label}>Remarks / Verification Note</Text>
            <Text style={{ fontSize: 8.5, color: "#334155" }}>{payment.notes}</Text>
          </View>
        ) : null}

        <PdfLegalFooter
          extraNote={`Fees once paid are non-refundable unless cancelled by ${BUSINESS.parentBrand}. Issued under Proprietor ${BUSINESS.founder}.`}
        />
      </Page>
    </Document>
  );
}

export function SyllabusPdfDocument({ course }: { course: Course }) {
  return (
    <Document>
      <Page size="A4" style={receiptStyles.page}>
        <View style={receiptStyles.header}>
          <View style={{ maxWidth: 360 }}>
            <Text style={receiptStyles.brand}>{BUSINESS.entities.institute}</Text>
            <Text style={receiptStyles.subBrand}>
              Official Program Syllabus · Part of {BUSINESS.parentBrand}
            </Text>
            <Text style={receiptStyles.subBrand}>{BUSINESS.address.full}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={receiptStyles.badge}>{course.instructorType.toUpperCase()}</Text>
            <Text style={{ fontSize: 9, marginTop: 6, color: "#334155" }}>{course.duration}</Text>
            <Text style={{ fontSize: 9, color: "#334155" }}>{course.totalHours}</Text>
          </View>
        </View>

        <View style={receiptStyles.section}>
          <Text style={{ fontSize: 16, fontWeight: 700, color: "#0a1628" }}>{course.title}</Text>
          <Text style={{ fontSize: 9.5, color: "#334155", marginTop: 4, lineHeight: 1.4 }}>
            {course.description}
          </Text>
        </View>

        <View style={[receiptStyles.section, receiptStyles.row]}>
          <View style={{ flex: 1, backgroundColor: "#f8fafc", padding: 10, borderRadius: 6 }}>
            <Text style={receiptStyles.label}>Standard Program Fee</Text>
            <Text style={receiptStyles.value}>{fmt(course.standardFee)}</Text>
          </View>
          <View style={{ flex: 1, backgroundColor: "#eef2ff", padding: 10, borderRadius: 6 }}>
            <Text style={receiptStyles.label}>Delivery Mode</Text>
            <Text style={{ fontSize: 9.5, fontWeight: 700, color: "#3730a3" }}>
              {course.mode}
            </Text>
          </View>
          <View style={{ flex: 1, backgroundColor: "#ecfdf5", padding: 10, borderRadius: 6 }}>
            <Text style={receiptStyles.label}>Duration &amp; Live Hours</Text>
            <Text style={{ fontSize: 9.5, fontWeight: 700, color: "#047857" }}>
              {course.duration} · {course.totalHours}
            </Text>
          </View>
        </View>

        <View style={receiptStyles.section}>
          <Text style={{ fontSize: 11.5, fontWeight: 700, marginBottom: 8 }}>
            Module-by-Module Curriculum
          </Text>
          {course.modules.map((mod) => (
            <View
              key={mod.id}
              style={{
                borderWidth: 1,
                borderColor: "#e2e8f0",
                borderRadius: 6,
                padding: 9,
                marginBottom: 7,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 10, fontWeight: 700, color: "#0a1628" }}>
                  Module {mod.moduleNumber}: {mod.title}
                </Text>
                <Text style={{ fontSize: 8.5, color: "#4f46e5", fontWeight: 700 }}>
                  {mod.durationWeeks}
                </Text>
              </View>
              {mod.topics.map((topic, idx) => (
                <Text key={idx} style={{ fontSize: 8.5, color: "#334155", marginTop: 2.5 }}>
                  • {topic}
                </Text>
              ))}
            </View>
          ))}
        </View>

        <PdfLegalFooter
          extraNote={`Tools Covered: ${course.tools.join(", ")} | Admissions: ${BUSINESS.phone}`}
        />
      </Page>
    </Document>
  );
}

export function AdmissionOnboardingPdfDocument({
  user,
  billingPlan,
}: {
  user: AppUser;
  billingPlan?: BillingPlan | null;
}) {
  const isStudent = user.role === "student" || user.requestedRole === "student";
  const kyc = (user.kycData || {}) as Record<string, unknown>;
  const entries = Object.entries(kyc).filter(
    ([key, val]) =>
      key !== "documents" &&
      key !== "declarationAccepted" &&
      val !== undefined &&
      val !== null &&
      String(val).trim() !== ""
  );

  return (
    <Document>
      <Page size="A4" style={receiptStyles.page}>
        <View style={receiptStyles.header}>
          <View style={{ maxWidth: 340 }}>
            <Text style={receiptStyles.brand}>{BUSINESS.parentBrand}</Text>
            <Text style={receiptStyles.subBrand}>{BUSINESS.registeredLine}</Text>
            <Text style={receiptStyles.subBrand}>{BUSINESS.address.full}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={receiptStyles.badge}>
              {isStudent ? "VERIFIED ADMISSION FORM" : "VERIFIED ONBOARDING FORM"}
            </Text>
            <Text style={{ fontSize: 9, fontWeight: 700, marginTop: 6 }}>
              UID: {user.uid.slice(0, 12).toUpperCase()}
            </Text>
            <Text style={receiptStyles.subBrand}>
              Role: {(user.role || "member").replace("_", " ").toUpperCase()}
            </Text>
          </View>
        </View>

        <View style={receiptStyles.section}>
          <Text style={{ fontSize: 12, fontWeight: 700, marginBottom: 6 }}>
            Applicant / Member Profile
          </Text>
          <View style={receiptStyles.gridBox}>
            <View style={receiptStyles.gridCell}>
              <Text style={receiptStyles.label}>Full Name</Text>
              <Text style={receiptStyles.value}>{user.displayName}</Text>
            </View>
            <View style={receiptStyles.gridCell}>
              <Text style={receiptStyles.label}>Email</Text>
              <Text style={receiptStyles.value}>{user.email}</Text>
            </View>
            {entries.map(([key, val]) => (
              <View key={key} style={receiptStyles.gridCell}>
                <Text style={receiptStyles.label}>
                  {key.replace(/([A-Z])/g, " $1").trim()}
                </Text>
                <Text style={{ fontSize: 9, color: "#0f172a" }}>{String(val)}</Text>
              </View>
            ))}
          </View>
        </View>

        {billingPlan ? (
          <View style={receiptStyles.section}>
            <Text style={{ fontSize: 11, fontWeight: 700, marginBottom: 6 }}>
              Approved Payment Structure ({billingPlan.itemTitle})
            </Text>
            <View style={receiptStyles.tableHeader}>
              <Text style={{ flex: 2.5 }}>Installment / Milestone</Text>
              <Text style={{ flex: 1.2 }}>Due Date</Text>
              <Text style={{ flex: 1, textAlign: "right" }}>Amount</Text>
              <Text style={{ flex: 1, textAlign: "right" }}>Status</Text>
            </View>
            {billingPlan.installments.map((inst) => (
              <View key={inst.id} style={receiptStyles.tableRow}>
                <Text style={{ flex: 2.5 }}>{inst.label}</Text>
                <Text style={{ flex: 1.2 }}>{inst.dueDate}</Text>
                <Text style={{ flex: 1, textAlign: "right" }}>{fmt(inst.amount)}</Text>
                <Text
                  style={{
                    flex: 1,
                    textAlign: "right",
                    fontWeight: 700,
                    color: inst.status === "paid" ? "#059669" : "#b45309",
                  }}
                >
                  {inst.status.toUpperCase()}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        <PdfLegalFooter extraNote="KYC & terms declaration digitally accepted and verified by Dubey IT Group Admin." />
      </Page>
    </Document>
  );
}

export function WelcomeScopeSummaryPdfDocument({
  user,
  billingPlan,
}: {
  user: AppUser;
  billingPlan?: BillingPlan | null;
}) {
  const role = user.role || "student";
  const kyc = (user.kycData || {}) as Record<string, string>;

  const title =
    role === "student"
      ? "Welcome Pack & Batch Orientation Summary"
      : role === "client" || role === "hardware_buyer"
        ? "Order & Project Scope Confirmation Summary"
        : "Partner / Team Policy & Agreement Summary";

  return (
    <Document>
      <Page size="A4" style={receiptStyles.page}>
        <View style={receiptStyles.header}>
          <View style={{ maxWidth: 350 }}>
            <Text style={receiptStyles.brand}>{BUSINESS.parentBrand}</Text>
            <Text style={receiptStyles.subBrand}>{title}</Text>
            <Text style={receiptStyles.subBrand}>{BUSINESS.address.full}</Text>
          </View>
          <View style={{ alignItems: "flex-end" }}>
            <Text style={receiptStyles.badge}>CONFIRMED</Text>
            <Text style={{ fontSize: 9, marginTop: 6, color: "#334155" }}>
              Date: {new Date().toLocaleDateString("en-IN")}
            </Text>
          </View>
        </View>

        <View style={receiptStyles.section}>
          <Text style={{ fontSize: 13, fontWeight: 700, color: "#0a1628" }}>
            Welcome, {user.displayName}!
          </Text>
          <Text style={{ fontSize: 9.5, color: "#334155", marginTop: 6, lineHeight: 1.5 }}>
            {role === "student"
              ? `Your admission with ${BUSINESS.entities.institute} is officially confirmed. You now have full access to your Student Workspace, verified 2-step attendance sign-offs, fee receipts, and your lifetime My Documents vault.`
              : role === "client" || role === "hardware_buyer"
                ? `Your order / project with ${BUSINESS.entities.solutions} is confirmed. Track progress milestones, deliverables, approved billing schedules, and Non-GST invoices anytime in your portal.`
                : `Your verified onboarding with ${BUSINESS.parentBrand} is complete. Please follow ethical conduct, confidentiality, and payout verification policies documented inside your portal.`}
          </Text>
        </View>

        <View style={receiptStyles.gridBox}>
          <View style={receiptStyles.gridCell}>
            <Text style={receiptStyles.label}>Member / Account</Text>
            <Text style={receiptStyles.value}>{user.displayName}</Text>
          </View>
          <View style={receiptStyles.gridCell}>
            <Text style={receiptStyles.label}>Verified Role</Text>
            <Text style={receiptStyles.value}>{role.replace("_", " ").toUpperCase()}</Text>
          </View>
          {kyc.selectedCourse ? (
            <View style={receiptStyles.gridCell}>
              <Text style={receiptStyles.label}>Enrolled Program</Text>
              <Text style={receiptStyles.value}>{kyc.selectedCourse}</Text>
            </View>
          ) : null}
          {kyc.preferredBatchMode ? (
            <View style={receiptStyles.gridCell}>
              <Text style={receiptStyles.label}>Batch Mode / Timing</Text>
              <Text style={receiptStyles.value}>
                {kyc.preferredBatchMode} {kyc.preferredTiming ? `· ${kyc.preferredTiming}` : ""}
              </Text>
            </View>
          ) : null}
          {kyc.projectBrief || kyc.requirementNotes ? (
            <View style={{ width: "100%", marginTop: 4 }}>
              <Text style={receiptStyles.label}>Confirmed Scope / Requirement</Text>
              <Text style={{ fontSize: 9, color: "#0f172a", lineHeight: 1.4 }}>
                {kyc.projectBrief || kyc.requirementNotes}
              </Text>
            </View>
          ) : null}
          {billingPlan ? (
            <View style={{ width: "100%", marginTop: 8 }}>
              <Text style={receiptStyles.label}>Total Approved Payable Amount</Text>
              <Text style={receiptStyles.value}>
                {fmt(billingPlan.finalAmount)} ({billingPlan.installments.length} installment/s)
              </Text>
            </View>
          ) : null}
        </View>

        <PdfLegalFooter
          extraNote={`Portal Login: ${BUSINESS.siteUrl}/portal | Support WhatsApp: ${BUSINESS.phone}`}
        />
      </Page>
    </Document>
  );
}
