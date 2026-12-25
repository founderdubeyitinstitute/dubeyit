# Dubey IT Group — Unified Multi-Portal Web Platform

Production-ready Next.js 15+ (App Router, TypeScript, Tailwind CSS, Framer Motion) multi-portal platform uniting **Dubey IT Institute**, **Dubey IT Hardware Store**, **Dubey IT Solutions**, **Academic & Corporate Training**, and a **Role-Based Unified Portal** under one codebase.

## Official Business Identity
- **Parent Brand:** Dubey IT Group
- **Registered Entities:** Dubey IT Institute & Dubey IT Solutions
- **Founder / Proprietor:** Vikas Ashok Dubey
- **Address:** 1, Pol P 06 (Room No. 2), G. B. Road, Near Hanuman Mandir, Patlipada, Thane (West), Maharashtra – 400607, India
- **Phone / WhatsApp:** +91 9987823257
- **Email:** vikasashokdubey98@gmail.com
- **Udyam MSME:** `UDYAM-MH-33-0829012` (NIC 85500 – Educational Support Services)
- **Maharashtra Shops & Establishments:** `2610200321533522`
- **GSTIN:** Not Applicable (Unregistered / Non-GST Invoice Format)

---

## Quick Start

```bash
cp .env.example .env.local
npm install
npm run dev
```

Visit:
- `/` — Master Gateway (4-card portal selector + MSME Trust Strip)
- `/institute` — Dubey IT Institute (10 seeded courses, syllabus explorer, PDF downloads, fee calculator, Razorpay seat booking)
- `/store` — Dubey IT Hardware Store (Arduino/ESP32/STM32 kits, lab packs, custom PCs/laptops, cart + order tracking)
- `/services` — Dubey IT Solutions (Web/Apps, AI Automation/RAG, IoT Prototyping, portfolio & quote booking)
- `/corporate` — College Workshops, FDPs & Turnkey Lab Setup
- `/portal` — Unified Role-Based Login & Workspace Preview (`/portal/student`, `/portal/employee`, `/portal/client`, `/portal/admin`)

---

## Folder Structure

```text
├── firestore.rules               # Default deny-all RBAC rules + 2-step attendance audit
├── firestore.indexes.json        # Composite Firestore indexes
├── storage.rules                 # Private receipts & client deliverables rules
├── firebase.json                 # Firebase deploy config
├── functions/
│   ├── index.js                  # Sunday 7:00 PM IST weekly parent report cron
│   └── package.json
├── public/
│   ├── llms.txt                  # AI Engine Optimization summary
│   └── llms-full.txt             # Full machine-readable catalog & FAQs
└── src/
    ├── middleware.ts             # Session cookie gate + noindex headers on /portal/*
    ├── config/business.ts        # Official identity & registration constants
    ├── types/index.ts            # Full TypeScript domain models
    ├── data/                     # Seeded courses (10), store, services, corporate, demo portal
    ├── lib/
    │   ├── firebase/client.ts    # Firebase Client SDK wrapper
    │   ├── firebase/admin.ts     # Firebase Admin SDK + server session verification
    │   ├── razorpay.ts           # Order creation & timing-safe HMAC verification
    │   ├── email.ts              # Resend transactional emails
    │   ├── whatsapp.ts           # Meta WhatsApp Business Cloud API + fallback log
    │   ├── pdf-templates.tsx     # @react-pdf/renderer Non-GST receipt & syllabus PDFs
    │   ├── validators.ts         # Zod validation schemas
    │   ├── rate-limit.ts         # Sliding-window API rate limiter
    │   └── seo.ts                # Metadata + JSON-LD structured data builders
    ├── components/
    │   ├── ui/                   # Button, Badge, Card, Input, Toast
    │   ├── shared/               # Navbar, Footer, FAQ, InquiryForm, RazorpayButton, JsonLd
    │   ├── gateway/              # Master Gateway client
    │   ├── institute/            # Institute client
    │   ├── store/                # Hardware Store client
    │   ├── services/             # IT Solutions client
    │   ├── corporate/            # Corporate Training client
    │   ├── portal/               # Unified Dashboard shell
    │   └── providers/            # AuthProvider (Firebase + Demo fallback)
    ├── scripts/seed.ts           # Firestore seed script (`npm run seed`)
    └── app/
        ├── page.tsx              # /
        ├── institute/page.tsx    # /institute
        ├── store/page.tsx        # /store
        ├── services/page.tsx     # /services
        ├── corporate/page.tsx    # /corporate
        ├── portal/               # /portal, /student, /employee, /client, /admin
        ├── sitemap.ts            # Dynamic sitemap.xml
        ├── robots.ts             # Robots + GPTBot/ClaudeBot/PerplexityBot AIO allow
        └── api/
            ├── auth/session/     # HttpOnly session cookie endpoint
            ├── inquiries/        # Rate-limited Zod lead handler
            ├── payments/         # create-order + HMAC verify
            ├── webhooks/razorpay/# Raw-body webhook signature check
            ├── receipts/[id]/    # Branded Non-GST PDF receipt stream
            ├── syllabus/[slug]/  # Branded Course Syllabus PDF stream
            ├── admin/users/      # Admin-only Custom Claim provisioning
            └── cron/weekly-parent-report/
```

---

## Setup Guide

### 1. Firebase (Auth, Firestore, Storage & Scheduled Cron)
1. Create a project at [Firebase Console](https://console.firebase.google.com).
2. Enable **Authentication** → Email/Password & Google Sign-In.
3. Enable **Cloud Firestore** (region: `asia-south1` Mumbai) & **Storage**.
4. Copy Web App config into `NEXT_PUBLIC_FIREBASE_*` in `.env.local`.
5. Generate a Service Account private key and paste into `FIREBASE_ADMIN_*` (escape newlines as `\n`).
6. Deploy rules & indexes:
   ```bash
   npx firebase-tools deploy --only firestore:rules,firestore:indexes,storage
   ```
7. Seed courses, hardware kits, services & corporate programs:
   ```bash
   npm run seed
   ```
8. Deploy the Sunday 7:00 PM IST Cloud Function:
   ```bash
   cd functions && npm install && cd ..
   npx firebase-tools deploy --only functions
   ```

### 2. Razorpay (Checkout + Webhooks)
1. Grab Test/Live keys from Razorpay Dashboard → Settings → API Keys.
2. Fill `NEXT_PUBLIC_RAZORPAY_KEY_ID` and `RAZORPAY_KEY_SECRET`.
3. Add a webhook pointing to `https://yourdomain.com/api/webhooks/razorpay` for `payment.captured` and `payment.failed`. Copy the signing secret to `RAZORPAY_WEBHOOK_SECRET`.

### 3. Resend (Transactional Emails + PDF Attachments)
1. Create an API key at [resend.com](https://resend.com).
2. Verify your sender domain (`dubeyitgroup.in`) and set `RESEND_API_KEY` + `RESEND_FROM_EMAIL`.

### 4. Meta WhatsApp Business Cloud API
1. Create a Meta App with the **WhatsApp** product enabled.
2. Create approved message templates named `weekly_parent_report` (5 body variables: Parent Name, Student Name, Attendance %, Topics Summary, Pending Fee) and `payment_receipt_notice`.
3. Set `WHATSAPP_PHONE_NUMBER_ID` and `WHATSAPP_ACCESS_TOKEN`. (If blank, messages cleanly log in fallback mode without crashing.)

### 5. Security Checklist Before Launch
- Set `NEXT_PUBLIC_DEMO_MODE=false` in production.
- Generate a strong `CRON_SECRET` via `openssl rand -hex 32`.
- Provision your first `admin` Custom Claim (`{ role: 'admin' }`) using Firebase Admin SDK.
"# dubeyit" 
