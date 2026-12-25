/**
 * Meta WhatsApp Business Cloud API integration with clean fallback logging.
 * Add WHATSAPP_PHONE_NUMBER_ID & WHATSAPP_ACCESS_TOKEN in `.env.local` to go live.
 */

export interface WhatsAppSendResult {
  sent: boolean;
  mode: "live" | "fallback-log";
  messageId?: string;
  error?: string;
}

function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  return digits;
}

export async function sendWhatsAppTemplate(params: {
  to: string;
  templateName: string;
  languageCode?: string;
  bodyParameters: string[];
}): Promise<WhatsAppSendResult> {
  const version = process.env.WHATSAPP_API_VERSION || "v21.0";
  const phoneNumberId = process.env.WHATSAPP_PHONE_NUMBER_ID;
  const accessToken = process.env.WHATSAPP_ACCESS_TOKEN;

  const recipient = normalizePhone(params.to);

  if (!phoneNumberId || !accessToken) {
    console.info("[WhatsApp Fallback] Cloud API not configured — message queued in log:", {
      to: recipient,
      templateName: params.templateName,
      bodyParameters: params.bodyParameters,
    });
    return { sent: true, mode: "fallback-log" };
  }

  try {
    const res = await fetch(`https://graph.facebook.com/${version}/${phoneNumberId}/messages`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        messaging_product: "whatsapp",
        to: recipient,
        type: "template",
        template: {
          name: params.templateName,
          language: { code: params.languageCode || "en" },
          components: [
            {
              type: "body",
              parameters: params.bodyParameters.map((text) => ({
                type: "text",
                text: String(text).slice(0, 1000),
              })),
            },
          ],
        },
      }),
    });

    const data = (await res.json()) as {
      messages?: { id?: string }[];
      error?: { message?: string };
    };

    if (!res.ok) {
      return {
        sent: false,
        mode: "live",
        error: data.error?.message || `WhatsApp API error ${res.status}`,
      };
    }

    return {
      sent: true,
      mode: "live",
      messageId: data.messages?.[0]?.id,
    };
  } catch (error) {
    return {
      sent: false,
      mode: "live",
      error: error instanceof Error ? error.message : "Network error sending WhatsApp",
    };
  }
}

export async function sendWeeklyParentWhatsApp(params: {
  parentWhatsapp: string;
  parentName: string;
  studentName: string;
  attendancePct: number;
  topicsSummary: string;
  pendingFeeINR: number;
}) {
  return sendWhatsAppTemplate({
    to: params.parentWhatsapp,
    templateName: process.env.WHATSAPP_WEEKLY_REPORT_TEMPLATE || "weekly_parent_report",
    bodyParameters: [
      params.parentName,
      params.studentName,
      `${params.attendancePct}%`,
      params.topicsSummary || "No new topics logged",
      `Rs. ${params.pendingFeeINR.toLocaleString("en-IN")}`,
    ],
  });
}
