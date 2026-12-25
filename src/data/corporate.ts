import type { CorporateProgram, FAQItem } from "@/types";

export const SEEDED_CORPORATE_PROGRAMS: CorporateProgram[] = [
  {
    id: "campus-workshop",
    type: "workshop",
    title: "On-Campus Engineering Workshops & Bootcamps",
    audience: "BE / B.Tech, Diploma, BSc IT/CS Departments",
    duration: "1 – 5 Days Intensive",
    summary:
      "Hands-on, zero-fluff campus workshops delivered at your college auditorium or lab. Every participant leaves with a working mini-project, GitHub repo, and verifiable participation certificate.",
    outcomes: [
      "Topics: Generative AI & RAG, STM32/ESP32 IoT, Full-Stack Next.js, Java/Android",
      "Optional per-student hardware kit pack delivered before workshop day",
      "Attendance sheet, feedback summary & faculty handover dossier",
    ],
    format: "On-Campus (Thane / Mumbai / Navi Mumbai / Maharashtra) or Live Online",
    published: true,
  },
  {
    id: "faculty-fdp",
    type: "fdp",
    title: "Faculty Development Programs (FDP)",
    audience: "Engineering & Polytechnic Faculty, HODs, Lab Assistants",
    duration: "3 – 6 Days Certified FDP",
    summary:
      "Structured upskilling aligned with AICTE/university modernization goals—equipping faculty to teach modern AI tools, ARM Cortex-M microcontrollers, FreeRTOS, cloud IoT, and secure full-stack development confidently.",
    outcomes: [
      "Ready-to-teach lab experiment manuals & evaluation rubrics",
      "Live debugging clinics on real hardware & production repos",
      "Formal institutional completion certificates & MoU support",
    ],
    format: "Hybrid or On-Campus",
    published: true,
  },
  {
    id: "turnkey-lab-setup",
    type: "lab-setup",
    title: "Turnkey AI, Embedded Systems & IoT Lab Setup",
    audience: "Colleges, Universities, Technical Schools & R&D Cells",
    duration: "2 – 4 Weeks Deployment",
    summary:
      "End-to-end commissioning of student innovation labs: workstation spec planning, 10 to 60 bench hardware kits (Arduino/ESP32/STM32), instruments, curriculum blueprints, and faculty orientation.",
    outcomes: [
      "Transparent itemized Non-GST institutional quotation & MSME credentials",
      "Bench-ready modular storage boxes with spare sensor inventory",
      "1-year remote technical support & optional semester workshops",
    ],
    format: "Turnkey On-Site Installation & Training",
    published: true,
  },
];

export const CORPORATE_FAQS: FAQItem[] = [
  {
    question: "Can Dubey IT Group sign an academic MoU with our college?",
    answer:
      "Yes. We collaborate with engineering colleges and polytechnics across Thane, Mumbai, Navi Mumbai, and Panvel for workshops, FDPs, internships, final-year project mentorship, and lab infrastructure.",
  },
  {
    question: "What legal registrations do you provide for college/corporate procurement?",
    answer:
      "We supply our Udyam MSME Certificate (`UDYAM-MH-33-0829012`, NIC 85500 – Educational Support Services), Maharashtra Shops & Establishments Registration (`2610200321533522`), vendor declaration confirming Non-GST status, and itemized Non-GST invoices.",
  },
  {
    question: "Do you also deliver corporate employee upskilling cohorts?",
    answer:
      "Yes. We run customized private batches for software teams on AI-assisted engineering, GenAI/RAG pipelines, Next.js/TypeScript, and embedded firmware best practices.",
  },
];
