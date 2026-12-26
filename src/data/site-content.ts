import { BUSINESS } from "@/config/business";
import type { ContactCMS, HomepageCMS } from "@/types";

export const DEFAULT_CONTACT_CMS: ContactCMS = {
  phone: BUSINESS.phone,
  email: BUSINESS.email,
  whatsappDigits: BUSINESS.whatsappDigits,
  addressFull: BUSINESS.address.full,
  cityShort: "Patlipada, G. B. Road, Thane (West) – 400607",
  hours: BUSINESS.hours,
  udyam: BUSINESS.registrations.udyam,
  gumasta: BUSINESS.registrations.gumasta,
};

export const DEFAULT_HOMEPAGE_CMS: HomepageCMS = {
  heroBadge: `Government Registered MSME · Founded by ${BUSINESS.founder}`,
  heroTitlePrefix: "One Group. Four Focused",
  heroTitleHighlight: "Tech Portals.",
  heroSubtitle:
    "Select the workspace you need—each portal is tailored with zero clutter or distraction.",
  sectionVisibility: {
    hero: true,
    portalCards: true,
    ecosystemPreview: true,
    impactStrip: true,
    founder: true,
    techStack: true,
    feedback: true,
    testimonials: true,
    faqs: true,
    ctaBanner: true,
  },
  portalCards: [
    {
      id: "institute",
      href: "/institute",
      eyebrow: "Dubey IT Institute",
      title: "Learn Tech",
      description:
        "Live AI/ML & GenAI, STM32/ESP32 IoT, Final-Year Engineering Projects, Full-Stack Next.js, Java/Android & specialist cohorts.",
      meta: "10 Structured Programs · Hybrid Thane & Pan-India",
      cta: "Explore Courses",
    },
    {
      id: "store",
      href: "/store",
      eyebrow: "Dubey IT Hardware Store",
      title: "Buy Hardware & PCs",
      description:
        "Pre-tested Arduino, ESP32 & STM32 starter kits, bulk 10-station college lab packs, custom coding/AI desktops & Grade-A laptops.",
      meta: "Lab-Tested · Non-GST Invoices · Pan-India Dispatch",
      cta: "Browse Store",
    },
    {
      id: "services",
      href: "/services",
      eyebrow: "Dubey IT Solutions",
      title: "Build Software & IoT",
      description:
        "Custom Next.js web platforms, Android apps, AI automation/RAG agents, and industrial STM32/ESP32 hardware prototyping.",
      meta: "Live Client Tracker · Milestone Billing",
      cta: "View Services",
    },
    {
      id: "corporate",
      href: "/corporate",
      eyebrow: "Academic & Corporate",
      title: "College & Corporate Training",
      description:
        "On-campus engineering workshops, AICTE-aligned Faculty Development Programs (FDP), and turnkey IoT/AI lab installations.",
      meta: "MoU Ready · Formal Institutional Proposals",
      cta: "Request Proposal",
    },
  ],
  ecosystemTabs: [
    {
      id: "institute",
      label: "Live AI & Embedded Labs",
      title: "Founder-Led Practical Training With Verified Accountability",
      subtitle: "Dubey IT Institute · Hybrid Thane West & Live Online",
      description:
        "Every session combines live coding or real microcontroller bench labs with our signature 2-step attendance sign-off, lecture rating audit, and Sunday parent progress reports.",
      highlights: [
        "Hands-on PyTorch, RAG, LangChain, STM32CubeMX, FreeRTOS & Next.js 15",
        "Student dashboard unlocks topic confirmation after faculty marks Present",
        "Official Non-GST PDF receipts & completion certificates (Udyam MSME)",
        "Small cohort mentorship directly with Vikas Ashok Dubey & specialists",
      ],
      metrics: [
        { label: "Flagship AI/ML", value: "224 Hrs" },
        { label: "Programs", value: "10 Tracks" },
        { label: "Mode", value: "Hybrid" },
      ],
      ctaLabel: "Enter Institute Portal",
      ctaHref: "/institute",
    },
    {
      id: "store",
      label: "Pre-Tested Hardware Kits",
      title: "Bench-Verified Starter Kits, College Lab Packs & Custom PCs",
      subtitle: "Dubey IT Hardware Store · Thane Pickup & Pan-India Dispatch",
      description:
        "No more dead jumper wires or unverified sensors. Every Arduino, ESP32, STM32 kit, and custom engineering desktop is assembled and stress-tested at our Patlipada lab before dispatch.",
      highlights: [
        "8-Ch logic analyzer & ST-Link V2 included in STM32 Industrial Lab Kits",
        "Turnkey 10-station college lab packs with manuals & institutional invoices",
        "Thermal-tested RTX AI workstations & coding desktops tuned for Docker/CUDA",
        "Clear standard pricing with 6-month testing replacement warranty on kits",
      ],
      metrics: [
        { label: "Dispatch", value: "24–48 Hrs" },
        { label: "Testing", value: "100%" },
        { label: "Invoices", value: "Non-GST" },
      ],
      ctaLabel: "Browse Hardware Store",
      ctaHref: "/store",
    },
    {
      id: "services",
      label: "Custom Web & IoT Builds",
      title: "End-to-End Software Platforms, AI Agents & Hardware Prototypes",
      subtitle: "Dubey IT Solutions · Full-Stack + Embedded Under One Roof",
      description:
        "We build production Next.js SaaS portals, grounded RAG document copilots, Kotlin Android apps, and STM32/ESP32 telemetry nodes—tracked transparently inside your Client Dashboard.",
      highlights: [
        "Direct architect collaboration with zero agency middlemen",
        "Live pipeline stages, shared deliverables & staging links in `/portal/client`",
        "Secure Firebase Auth, RBAC security rules, Razorpay & WhatsApp automation",
        "Combined PCB schematic, FreeRTOS firmware & real-time cloud dashboard delivery",
      ],
      metrics: [
        { label: "Typical MVP", value: "2–8 Wks" },
        { label: "Tracking", value: "Live Portal" },
        { label: "Stack", value: "Modern" },
      ],
      ctaLabel: "Explore IT Solutions",
      ctaHref: "/services",
    },
    {
      id: "corporate",
      label: "College Workshops",
      title: "MoU-Ready Campus Bootcamps, FDPs & Turnkey Lab Commissioning",
      subtitle: "Academic & Corporate Training · Maharashtra & Pan-India",
      description:
        "Equip engineering departments, diploma polytechnics, and corporate teams with hands-on AI/ML, IoT, and modern full-stack workshops backed by formal MSME procurement documentation.",
      highlights: [
        "1–5 day hands-on student bootcamps with optional per-student hardware kits",
        "3–6 day AICTE-aligned Faculty Development Programs (FDP) with lab manuals",
        "10 to 60 bench turnkey IoT/AI lab installations & faculty handover clinics",
        "Formal quotations, Udyam MSME & Gumasta vendor compliance ready",
      ],
      metrics: [
        { label: "Formats", value: "On-Campus" },
        { label: "Docs", value: "MoU Ready" },
        { label: "Coverage", value: "Pan-India" },
      ],
      ctaLabel: "Request Proposal",
      ctaHref: "/corporate",
    },
  ],
  impactStats: [
    {
      id: "hours",
      label: "Live Flagship AI/ML & GenAI Curriculum",
      value: 224,
      suffix: " Hours",
      displayValue: "224 Hours",
      description: "Comprehensive syllabus from Python fundamentals to production RAG & AI Agents",
    },
    {
      id: "live",
      label: "Zero Recorded Videos",
      value: 100,
      suffix: "% Live",
      displayValue: "100% Live",
      description: "Direct mentor-led classes with 2-step verified attendance & topic sign-off",
    },
    {
      id: "portals",
      label: "Institute, Hardware Store, IT Solutions & Corporate",
      value: 4,
      suffix: " Dedicated Portals",
      displayValue: "4 Dedicated Portals",
      description: "Focused, clutter-free workspaces converging securely at /portal",
    },
    {
      id: "compliance",
      label: `Officially Registered in Thane West (${BUSINESS.registrations.udyam})`,
      value: 100,
      suffix: "%",
      displayValue: "MSME & Gumasta",
      description: "Udyam MSME & Maharashtra Shops & Establishments · Non-GST Entity",
    },
  ],
  founder: {
    badge: "Founder & Mission Spotlight",
    name: BUSINESS.founder,
    title: "Founder & Proprietor · Embedded Systems, AI/ML & Full-Stack Architect",
    bio: "Based in Patlipada, Thane (West), Vikas Ashok Dubey built Dubey IT Group to bridge the painful gap between textbook theory and real-world engineering delivery. Whether mentoring a student through bare-metal STM32 interrupts and production RAG agents, assembling a stress-tested AI workstation, or shipping a multi-role SaaS platform for a business, every initiative is driven by hands-on rigor, transparent pricing, and measurable accountability.",
    highlights: [
      "Deep hands-on expertise spanning Embedded Systems (STM32/ESP32/FreeRTOS), AI/ML & GenAI, and Full-Stack Web Engineering.",
      "Active educator & mentor serving engineering students, diploma teams, and working professionals across Thane, Navi Mumbai, Mumbai & Panvel.",
      "Committed to honest direct standard pricing, verified attendance tracking, and genuine lab-tested hardware with zero shortcuts.",
    ],
    location: "Patlipada, Ghodbunder Road, Thane (West), Maharashtra – 400607",
    credentials: [
      `Udyam MSME: ${BUSINESS.registrations.udyam}`,
      `Gumasta: ${BUSINESS.registrations.gumasta}`,
      "NIC 85500 – Educational Support Services",
    ],
  },
  techStack: [
    "Python",
    "PyTorch",
    "GenAI & RAG",
    "LangChain",
    "FastAPI",
    "STM32",
    "ESP32",
    "FreeRTOS",
    "Embedded C",
    "CAN / SPI / I2C",
    "KiCad PCB",
    "MQTT IoT",
    "Next.js 15",
    "React 19",
    "TypeScript",
    "Tailwind CSS",
    "Firebase",
    "Docker",
    "Java 21",
    "Kotlin",
    "Jetpack Compose",
    "Power BI & SQL",
    "AWS Cloud",
  ],
  testimonials: [],
  feedbackItems: [],
  faqs: [
    {
      question: "How do the 4 isolated portals under Dubey IT Group work?",
      answer:
        "Each vertical has its own clutter-free experience: `/institute` for courses & cohorts, `/store` for lab-tested hardware & custom PCs, `/services` for software/AI/IoT project delivery, and `/corporate` for college workshops, FDPs & lab setups. Logins across all portals converge securely at `/portal`.",
    },
    {
      question: "Are there public discounts or hidden pricing tiers?",
      answer:
        "No. Every course, hardware kit, and service displays a single, direct standard price. Scholarships or custom installment plans are granted solely by the Admin inside your personal Student or Client dashboard after counseling approval.",
    },
    {
      question: "Is Dubey IT Group a government-registered entity?",
      answer: `Yes. Operated by Proprietor ${BUSINESS.founder}, we hold Udyam MSME Registration (${BUSINESS.registrations.udyam}) and Maharashtra Shops & Establishments / Gumasta Registration (${BUSINESS.registrations.gumasta}). All invoices follow official Non-GST format.`,
    },
    {
      question: "Do I need an account to download course syllabi?",
      answer:
        "Yes. Downloading official branded syllabus PDFs requires signing in or creating a free account at `/portal`, ensuring you receive accurate curriculum updates and counselor support.",
    },
    {
      question: "Where is your lab located and do you serve Pan-India clients?",
      answer:
        "Our office & hardware bench is at Patlipada, G. B. Road, Thane (West), Maharashtra – 400607. We run in-person sessions locally and deliver live online cohorts, pan-India hardware shipping, and remote software/IoT builds across India.",
    },
  ],
  ctaTitle: "Ready to Learn, Build, or Upgrade Your Tech Stack?",
  ctaSubtitle:
    "Book a direct consultation with Vikas Ashok Dubey or jump straight into the portal built for your goal.",
  ctaPrimaryLabel: "Book a Free Consultation",
  ctaPrimaryHref: "/institute#courses",
  ctaSecondaryLabel: "Open Unified Portal",
  ctaSecondaryHref: "/portal",
};
