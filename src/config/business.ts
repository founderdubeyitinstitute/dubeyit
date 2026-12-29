export const BUSINESS = {
  parentBrand: "Dubey IT Group",
  entities: {
    institute: "Dubey IT Institute",
    solutions: "Dubey IT Solutions",
    store: "Dubey IT Hardware Store",
    corporate: "Dubey IT Corporate & Academic Training",
  },
  registeredLine: "Dubey IT Institute & Dubey IT Solutions",
  founder: "Vikas Ashok Dubey",
  designation: "Founder & Proprietor",
  address: {
    line1: "1, Pol P 06 (Room No. 2), G. B. Road",
    line2: "Near Hanuman Mandir, Patlipada",
    city: "Thane (West)",
    state: "Maharashtra",
    postalCode: "400607",
    country: "India",
    full: "1, Pol P 06 (Room No. 2), G. B. Road, Near Hanuman Mandir, Patlipada, Thane (West), Maharashtra – 400607, India",
    geo: {
      latitude: 19.2579,
      longitude: 72.9718,
    },
  },
  phone: "+91 9987823257",
  phoneHref: "tel:+919987823257",
  whatsappDigits: "919987823257",
  whatsappUrl: (message?: string) =>
    `https://wa.me/919987823257${message ? `?text=${encodeURIComponent(message)}` : ""}`,
  email: "founder.dubeyitinstitute@gmail.com",
  emailHref: "mailto:founder.dubeyitinstitute@gmail.com",
  secondaryEmail: "vikasashokdubey98@gmail.com",
  registrations: {
    udyam: "UDYAM-MH-33-0829012",
    udyamNic: "NIC 85500 – Educational Support Services",
    gumasta: "2610200321533522",
    gumastaLabel: "Maharashtra Shops & Establishments",
    gstStatus: "Not Applicable (Unregistered / Non-GST Invoice Format)",
  },
  geography: {
    primary: ["Thane", "Navi Mumbai", "Mumbai", "Panvel"],
    extended: "Pan-India (Online Live Batches & IT Services)",
  },
  siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://dubeyit.vercel.app",
  hours: "Mon – Sun: 9:00 AM – 8:30 PM IST",
} as const;

export const COMPLIANCE_LINKS = [
  { label: "Privacy Policy", href: "/privacy-policy" },
  { label: "Terms & Conditions", href: "/terms-and-conditions" },
  { label: "Refund Policy", href: "/refund-policy" },
  { label: "Service Delivery Policy", href: "/service-delivery-policy" },
  { label: "Contact Us", href: "/contact" },
] as const;

export const GROUP_PORTAL_LINKS = [
  { label: "Master Gateway", href: "/", short: "Group Home" },
  { label: "Dubey IT Institute", href: "/institute", short: "Institute" },
  { label: "Hardware & Kits Store", href: "/store", short: "Store" },
  { label: "IT Solutions", href: "/services", short: "Services" },
  { label: "College & Corporate", href: "/corporate", short: "Corporate" },
  { label: "Referral Partner Program", href: "/refer", short: "Refer & Earn" },
  { label: "Unified Portal", href: "/portal", short: "Portal" },
] as const;
