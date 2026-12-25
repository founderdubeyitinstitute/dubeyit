import React from "react";
import { Document, Page, StyleSheet, Text, View } from "@react-pdf/renderer";
import { BUSINESS } from "@/config/business";
import type { Course, PaymentRecord } from "@/types";

const receiptStyles = StyleSheet.create({
  page: { padding: 36, fontSize: 10, color: "#0f172a", fontFamily: "Helvetica" },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderBottomWidth: 2,
    borderBottomColor: "#0a1628",
    paddingBottom: 14,
    marginBottom: 18,
  },
  brand: { fontSize: 18, fontWeight: 700, color: "#0a1628" },
  subBrand: { fontSize: 9, color: "#475569", marginTop: 2 },
  badge: {
    backgroundColor: "#eef2ff",
    color: "#3730a3",
    paddingHorizontal: 10,
    paddingVertical: 4,
    fontSize: 9,
    fontWeight: 700,
    borderRadius: 4,
    alignSelf: "flex-start",
  },
  section: { marginBottom: 14 },
  label: { fontSize: 8, color: "#64748b", textTransform: "uppercase", marginBottom: 2 },
  value: { fontSize: 10, color: "#0f172a", fontWeight: 700 },
  row: { flexDirection: "row", justifyContent: "space-between", gap: 16 },
  tableHeader: {
    flexDirection: "row",
    backgroundColor: "#0a1628",
    color: "#ffffff",
    paddingVertical: 7,
    paddingHorizontal: 10,
    fontSize: 9,
    fontWeight: 700,
  },
  tableRow: {
    flexDirection: "row",
    paddingVertical: 9,
    paddingHorizontal: 10,
    borderBottomWidth: 1,
    borderBottomColor: "#e2e8f0",
  },
  totalsBox: {
    marginTop: 14,
    marginLeft: "auto",
    width: 220,
    backgroundColor: "#f8fafc",
    borderWidth: 1,
    borderColor: "#cbd5e1",
    borderRadius: 6,
    padding: 10,
  },
  totalLine: { flexDirection: "row", justifyContent: "space-between", marginBottom: 4 },
  footer: {
    marginTop: 28,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: "#cbd5e1",
    fontSize: 8,
    color: "#475569",
    lineHeight: 1.5,
  },
});

const fmt = (n: number) => `INR ${n.toLocaleString("en-IN")}`;

export function ReceiptPdfDocument({ payment }: { payment: PaymentRecord }) {
  const dateStr = new Date(payment.createdAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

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
            <Text style={receiptStyles.label}>Payment Reference</Text>
            <Text style={receiptStyles.value}>
              {payment.razorpayPaymentId || payment.method.toUpperCase()}
            </Text>
            <Text style={{ fontSize: 9, color: "#334155", marginTop: 2 }}>
              Method: {payment.method.replace("_", " ").toUpperCase()}
            </Text>
            <Text style={{ fontSize: 9, color: "#059669", fontWeight: 700 }}>STATUS: PAID</Text>
          </View>
        </View>

        <View style={receiptStyles.section}>
          <View style={receiptStyles.tableHeader}>
            <Text style={{ flex: 3 }}>Description / Item</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>Total Value</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>Paid Now</Text>
          </View>
          <View style={receiptStyles.tableRow}>
            <Text style={{ flex: 3 }}>{payment.itemTitle}</Text>
            <Text style={{ flex: 1, textAlign: "right" }}>{fmt(payment.totalFee)}</Text>
            <Text style={{ flex: 1, textAlign: "right", fontWeight: 700 }}>
              {fmt(payment.amount)}
            </Text>
          </View>
        </View>

        <View style={receiptStyles.totalsBox}>
          <View style={receiptStyles.totalLine}>
            <Text style={{ color: "#475569" }}>Total Fee / Order</Text>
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

        {payment.notes ? (
          <View style={[receiptStyles.section, { marginTop: 14 }]}>
            <Text style={receiptStyles.label}>Notes</Text>
            <Text style={{ fontSize: 9, color: "#334155" }}>{payment.notes}</Text>
          </View>
        ) : null}

        <View style={receiptStyles.footer}>
          <Text style={{ fontWeight: 700, color: "#0f172a" }}>Official Registrations:</Text>
          <Text>
            Udyam MSME: {BUSINESS.registrations.udyam} ({BUSINESS.registrations.udyamNic}) |{" "}
            {BUSINESS.registrations.gumastaLabel}: {BUSINESS.registrations.gumasta}
          </Text>
          <Text style={{ marginTop: 6 }}>
            Terms: Fees once paid are non-refundable unless batch is cancelled by Dubey IT Institute.
            This is a computer-generated Non-GST receipt issued under Proprietor {BUSINESS.founder}.
          </Text>
        </View>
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
            <Text style={receiptStyles.subBrand}>Official Program Syllabus · Part of {BUSINESS.parentBrand}</Text>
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
          <Text style={{ fontSize: 10, color: "#334155", marginTop: 4, lineHeight: 1.4 }}>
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
            <Text style={{ fontSize: 10, fontWeight: 700, color: "#3730a3" }}>
              {course.mode}
            </Text>
          </View>
          <View style={{ flex: 1, backgroundColor: "#ecfdf5", padding: 10, borderRadius: 6 }}>
            <Text style={receiptStyles.label}>Duration &amp; Live Hours</Text>
            <Text style={{ fontSize: 10, fontWeight: 700, color: "#047857" }}>
              {course.duration} · {course.totalHours}
            </Text>
          </View>
        </View>

        <View style={receiptStyles.section}>
          <Text style={{ fontSize: 12, fontWeight: 700, marginBottom: 8 }}>Module-by-Module Curriculum</Text>
          {course.modules.map((mod) => (
            <View
              key={mod.id}
              style={{
                borderWidth: 1,
                borderColor: "#e2e8f0",
                borderRadius: 6,
                padding: 10,
                marginBottom: 8,
              }}
            >
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <Text style={{ fontSize: 10.5, fontWeight: 700, color: "#0a1628" }}>
                  Module {mod.moduleNumber}: {mod.title}
                </Text>
                <Text style={{ fontSize: 8.5, color: "#4f46e5", fontWeight: 700 }}>
                  {mod.durationWeeks}
                </Text>
              </View>
              {mod.topics.map((topic, idx) => (
                <Text key={idx} style={{ fontSize: 9, color: "#334155", marginTop: 3 }}>
                  • {topic}
                </Text>
              ))}
            </View>
          ))}
        </View>

        <View style={receiptStyles.footer}>
          <Text style={{ fontWeight: 700 }}>Tools Covered: {course.tools.join(", ")}</Text>
          <Text style={{ marginTop: 4 }}>
            Admissions & Counseling: {BUSINESS.phone} | {BUSINESS.email} | Udyam MSME:{" "}
            {BUSINESS.registrations.udyam}
          </Text>
        </View>
      </Page>
    </Document>
  );
}
