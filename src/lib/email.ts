import { Resend } from "resend";
import { BUSINESS } from "@/config/business";
import { formatINR } from "@/lib/utils";
import type { PaymentRecord } from "@/types";

function getResendClient(): Resend | null {
  const key = process.env.RESEND_API_KEY;
  if (!key || key.startsWith("re_xxx")) return null;
  return new Resend(key);
}

const FROM_EMAIL = process.env.RESEND_FROM_EMAIL || `Dubey IT Group <no-reply@dubeyitgroup.in>`;

export async function sendReceiptEmail(params: {
  payment: PaymentRecord;
  pdfBuffer?: Buffer;
}): Promise<{ sent: boolean; mode: "live" | "fallback-log"; id?: string }> {
  const resend = getResendClient();
  const { payment, pdfBuffer } = params;

  if (!resend) {
    console.info("[Resend Fallback] Receipt email skipped (no API key):", {
      to: payment.payerEmail,
      receipt: payment.receiptNumber,
      amount: payment.amount,
    });
    return { sent: true, mode: "fallback-log" };
  }

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
      <div style="background:#0a1628;color:#ffffff;padding:24px;">
        <h1 style="margin:0;font-size:20px;">${BUSINESS.parentBrand}</h1>
        <p style="margin:6px 0 0;color:#cbd5e1;font-size:13px;">Official Non-GST Payment Receipt · ${payment.receiptNumber}</p>
      </div>
      <div style="padding:24px;">
        <p style="margin-top:0;">Dear <strong>${payment.payerName}</strong>,</p>
        <p>Thank you for your payment to <strong>${BUSINESS.registeredLine}</strong>. Your transaction has been verified.</p>
        <table style="width:100%;border-collapse:collapse;margin:18px 0;font-size:14px;">
          <tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#475569;">Receipt Number</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${payment.receiptNumber}</td></tr>
          <tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#475569;">Purpose</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right;">${payment.itemTitle}</td></tr>
          <tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#475569;">Amount Paid</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:700;color:#059669;">${formatINR(payment.amount)}</td></tr>
          <tr><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;color:#475569;">Balance Remaining</td><td style="padding:8px 0;border-bottom:1px solid #e2e8f0;text-align:right;">${formatINR(payment.balanceRemaining)}</td></tr>
          <tr><td style="padding:8px 0;color:#475569;">Payment Method</td><td style="padding:8px 0;text-align:right;text-transform:uppercase;">${payment.method.replace("_", " ")}</td></tr>
        </table>
        <p style="font-size:12px;color:#64748b;">Udyam MSME: ${BUSINESS.registrations.udyam} | Gumasta: ${BUSINESS.registrations.gumasta}<br/>GSTIN: ${BUSINESS.registrations.gstStatus}</p>
        <p style="font-size:12px;color:#64748b;margin-bottom:0;">${BUSINESS.address.full}<br/>Phone/WhatsApp: ${BUSINESS.phone}</p>
      </div>
    </div>
  `;

  const response = await resend.emails.send({
    from: FROM_EMAIL,
    to: [payment.payerEmail],
    bcc: process.env.ADMIN_NOTIFICATION_EMAIL ? [process.env.ADMIN_NOTIFICATION_EMAIL] : undefined,
    subject: `Payment Receipt ${payment.receiptNumber} — ${BUSINESS.parentBrand}`,
    html,
    attachments: pdfBuffer
      ? [{ filename: `${payment.receiptNumber}.pdf`, content: pdfBuffer }]
      : undefined,
  });

  return { sent: !response.error, mode: "live", id: response.data?.id };
}

export async function sendWeeklyParentReportEmail(params: {
  parentEmail: string;
  parentName: string;
  studentName: string;
  courseTitle: string;
  attendancePct: number;
  topicsCovered: string[];
  pendingFee: number;
}): Promise<{ sent: boolean; mode: "live" | "fallback-log" }> {
  const resend = getResendClient();
  if (!resend) {
    console.info("[Resend Fallback] Weekly Parent Report:", params);
    return { sent: true, mode: "fallback-log" };
  }

  const topicsList = params.topicsCovered.length
    ? params.topicsCovered.map((t) => `<li style="margin:4px 0;">${t}</li>`).join("")
    : "<li>No new signed-off topics logged this week.</li>";

  const response = await resend.emails.send({
    from: FROM_EMAIL,
    to: [params.parentEmail],
    subject: `Weekly Progress Report: ${params.studentName} — Dubey IT Institute`,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;color:#0f172a;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:#1e1b4b;color:#fff;padding:22px 24px;">
          <h2 style="margin:0;font-size:18px;">Weekly Student Progress Report</h2>
          <p style="margin:4px 0 0;color:#c7d2fe;font-size:13px;">${BUSINESS.entities.institute} · Sunday 7:00 PM IST Update</p>
        </div>
        <div style="padding:24px;">
          <p style="margin-top:0;">Namaste <strong>${params.parentName}</strong>,</p>
          <p>Here is the verified weekly learning summary for <strong>${params.studentName}</strong> (${params.courseTitle}):</p>
          <div style="display:flex;gap:12px;margin:16px 0;">
            <div style="flex:1;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;">
              <div style="font-size:11px;color:#64748b;text-transform:uppercase;">Attendance</div>
              <div style="font-size:22px;font-weight:700;color:#4f46e5;">${params.attendancePct}%</div>
            </div>
            <div style="flex:1;background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;">
              <div style="font-size:11px;color:#64748b;text-transform:uppercase;">Pending Fee</div>
              <div style="font-size:22px;font-weight:700;color:${params.pendingFee > 0 ? "#d97706" : "#059669"};">${formatINR(params.pendingFee)}</div>
            </div>
          </div>
          <h4 style="margin:16px 0 8px;">Verified Topics Covered</h4>
          <ul style="padding-left:18px;font-size:14px;color:#334155;">${topicsList}</ul>
          <p style="font-size:12px;color:#64748b;margin-top:20px;">Questions? Reply or WhatsApp ${BUSINESS.founder} at ${BUSINESS.phone}.</p>
        </div>
      </div>
    `,
  });

  return { sent: !response.error, mode: "live" };
}

export async function sendInquiryAlertEmail(params: {
  source: string;
  name: string;
  email: string;
  phone: string;
  organization?: string;
  subject: string;
  message: string;
}) {
  const resend = getResendClient();
  const to = process.env.ADMIN_NOTIFICATION_EMAIL || BUSINESS.email;
  if (!resend) {
    console.info("[Resend Fallback] Inquiry Alert:", params);
    return { sent: true, mode: "fallback-log" as const };
  }

  const response = await resend.emails.send({
    from: FROM_EMAIL,
    to: [to],
    replyTo: params.email,
    subject: `[${params.source.toUpperCase()}] New Lead: ${params.subject}`,
    html: `
      <h3>New ${params.source} Inquiry</h3>
      <p><strong>Name:</strong> ${params.name}</p>
      <p><strong>Email:</strong> ${params.email}</p>
      <p><strong>Phone / WhatsApp:</strong> ${params.phone}</p>
      ${params.organization ? `<p><strong>Organization:</strong> ${params.organization}</p>` : ""}
      <p><strong>Subject:</strong> ${params.subject}</p>
      <p><strong>Message:</strong><br/>${params.message.replace(/\n/g, "<br/>")}</p>
    `,
  });

  return { sent: !response.error, mode: "live" as const };
}

export async function sendAdminAlertEmail(params: {
  subject: string;
  heading: string;
  lines: string[];
}) {
  const resend = getResendClient();
  const to = process.env.ADMIN_NOTIFICATION_EMAIL || BUSINESS.email;
  if (!resend) {
    console.info("[Resend Fallback] Admin Alert:", params);
    return { sent: true, mode: "fallback-log" as const };
  }

  const body = params.lines.map((l) => `<p style="margin:6px 0;font-size:14px;">${l}</p>`).join("");
  const response = await resend.emails.send({
    from: FROM_EMAIL,
    to: [to],
    subject: params.subject,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:#0a1628;color:#fff;padding:18px 22px;">
          <h2 style="margin:0;font-size:17px;">${params.heading}</h2>
        </div>
        <div style="padding:20px;color:#0f172a;">
          ${body}
          <p style="margin-top:16px;"><a href="${BUSINESS.siteUrl}/portal/admin" style="display:inline-block;background:#4f46e5;color:#fff;padding:10px 16px;border-radius:8px;text-decoration:none;font-size:13px;font-weight:600;">Open Admin Command Center</a></p>
        </div>
      </div>
    `,
  });

  return { sent: !response.error, mode: "live" as const };
}

export async function sendUserLifecycleEmail(params: {
  to: string;
  subject: string;
  heading: string;
  greetingName: string;
  paragraphs: string[];
  ctaLabel?: string;
  ctaUrl?: string;
  attachments?: { filename: string; content: Buffer }[];
}) {
  const resend = getResendClient();
  if (!resend) {
    console.info("[Resend Fallback] User Lifecycle Email:", {
      to: params.to,
      subject: params.subject,
      attachments: params.attachments?.map((a) => a.filename),
    });
    return { sent: true, mode: "fallback-log" as const };
  }

  const pHtml = params.paragraphs
    .map((p) => `<p style="margin:10px 0;font-size:14px;line-height:1.55;color:#334155;">${p}</p>`)
    .join("");

  const response = await resend.emails.send({
    from: FROM_EMAIL,
    to: [params.to],
    bcc: process.env.ADMIN_NOTIFICATION_EMAIL ? [process.env.ADMIN_NOTIFICATION_EMAIL] : undefined,
    subject: params.subject,
    html: `
      <div style="font-family:Inter,Arial,sans-serif;max-width:620px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;">
        <div style="background:#0a1628;color:#ffffff;padding:22px 24px;">
          <h1 style="margin:0;font-size:19px;">${BUSINESS.parentBrand}</h1>
          <p style="margin:4px 0 0;color:#cbd5e1;font-size:13px;">${params.heading}</p>
        </div>
        <div style="padding:24px;">
          <p style="margin-top:0;font-size:14px;color:#0f172a;">Namaste <strong>${params.greetingName}</strong>,</p>
          ${pHtml}
          ${
            params.ctaUrl
              ? `<p style="margin:20px 0;"><a href="${params.ctaUrl}" style="display:inline-block;background:#059669;color:#ffffff;padding:11px 20px;border-radius:8px;text-decoration:none;font-size:14px;font-weight:600;">${params.ctaLabel || "Open Dubey IT Portal"}</a></p>`
              : ""
          }
          <hr style="border:none;border-top:1px solid #e2e8f0;margin:20px 0;" />
          <p style="font-size:11px;color:#64748b;line-height:1.5;margin:0;">
            ${BUSINESS.registeredLine}<br/>
            ${BUSINESS.address.full}<br/>
            Udyam MSME: ${BUSINESS.registrations.udyam} | Gumasta: ${BUSINESS.registrations.gumasta}<br/>
            Phone / WhatsApp: ${BUSINESS.phone} | GST: Non-GST Registered Entity
          </p>
        </div>
      </div>
    `,
    attachments: params.attachments,
  });

  return { sent: !response.error, mode: "live" as const };
}
