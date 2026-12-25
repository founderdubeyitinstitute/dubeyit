import type { FAQItem, PortfolioItem, ServiceOffering } from "@/types";

export const SEEDED_SERVICES: ServiceOffering[] = [
  {
    id: "web-and-mobile-apps",
    slug: "web-apps",
    category: "web-apps",
    title: "Web Platforms & Mobile Apps",
    tagline: "High-speed Next.js web apps, SaaS portals, e-commerce & Android apps built for scale.",
    description:
      "From local Thane/Mumbai business websites with crisp SEO to multi-role enterprise portals with Razorpay billing, PDF invoicing, and real-time dashboards—engineered cleanly with zero bloated templates.",
    startingPrice: "₹18,000+",
    timeline: "2 – 8 Weeks",
    deliverables: [
      "Custom responsive UI/UX designed for mobile conversion",
      "Next.js / React / Firebase or Kotlin Android codebase",
      "SEO, JSON-LD schema, `llms.txt` & security hardening",
      "Razorpay payments, automated email & WhatsApp notifications",
    ],
    techStack: ["Next.js 15", "TypeScript", "Tailwind CSS", "Firebase", "Kotlin", "Razorpay", "Resend"],
    published: true,
  },
  {
    id: "ai-automation-rag",
    slug: "ai-automation",
    category: "ai-automation",
    title: "AI Automation, Chatbots & RAG Agents",
    tagline: "Automate lead qualification, document Q&A, customer support & internal ops with AI.",
    description:
      "Deploy private, grounded AI assistants trained on your PDFs, catalogs, and SOPs. Reduce repetitive manual hours while keeping strict human-in-the-loop oversight and predictable API costs.",
    startingPrice: "₹25,000+",
    timeline: "2 – 6 Weeks",
    deliverables: [
      "Custom RAG knowledge-base chatbot (Web / WhatsApp)",
      "Workflow automation pipelines (CRM, Email, Sheets, Invoices)",
      "Structured extraction from PDFs, bills & forms",
      "Prompt-injection hardening & evaluation harness",
    ],
    techStack: ["Python", "FastAPI", "LangChain", "Gemini / OpenAI", "Vector DB", "WhatsApp Cloud API"],
    published: true,
  },
  {
    id: "iot-hardware-prototyping",
    slug: "iot-prototyping",
    category: "iot-prototyping",
    title: "Embedded Firmware & IoT Prototyping",
    tagline: "Turn hardware ideas into working STM32/ESP32 prototypes with cloud telemetry dashboards.",
    description:
      "End-to-end industrial and startup prototyping covering sensor selection, schematic/PCB design, deterministic FreeRTOS firmware, MQTT/BLE telemetry, and real-time client web dashboards.",
    startingPrice: "₹22,000+",
    timeline: "3 – 10 Weeks",
    deliverables: [
      "Hardware BOM sourcing & custom KiCad schematic/PCB",
      "Production-grade C / STM32 HAL / ESP-IDF firmware",
      "Real-time cloud dashboard with alerts & OTA updates",
      "Enclosure integration guidance & test report",
    ],
    techStack: ["STM32", "ESP32", "FreeRTOS", "CAN / I2C / SPI", "MQTT", "KiCad", "Firebase"],
    published: true,
  },
];

export const SEEDED_PORTFOLIO: PortfolioItem[] = [
  {
    id: "p1",
    title: "Multi-Portal EdTech & Billing Platform",
    category: "Web & App",
    client: "Education & Training Group, Thane",
    summary: "Isolated course, store, services & RBAC portal with Razorpay verification, PDF receipts, and parent WhatsApp reports.",
    impact: "90% less manual fee tracking; 98+ Lighthouse SEO score",
    stack: ["Next.js 15", "Firebase", "Razorpay", "Resend"],
  },
  {
    id: "p2",
    title: "Industrial Cold-Chain Telemetry Node",
    category: "Embedded & IoT",
    client: "Logistics Startup, Navi Mumbai",
    summary: "ESP32 + GSM sensor node with MQTT buffering, SMS/WhatsApp breach alerts, and live fleet map dashboard.",
    impact: "Zero spoilage incidents across 14 monitored units",
    stack: ["ESP32", "FreeRTOS", "MQTT", "Next.js"],
  },
  {
    id: "p3",
    title: "AI Document Support & Quote Copilot",
    category: "AI & RAG",
    client: "MSME Equipment Supplier, Mumbai",
    summary: "RAG chatbot answering technical spec queries from 300+ PDF manuals and capturing qualified WhatsApp leads.",
    impact: "3.2× faster response time; 60% routine query deflection",
    stack: ["Python", "FastAPI", "RAG", "WhatsApp API"],
  },
];

export const SERVICES_FAQS: FAQItem[] = [
  {
    question: "How do clients track progress after commissioning a project?",
    answer:
      "Every client receives credentials to the Dubey IT Client Dashboard (`/portal/client`) showing live pipeline stages, preview links, uploaded deliverables, status notes, and downloadable Non-GST invoices.",
  },
  {
    question: "Do you handle both hardware prototypes and cloud software together?",
    answer:
      "Yes. Unlike pure web agencies or pure PCB shops, Dubey IT Solutions designs the firmware, hardware node, cloud backend, and mobile/web dashboard under one roof.",
  },
  {
    question: "What payment structure do you follow for IT & IoT projects?",
    answer:
      "Typically 40% kickoff advance, 30% on working demo milestone, and 30% upon final delivery & handover. All payments are logged in-app with automated PDF receipts.",
  },
];
