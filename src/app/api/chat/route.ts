import { NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import { sanitizeText, formatINR } from "@/lib/utils";
import {
  getContactCMS,
  getCorporateCMS,
  getCoursesCMS,
  getServicesCMS,
  getStoreCMS,
} from "@/lib/site-content-server";
import { getReferralSettings } from "@/lib/referrals-server";

interface ChatAction {
  label: string;
  href: string;
}

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit({ key: `chat:${ip}`, limit: 30, windowMs: 2 * 60 * 1000 });
  if (!limit.allowed) {
    return NextResponse.json(
      {
        reply: "You're sending messages a little quickly. Please wait a moment or connect directly with Vikas sir.",
        confident: false,
        suggestions: ["Connect with Vikas Sir"],
      },
      { status: 429 }
    );
  }

  try {
    const body = (await request.json()) as { message?: string };
    const raw = sanitizeText(String(body.message || "")).slice(0, 600);
    if (!raw) {
      return NextResponse.json({ error: "Empty message" }, { status: 400 });
    }
    const q = raw.toLowerCase();

    const [{ courses }, { products }, { services }, { programs }, contact, refSettings] =
      await Promise.all([
        getCoursesCMS(),
        getStoreCMS(),
        getServicesCMS(),
        getCorporateCMS(),
        getContactCMS(),
        getReferralSettings(),
      ]);

    const visibleCourses = courses.filter((c) => c.isVisible !== false);
    const visibleProducts = products.filter((p) => p.isVisible !== false);
    const visibleServices = services.filter((s) => s.isVisible !== false);
    const visiblePrograms = programs.filter((p) => p.isVisible !== false);

    let reply = "";
    let confident = true;
    let actionLinks: ChatAction[] = [];
    let suggestions = [
      "What courses & fees do you offer?",
      "Tell me about Hardware Kits",
      "How does the Referral Program work?",
      "Location & Contact details",
    ];

    // Direct human / callback / custom discount / negotiation
    if (
      /\b(call|talk|speak|human|founder|vikas|owner|discount|scholarship|emi|installment|negotiate|custom plan|whatsapp|help me directly)\b/.test(
        q
      )
    ) {
      reply =
        "Of course! I can connect you directly with Founder **Vikas Ashok Dubey** along with a clean summary of our chat so you don't have to repeat anything. Note: Public prices are standard direct fees, and custom scholarships/EMI schedules are approved directly by the Admin inside your portal.";
      confident = false;
      actionLinks = [{ label: "Open Unified Portal", href: "/portal" }];
      suggestions = ["Connect with Vikas Sir"];
    }
    // Greetings
    else if (/^(hi|hello|hey|namaste|good morning|good afternoon|good evening)\b/.test(q)) {
      reply =
        "Namaste! Welcome to **Dubey IT Group** (Thane West & Pan-India). Ask me about our live courses & fees, hardware kits/custom PCs, software & IoT services, college workshops, syllabus downloads, or our Referral Partner Program!";
      actionLinks = [
        { label: "Institute", href: "/institute" },
        { label: "Hardware Store", href: "/store" },
        { label: "IT Solutions", href: "/services" },
      ];
    }
    // Specific Course matching
    else if (
      visibleCourses.some(
        (c) =>
          q.includes(c.slug.replace(/-/g, " ")) ||
          (q.includes("ai") && c.id === "ai-ml-genai-mastery") ||
          (q.includes("genai") && c.id === "ai-ml-genai-mastery") ||
          (q.includes("stm32") && c.id === "embedded-stm32-esp32-iot") ||
          (q.includes("esp32") && c.id === "embedded-stm32-esp32-iot") ||
          (q.includes("embedded") && c.id === "embedded-stm32-esp32-iot") ||
          (q.includes("final year") && c.id === "final-year-project-bootcamp") ||
          (q.includes("project bootcamp") && c.id === "final-year-project-bootcamp") ||
          (q.includes("next.js") && c.id === "fullstack-nextjs-firebase") ||
          (q.includes("full stack") && c.id === "fullstack-nextjs-firebase") ||
          (q.includes("fullstack") && c.id === "fullstack-nextjs-firebase") ||
          (q.includes("kotlin") && c.id === "java-android-kotlin") ||
          (q.includes("android") && c.id === "java-android-kotlin") ||
          (q.includes("power bi") && c.id === "data-analytics-powerbi-sql") ||
          (q.includes("devops") && c.id === "cloud-devops-aws-docker") ||
          (q.includes("cyber") && c.id === "cybersecurity-ethical-hacking") ||
          (q.includes("figma") && c.id === "ui-ux-design-figma") ||
          (q.includes("marketing") && c.id === "performance-digital-marketing-seo-aio")
      )
    ) {
      const matched = visibleCourses.find(
        (c) =>
          q.includes(c.slug.replace(/-/g, " ")) ||
          (q.includes("ai") && c.id === "ai-ml-genai-mastery") ||
          (q.includes("genai") && c.id === "ai-ml-genai-mastery") ||
          ((q.includes("stm32") || q.includes("esp32") || q.includes("embedded")) &&
            c.id === "embedded-stm32-esp32-iot") ||
          ((q.includes("final year") || q.includes("project bootcamp")) &&
            c.id === "final-year-project-bootcamp") ||
          ((q.includes("next.js") || q.includes("full stack") || q.includes("fullstack")) &&
            c.id === "fullstack-nextjs-firebase") ||
          ((q.includes("kotlin") || q.includes("android")) && c.id === "java-android-kotlin") ||
          (q.includes("power bi") && c.id === "data-analytics-powerbi-sql") ||
          (q.includes("devops") && c.id === "cloud-devops-aws-docker") ||
          (q.includes("cyber") && c.id === "cybersecurity-ethical-hacking") ||
          (q.includes("figma") && c.id === "ui-ux-design-figma") ||
          (q.includes("marketing") && c.id === "performance-digital-marketing-seo-aio")
      )!;
      reply = `**${matched.title}**\n• Standard Fee: ${formatINR(matched.standardFee)}\n• Duration: ${matched.duration} (${matched.totalHours})\n• Mode: ${matched.mode}\n• Next Batch: ${matched.nextBatchDate} (${matched.seatsLeft} seats left)\n\nSign in free to download the full branded syllabus PDF.`;
      actionLinks = [{ label: "View Syllabus & Enroll", href: `/institute#${matched.slug}` }];
      suggestions = ["How to download syllabus PDF?", "Location & Contact details", "Connect with Vikas Sir"];
    }
    // General courses / fees
    else if (/\b(course|courses|class|classes|training|fee|fees|price|learn|cohort|batch|syllabus)\b/.test(q)) {
      if (q.includes("syllabus") || q.includes("pdf") || q.includes("download")) {
        reply =
          "All branded syllabus PDFs are available on `/institute`. Just sign in or create a free Student account—downloads unlock instantly once authenticated and include module-by-module topics.";
        actionLinks = [{ label: "Go to Syllabus Explorer", href: "/institute#syllabus" }];
      } else {
        const list = visibleCourses
          .slice(0, 6)
          .map((c) => `• ${c.shortTitle} — ${formatINR(c.standardFee)} (${c.duration})`)
          .join("\n");
        reply = `We offer **${visibleCourses.length} structured programs** at direct standard pricing:\n${list}\n\nVisit /institute to explore all modules, download PDF syllabi (login required), or enroll.`;
        actionLinks = [{ label: "Explore All Courses", href: "/institute#courses" }];
        suggestions = ["AI/ML & GenAI fee?", "STM32 & ESP32 IoT details", "How to download syllabus PDF?"];
      }
    }
    // Referral & Affiliate Program
    else if (/\b(refer|referral|affiliate|commission|partner|earn|payout)\b/.test(q)) {
      reply = `Join our **Referral Partner Program** free at \`/refer\`!\n• Default commission: ${refSettings.defaultCommissionType === "flat" ? formatINR(refSettings.defaultCommissionValue) : `${refSettings.defaultCommissionValue}%`} (plus higher flat overrides on flagship courses like AI/ML & IoT).\n• 30-day tracking cookie on all \`?ref=CODE\` links.\n• Payouts move to **Eligible ONLY after 100% full payment** is verified, paid via UPI or Bank Transfer.`;
      actionLinks = [
        { label: "View Referral Program", href: "/refer" },
        { label: "Join as Partner", href: "/portal?signup=partner" },
      ];
    }
    // Store / Hardware Kits / PCs
    else if (/\b(kit|kits|hardware|arduino|pc|laptop|desktop|store|buy|shop|workstation|sensor|lab kit)\b/.test(q)) {
      const list = visibleProducts
        .slice(0, 5)
        .map((p) => `• ${p.name} — ${formatINR(p.price)} (${p.inStock ? "In Stock" : "Out of Stock"})`)
        .join("\n");
      reply = `Our **Hardware Store** ships pre-tested kits, college lab bundles & stress-tested PCs with Non-GST invoices:\n${list}`;
      actionLinks = [{ label: "Browse Hardware Store", href: "/store" }];
    }
    // IT Services / Projects / Web / Automation
    else if (/\b(service|services|website|web app|mobile app|automation|chatbot|rag|prototype|iot project|quote)\b/.test(q)) {
      const list = visibleServices
        .map((s) => `• ${s.title} (Starting ${s.startingPrice}, ${s.timeline})`)
        .join("\n");
      reply = `**Dubey IT Solutions** builds production software, AI agents & hardware prototypes under one roof:\n${list}\nEvery client gets a live progress portal (\`/portal/client\`).`;
      actionLinks = [{ label: "View IT Services", href: "/services" }];
    }
    // Corporate / College Workshops / FDP
    else if (/\b(college|campus|workshop|fdp|faculty|corporate|mou|lab setup|institutional)\b/.test(q)) {
      const list = visiblePrograms.map((p) => `• ${p.title} (${p.duration})`).join("\n");
      reply = `We partner with colleges & corporates across Maharashtra & India for:\n${list}\nAll engagements include Udyam MSME & Gumasta vendor docs and Non-GST institutional invoices.`;
      actionLinks = [{ label: "Request Proposal", href: "/corporate#proposal" }];
    }
    // Location / Address / Contact / Registration / GST
    else if (/\b(location|address|where|thane|mumbai|patlipada|phone|email|contact|hours|timing|gst|msme|udyam|gumasta|registered)\b/.test(q)) {
      reply = `**Dubey IT Group Official Details:**\n• Address: ${contact.addressFull}\n• Phone / WhatsApp: ${contact.phone}\n• Email: ${contact.email}\n• Hours: ${contact.hours}\n• Udyam MSME: \`${contact.udyam}\`\n• Gumasta: \`${contact.gumasta}\`\n• GST: Non-GST Registered Entity (Official Non-GST PDF invoices issued).\n• Online live cohorts & Pan-India service available!`;
      actionLinks = [{ label: "Open Portal", href: "/portal" }];
    }
    // Fallback — honest low confidence so user can hand off cleanly with chat summary
    else {
      confident = false;
      reply =
        "I want to make sure you get an exact answer! I couldn't match that question confidently with our instant catalog. Would you like to connect directly with **Vikas Ashok Dubey**? I'll attach a concise summary of our conversation so he can help you right away.";
      suggestions = ["Connect with Vikas Sir", "What courses & fees do you offer?", "Location & Contact details"];
    }

    return NextResponse.json({ reply, confident, actionLinks, suggestions });
  } catch (err) {
    console.error("[Chatbot API Error]", err);
    return NextResponse.json(
      {
        reply: "Something went wrong while checking that. Let's connect you directly with Vikas sir.",
        confident: false,
        suggestions: ["Connect with Vikas Sir"],
      },
      { status: 500 }
    );
  }
}
