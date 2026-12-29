import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { BUSINESS } from "@/config/business";
import type { AppUser, BillingPlan, Course, PaymentConfig, PaymentRecord } from "@/types";

export const COMPUTER_GENERATED_DISCLAIMER =
  "This is a computer-generated document and does not require any physical signature or stamp.";

const PAGE_W = 595.28; // A4 width
const PAGE_H = 841.89; // A4 height
const MARGIN = 40;
const CONTENT_W = PAGE_W - MARGIN * 2;

const NAVY = rgb(0.039, 0.086, 0.157); // #0a1628
const SLATE_900 = rgb(0.059, 0.09, 0.165); // #0f172a
const SLATE_600 = rgb(0.278, 0.333, 0.412); // #475569
const SLATE_500 = rgb(0.392, 0.455, 0.545); // #64748b
const SLATE_200 = rgb(0.886, 0.91, 0.941); // #e2e8f0
const SLATE_50 = rgb(0.973, 0.98, 0.988); // #f8fafc
const INDIGO_BG = rgb(0.933, 0.949, 1); // #eef2ff
const INDIGO_TXT = rgb(0.216, 0.188, 0.639); // #3730a3
const EMERALD = rgb(0.02, 0.588, 0.412); // #059669
const AMBER = rgb(0.706, 0.325, 0.035); // #b45309
const WHITE = rgb(1, 1, 1);

/**
 * Standard PDF WinAnsi fonts crash if given characters outside Windows-1252 (like ₹, •, em-dash).
 * Always sanitize text before drawing.
 */
function safeText(input: unknown): string {
  return String(input ?? "")
    .replace(/\u20B9/g, "INR ")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2022/g, "*")
    .replace(/\u00A0/g, " ")
    .replace(/\r?\n/g, " ")
    .replace(/[^\x20-\x7E]/g, "");
}

function fmtINR(n: number): string {
  return `INR ${Math.round(Number(n || 0)).toLocaleString("en-IN")}`;
}

function wrapText(text: string, font: PDFFont, fontSize: number, maxWidth: number): string[] {
  const cleaned = safeText(text);
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (words.length === 0) return [""];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i++) {
    const candidate = `${current} ${words[i]}`;
    if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
      current = candidate;
    } else {
      lines.push(current);
      current = words[i];
    }
  }
  lines.push(current);
  return lines;
}

class PdfCursor {
  doc: PDFDocument;
  font: PDFFont;
  bold: PDFFont;
  page: PDFPage;
  y: number;

  constructor(doc: PDFDocument, font: PDFFont, bold: PDFFont) {
    this.doc = doc;
    this.font = font;
    this.bold = bold;
    this.page = doc.addPage([PAGE_W, PAGE_H]);
    this.y = PAGE_H - MARGIN;
  }

  ensureSpace(needed: number) {
    if (this.y - needed < 110) {
      this.page = this.doc.addPage([PAGE_W, PAGE_H]);
      this.y = PAGE_H - MARGIN;
    }
  }

  drawHeader(title: string, subtitle: string, badge: string, metaLines: string[]) {
    this.page.drawRectangle({
      x: 0,
      y: PAGE_H - 94,
      width: PAGE_W,
      height: 94,
      color: NAVY,
    });

    this.page.drawText(safeText(title), {
      x: MARGIN,
      y: PAGE_H - 36,
      size: 18,
      font: this.bold,
      color: WHITE,
    });
    this.page.drawText(safeText(subtitle), {
      x: MARGIN,
      y: PAGE_H - 53,
      size: 8.5,
      font: this.font,
      color: rgb(0.796, 0.835, 0.882),
    });
    this.page.drawText(safeText(BUSINESS.address.full), {
      x: MARGIN,
      y: PAGE_H - 66,
      size: 7.5,
      font: this.font,
      color: rgb(0.706, 0.76, 0.824),
    });
    this.page.drawText(
      safeText(`Phone: ${BUSINESS.phone}  |  Email: ${BUSINESS.email}`),
      {
        x: MARGIN,
        y: PAGE_H - 79,
        size: 7.5,
        font: this.font,
        color: rgb(0.706, 0.76, 0.824),
      }
    );

    const badgeClean = safeText(badge);
    const badgeW = Math.max(120, this.bold.widthOfTextAtSize(badgeClean, 8) + 18);
    this.page.drawRectangle({
      x: PAGE_W - MARGIN - badgeW,
      y: PAGE_H - 40,
      width: badgeW,
      height: 20,
      color: INDIGO_BG,
    });
    this.page.drawText(badgeClean, {
      x: PAGE_W - MARGIN - badgeW + 9,
      y: PAGE_H - 33,
      size: 8,
      font: this.bold,
      color: INDIGO_TXT,
    });

    let my = PAGE_H - 56;
    for (const line of metaLines) {
      const text = safeText(line);
      const tw = this.font.widthOfTextAtSize(text, 8.5);
      this.page.drawText(text, {
        x: PAGE_W - MARGIN - tw,
        y: my,
        size: 8.5,
        font: this.font,
        color: WHITE,
      });
      my -= 12;
    }

    this.y = PAGE_H - 118;
  }

  drawSectionTitle(title: string) {
    this.ensureSpace(26);
    this.page.drawText(safeText(title), {
      x: MARGIN,
      y: this.y,
      size: 11,
      font: this.bold,
      color: NAVY,
    });
    this.y -= 6;
    this.page.drawLine({
      start: { x: MARGIN, y: this.y },
      end: { x: PAGE_W - MARGIN, y: this.y },
      thickness: 0.75,
      color: SLATE_200,
    });
    this.y -= 14;
  }

  drawWrapped(text: string, size = 9, color = SLATE_600, usedFont?: PDFFont, indent = 0) {
    const f = usedFont || this.font;
    const lines = wrapText(text, f, size, CONTENT_W - indent);
    for (const line of lines) {
      this.ensureSpace(size + 5);
      this.page.drawText(line, { x: MARGIN + indent, y: this.y, size, font: f, color });
      this.y -= size + 4;
    }
  }

  drawKeyValueGrid(items: Array<[string, string]>) {
    const colW = (CONTENT_W - 14) / 2;
    for (let i = 0; i < items.length; i += 2) {
      this.ensureSpace(34);
      const rowY = this.y;
      const pair = items.slice(i, i + 2);
      pair.forEach(([label, val], colIdx) => {
        const x = MARGIN + colIdx * (colW + 14);
        this.page.drawRectangle({
          x,
          y: rowY - 26,
          width: colW,
          height: 30,
          color: SLATE_50,
          borderColor: SLATE_200,
          borderWidth: 0.6,
        });
        this.page.drawText(safeText(label).toUpperCase(), {
          x: x + 8,
          y: rowY - 7,
          size: 6.5,
          font: this.bold,
          color: SLATE_500,
        });
        const truncated = safeText(val).slice(0, 48);
        this.page.drawText(truncated, {
          x: x + 8,
          y: rowY - 19,
          size: 8.5,
          font: this.bold,
          color: SLATE_900,
        });
      });
      this.y -= 36;
    }
  }

  drawTable(headers: Array<{ label: string; w: number; align?: "left" | "right" }>, rows: Array<Array<{ text: string; bold?: boolean; color?: ReturnType<typeof rgb> }>>) {
    this.ensureSpace(28);
    this.page.drawRectangle({
      x: MARGIN,
      y: this.y - 16,
      width: CONTENT_W,
      height: 22,
      color: NAVY,
    });
    let hx = MARGIN;
    for (const h of headers) {
      const label = safeText(h.label);
      const tw = this.bold.widthOfTextAtSize(label, 8);
      const tx = h.align === "right" ? hx + h.w - tw - 8 : hx + 8;
      this.page.drawText(label, { x: tx, y: this.y - 9, size: 8, font: this.bold, color: WHITE });
      hx += h.w;
    }
    this.y -= 24;

    for (const row of rows) {
      this.ensureSpace(24);
      const cellLines = row.map((cell, idx) =>
        wrapText(cell.text, cell.bold ? this.bold : this.font, 8.2, headers[idx].w - 16)
      );
      const maxLines = Math.max(1, ...cellLines.map((l) => l.length));
      const rowH = maxLines * 11 + 10;
      this.ensureSpace(rowH);

      let cx = MARGIN;
      row.forEach((cell, idx) => {
        const f = cell.bold ? this.bold : this.font;
        const color = cell.color || SLATE_900;
        let ly = this.y - 7;
        for (const line of cellLines[idx]) {
          const tw = f.widthOfTextAtSize(line, 8.2);
          const tx = headers[idx].align === "right" ? cx + headers[idx].w - tw - 8 : cx + 8;
          this.page.drawText(line, { x: tx, y: ly, size: 8.2, font: f, color });
          ly -= 11;
        }
        cx += headers[idx].w;
      });

      this.y -= rowH;
      this.page.drawLine({
        start: { x: MARGIN, y: this.y + 4 },
        end: { x: PAGE_W - MARGIN, y: this.y + 4 },
        thickness: 0.5,
        color: SLATE_200,
      });
    }
    this.y -= 10;
  }

  drawLegalFooter(extraNote?: string) {
    const pages = this.doc.getPages();
    const last = pages[pages.length - 1];
    const baseY = 92;

    last.drawLine({
      start: { x: MARGIN, y: baseY },
      end: { x: PAGE_W - MARGIN, y: baseY },
      thickness: 0.8,
      color: SLATE_200,
    });

    last.drawText(
      safeText(
        `Official Registrations: Udyam MSME: ${BUSINESS.registrations.udyam} (${BUSINESS.registrations.udyamNic}) | Gumasta: ${BUSINESS.registrations.gumasta}`
      ),
      { x: MARGIN, y: baseY - 13, size: 7, font: this.bold, color: SLATE_900 }
    );
    last.drawText(
      safeText(`${BUSINESS.address.full} | GST: ${BUSINESS.registrations.gstStatus}`),
      { x: MARGIN, y: baseY - 24, size: 7, font: this.font, color: SLATE_600 }
    );
    if (extraNote) {
      last.drawText(safeText(extraNote).slice(0, 125), {
        x: MARGIN,
        y: baseY - 35,
        size: 7,
        font: this.font,
        color: SLATE_500,
      });
    }

    last.drawRectangle({
      x: MARGIN,
      y: 26,
      width: CONTENT_W,
      height: 20,
      color: rgb(0.945, 0.961, 0.976),
      borderColor: SLATE_200,
      borderWidth: 0.5,
    });
    const disc = safeText(COMPUTER_GENERATED_DISCLAIMER);
    const dw = this.bold.widthOfTextAtSize(disc, 7.6);
    last.drawText(disc, {
      x: (PAGE_W - dw) / 2,
      y: 33,
      size: 7.6,
      font: this.bold,
      color: NAVY,
    });
  }
}

async function createCursor(): Promise<PdfCursor> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  return new PdfCursor(doc, font, bold);
}

export async function generateReceiptPdfBuffer(
  payment: PaymentRecord,
  billingPlan?: BillingPlan | null,
  paymentConfig?: PaymentConfig | null
): Promise<Buffer> {
  const c = await createCursor();
  const dateStr = new Date(payment.createdAt).toLocaleDateString("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
  const baseAmt = typeof payment.baseAmount === "number" ? payment.baseAmount : payment.amount;
  const lateAmt = typeof payment.lateFeeAmount === "number" ? payment.lateFeeAmount : 0;
  const merchantLabel = paymentConfig?.merchantName || BUSINESS.parentBrand;

  c.drawHeader(
    merchantLabel,
    `${BUSINESS.registeredLine} | Part of ${BUSINESS.parentBrand}`,
    "NON-GST RECEIPT / INVOICE",
    [`Receipt: ${payment.receiptNumber}`, `Issued: ${dateStr}`]
  );

  c.drawSectionTitle("Payer & Payment Details");
  c.drawKeyValueGrid([
    ["Received From", payment.payerName],
    ["UTR / Transaction Ref", payment.transactionRef || payment.razorpayPaymentId || payment.method.toUpperCase()],
    ["Email Address", payment.payerEmail],
    ["Payment Mode", payment.method.replace(/_/g, " ").toUpperCase()],
    ["Phone / WhatsApp", payment.payerPhone || "N/A"],
    ["Verification Status", "VERIFIED & PAID"],
  ]);

  c.drawSectionTitle("Payment Summary");
  c.drawTable(
    [
      { label: "Description / Installment", w: CONTENT_W - 255 },
      { label: "Base Amt", w: 85, align: "right" },
      { label: "Late Fee", w: 80, align: "right" },
      { label: "Paid Now", w: 90, align: "right" },
    ],
    [
      [
        { text: payment.itemTitle, bold: true },
        { text: fmtINR(baseAmt) },
        { text: fmtINR(lateAmt) },
        { text: fmtINR(payment.amount), bold: true, color: EMERALD },
      ],
    ]
  );

  c.drawKeyValueGrid([
    ["Total Agreed Fee / Order", fmtINR(payment.totalFee)],
    ["Amount Paid (This Receipt)", fmtINR(payment.amount)],
    ["Balance Remaining", fmtINR(payment.balanceRemaining)],
    ["GST Status", "Not Applicable (Non-GST)"],
  ]);

  if (billingPlan && billingPlan.installments.length > 0) {
    c.drawSectionTitle("Payment Schedule Breakdown");
    c.drawTable(
      [
        { label: "Installment / Milestone", w: CONTENT_W - 240 },
        { label: "Due Date", w: 85 },
        { label: "Amount", w: 85, align: "right" },
        { label: "Status", w: 70, align: "right" },
      ],
      billingPlan.installments.map((inst) => [
        { text: inst.label },
        { text: inst.dueDate },
        { text: fmtINR(inst.amount) },
        {
          text: inst.status.toUpperCase(),
          bold: true,
          color: inst.status === "paid" ? EMERALD : AMBER,
        },
      ])
    );
  }

  if (paymentConfig) {
    const bankMeta: Array<[string, string]> = [
      ["Merchant UPI ID", paymentConfig.merchantUpiId || "N/A"],
      ["Bank Account Holder", paymentConfig.bankAccountHolder || merchantLabel],
    ];
    if (paymentConfig.bankName || paymentConfig.bankAccountNumber) {
      bankMeta.push([
        `Bank (${paymentConfig.bankAccountType || "Savings"})`,
        `${paymentConfig.bankName || ""}${paymentConfig.bankBranch ? ` - ${paymentConfig.bankBranch}` : ""}`.trim(),
      ]);
      if (paymentConfig.bankAccountNumber) {
        bankMeta.push([
          "Account / IFSC",
          `${paymentConfig.bankAccountNumber}${paymentConfig.bankIfsc ? ` | ${paymentConfig.bankIfsc}` : ""}`,
        ]);
      }
    }
    c.drawSectionTitle("Merchant Payment Details");
    c.drawKeyValueGrid(bankMeta);
  }

  if (payment.notes) {
    c.drawSectionTitle("Verification Notes");
    c.drawWrapped(payment.notes, 8.5, SLATE_600);
  }

  c.drawLegalFooter(
    `Fees once paid are non-refundable unless cancelled by ${merchantLabel}. Proprietor: ${BUSINESS.founder}.`
  );

  return Buffer.from(await c.doc.save());
}

export async function generateSyllabusPdfBuffer(course: Course): Promise<Buffer> {
  const c = await createCursor();
  c.drawHeader(
    BUSINESS.entities.institute,
    `Official Program Syllabus | Part of ${BUSINESS.parentBrand}`,
    course.instructorType.toUpperCase(),
    [course.duration, course.totalHours]
  );

  c.drawSectionTitle(course.title);
  c.drawWrapped(course.description, 9, SLATE_600);
  c.y -= 6;

  c.drawKeyValueGrid([
    ["Standard Program Fee", fmtINR(course.standardFee)],
    ["Delivery Mode", course.mode],
    ["Duration & Hours", `${course.duration} (${course.totalHours})`],
    ["Next Batch", course.nextBatchDate || "Upcoming"],
  ]);

  c.drawSectionTitle("Module-by-Module Curriculum");
  for (const mod of course.modules) {
    c.ensureSpace(44);
    c.page.drawText(
      safeText(`Module ${mod.moduleNumber}: ${mod.title} (${mod.durationWeeks})`),
      { x: MARGIN, y: c.y, size: 9.5, font: c.bold, color: NAVY }
    );
    c.y -= 13;
    for (const topic of mod.topics) {
      c.drawWrapped(`* ${topic}`, 8.3, SLATE_600, c.font, 10);
    }
    c.y -= 5;
  }

  c.drawLegalFooter(`Tools Covered: ${course.tools.join(", ")} | Admissions: ${BUSINESS.phone}`);
  return Buffer.from(await c.doc.save());
}

export async function generateAdmissionOnboardingPdfBuffer(
  user: AppUser,
  billingPlan?: BillingPlan | null
): Promise<Buffer> {
  const c = await createCursor();
  const isStudent = user.role === "student" || user.requestedRole === "student";
  c.drawHeader(
    BUSINESS.parentBrand,
    BUSINESS.registeredLine,
    isStudent ? "VERIFIED ADMISSION FORM" : "VERIFIED ONBOARDING FORM",
    [`UID: ${user.uid.slice(0, 12).toUpperCase()}`, `Role: ${(user.role || "member").replace(/_/g, " ").toUpperCase()}`]
  );

  const kyc = (user.kycData || {}) as Record<string, unknown>;
  const kycPairs: Array<[string, string]> = [
    ["Full Name", user.displayName],
    ["Email", user.email],
  ];
  for (const [k, v] of Object.entries(kyc)) {
    if (k === "documents" || k === "declarationAccepted" || v === undefined || v === null || String(v).trim() === "") {
      continue;
    }
    const label = k.replace(/([A-Z])/g, " $1").trim();
    kycPairs.push([label, String(v)]);
  }

  c.drawSectionTitle("Verified Applicant / Member Details");
  c.drawKeyValueGrid(kycPairs);

  if (billingPlan && billingPlan.installments.length > 0) {
    c.drawSectionTitle(`Approved Payment Structure (${billingPlan.itemTitle})`);
    c.drawTable(
      [
        { label: "Installment / Milestone", w: CONTENT_W - 240 },
        { label: "Due Date", w: 85 },
        { label: "Amount", w: 85, align: "right" },
        { label: "Status", w: 70, align: "right" },
      ],
      billingPlan.installments.map((inst) => [
        { text: inst.label },
        { text: inst.dueDate },
        { text: fmtINR(inst.amount) },
        { text: inst.status.toUpperCase(), bold: true, color: inst.status === "paid" ? EMERALD : AMBER },
      ])
    );
  }

  c.drawLegalFooter("KYC and terms declaration digitally accepted and verified by Dubey IT Group Admin.");
  return Buffer.from(await c.doc.save());
}

export async function generateWelcomeScopePdfBuffer(
  user: AppUser,
  billingPlan?: BillingPlan | null
): Promise<Buffer> {
  const c = await createCursor();
  const role = user.role || "student";
  const kyc = (user.kycData || {}) as Record<string, string>;
  const title =
    role === "student"
      ? "Welcome Pack & Batch Orientation Summary"
      : role === "client" || role === "hardware_buyer"
        ? "Order & Project Scope Confirmation"
        : "Partner / Team Policy Summary";

  c.drawHeader(
    BUSINESS.parentBrand,
    title,
    "CONFIRMED",
    [`Date: ${new Date().toLocaleDateString("en-IN")}`]
  );

  c.drawSectionTitle(`Welcome, ${user.displayName}!`);
  const intro =
    role === "student"
      ? `Your admission with ${BUSINESS.entities.institute} is officially confirmed. You now have full access to your Student Workspace, verified attendance sign-offs, fee receipts, and your lifetime My Documents vault.`
      : role === "client" || role === "hardware_buyer"
        ? `Your order or project with ${BUSINESS.entities.solutions} is confirmed. Track milestones, deliverables, approved billing schedules, and Non-GST invoices anytime in your portal.`
        : `Your verified onboarding with ${BUSINESS.parentBrand} is complete. Please follow ethical conduct, confidentiality, and payout verification policies inside your portal.`;
  c.drawWrapped(intro, 9.5, SLATE_600);
  c.y -= 8;

  const summaryItems: Array<[string, string]> = [
    ["Account Name", user.displayName],
    ["Verified Role", role.replace(/_/g, " ").toUpperCase()],
  ];
  if (kyc.selectedCourse) summaryItems.push(["Enrolled Program", kyc.selectedCourse]);
  if (kyc.preferredBatchMode) {
    summaryItems.push([
      "Batch Mode & Timing",
      `${kyc.preferredBatchMode}${kyc.preferredTiming ? ` | ${kyc.preferredTiming}` : ""}`,
    ]);
  }
  if (billingPlan) {
    summaryItems.push(["Total Approved Payable", `${fmtINR(billingPlan.finalAmount)} (${billingPlan.installments.length} installment/s)`]);
  }
  c.drawKeyValueGrid(summaryItems);

  if (kyc.projectBrief || kyc.requirementNotes) {
    c.drawSectionTitle("Confirmed Scope / Requirement");
    c.drawWrapped(kyc.projectBrief || kyc.requirementNotes, 9, SLATE_600);
  }

  c.drawLegalFooter(`Portal: ${BUSINESS.siteUrl}/portal | Support WhatsApp: ${BUSINESS.phone}`);
  return Buffer.from(await c.doc.save());
}
