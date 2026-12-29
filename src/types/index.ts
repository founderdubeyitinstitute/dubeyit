export type UserRole = "admin" | "student" | "client" | "employee" | "partner" | "hardware_buyer";

export type OnboardingStatus =
  | "registered_pending_approval"
  | "approved_fill_kyc"
  | "kyc_submitted"
  | "payment_plan_assigned"
  | "payment_submitted"
  | "active_confirmed"
  | "rejected";

export type PaymentMode = "upi" | "imps" | "neft" | "cash" | "razorpay" | "cashfree";

export type ActivePaymentMode =
  | "UPI_DIRECT"
  | "CASHFREE"
  | "RAZORPAY"
  | "UPI_AND_CASHFREE"
  | "BOTH";
export type BankAccountType = "Savings" | "Current";
export type UpiAppName =
  | "GPay"
  | "PhonePe"
  | "Paytm"
  | "Bank Transfer"
  | "Cash"
  | "Razorpay"
  | "Cashfree";

export interface PaymentConfig {
  activeMode: ActivePaymentMode;
  merchantName: string;
  merchantUpiId: string;
  customQrImageBase64?: string;
  bankAccountHolder: string;
  bankName: string;
  bankAccountNumber: string;
  bankIfsc: string;
  bankAccountType: BankAccountType;
  bankBranch?: string;
  razorpayEnabled: boolean;
  cashfreeEnabled: boolean;
  updatedAt?: string;
  updatedBy?: string;
}

export interface PublicPaymentConfig extends PaymentConfig {
  razorpayServerConfigured: boolean;
  razorpayPublicKeyConfigured: boolean;
  razorpayReady: boolean;
  razorpayKeyId?: string;
  cashfreeAvailable: boolean;
  cashfreeMode: "sandbox" | "production";
  cashfreeReady: boolean;
}

export interface LateFeePolicy {
  enabled: boolean;
  type: "flat_per_day" | "percent_per_day" | "flat_once";
  value: number; // ₹ or %
  graceHours: number;
  maxCap: number; // max ₹ cap (0 = no cap)
}

export interface OnboardingSettings {
  bookingFees: {
    student: number;
    client: number;
    hardware_buyer: number;
    employee: number;
    partner: number;
  };
  bankDetails: {
    accountName: string;
    bankName: string;
    accountNumber: string;
    ifsc: string;
    upiId: string;
    branch?: string;
  };
  defaultLateFeePolicy: LateFeePolicy;
}

export interface KycDocumentMap {
  passportPhotoUrl?: string;
  aadhaarFrontUrl?: string;
  aadhaarBackUrl?: string;
  panCardUrl?: string;
  marksheetOrIdUrl?: string;
  companyProofUrl?: string;
  resumeUrl?: string;
  qualificationCertUrl?: string;
  idProofUrl?: string;
}

export interface StudentKycData {
  fullName: string;
  dob: string;
  gender: string;
  mobile: string;
  whatsapp: string;
  email: string;
  currentAddress: string;
  permanentAddress: string;
  guardianName: string;
  guardianPhone: string;
  emergencyContact: string;
  highestQualification: string;
  collegeOrCompany: string;
  selectedCourse: string;
  preferredBatchMode: "Online" | "Offline" | "Hybrid";
  preferredTiming: string;
  documents: KycDocumentMap;
  declarationAccepted: boolean;
}

export interface ClientKycData {
  organizationName: string;
  contactPersonName: string;
  designation: string;
  mobile: string;
  whatsapp: string;
  email: string;
  billingAddress: string;
  gstin?: string;
  pan: string;
  serviceType: string;
  projectBrief: string;
  documents: KycDocumentMap;
  declarationAccepted: boolean;
}

export interface HardwareBuyerKycData {
  fullNameOrInstitution: string;
  deliveryAddress: string;
  billingAddress: string;
  mobile: string;
  whatsapp: string;
  email: string;
  gstin?: string;
  requirementNotes: string;
  documents: KycDocumentMap;
  declarationAccepted: boolean;
}

export interface EmployeeKycData {
  fullName: string;
  roleExpertise: string;
  mobile: string;
  whatsapp: string;
  email: string;
  address: string;
  bankAccountNumber: string;
  ifsc: string;
  upiId: string;
  emergencyContact: string;
  documents: KycDocumentMap;
  declarationAccepted: boolean;
}

export interface PartnerKycData {
  fullName: string;
  mobile: string;
  whatsapp: string;
  email: string;
  city: string;
  primaryNetwork: "College" | "Corporate" | "Social" | "Freelancer / Agency" | "Other";
  upiId: string;
  bankAccountName: string;
  bankAccountNumber: string;
  ifsc: string;
  documents: KycDocumentMap;
  declarationAccepted: boolean;
}

export type AnyKycData =
  | StudentKycData
  | ClientKycData
  | HardwareBuyerKycData
  | EmployeeKycData
  | PartnerKycData;

export interface PaymentProofSubmission {
  id: string;
  uid: string;
  userName: string;
  userEmail: string;
  userPhone?: string;
  userRole: UserRole;
  purpose: "booking_fee" | "installment";
  billingPlanId?: string;
  installmentId?: string;
  itemTitle: string;
  baseAmount: number;
  lateFeeAmount: number;
  totalAmount: number;
  paymentMode: PaymentMode;
  paymentApp?: UpiAppName;
  transactionId?: string;
  screenshotUrl?: string;
  paidAt: string;
  remarks?: string;
  status: "pending" | "approved" | "rejected";
  verificationStatus?: "PENDING" | "VERIFIED" | "REJECTED";
  rejectionReason?: string;
  receiptNumber?: string;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

export type VaultDocumentCategory =
  | "admission_form"
  | "onboarding_form"
  | "receipt"
  | "invoice"
  | "syllabus"
  | "welcome_pack"
  | "agreement"
  | "scope_summary";

export interface UserVaultDocument {
  id: string;
  uid: string;
  title: string;
  category: VaultDocumentCategory;
  fileName: string;
  downloadUrl: string;
  referenceId?: string;
  storagePath?: string;
  createdAt: string;
}

export interface AppUser {
  uid: string;
  email: string;
  displayName: string;
  phone?: string;
  role: UserRole;
  requestedRole?: Exclude<UserRole, "admin">;
  onboardingStatus?: OnboardingStatus;
  photoURL?: string;
  createdAt: string;
  approvedAt?: string;
  approvedBy?: string;
  rejectionReason?: string;
  active: boolean;
  referredBy?: string | null;
  // KYC & Booking Fee
  kycData?: Record<string, unknown>;
  kycSubmittedAt?: string;
  kycVerifiedAt?: string;
  kycDocsOptional?: boolean;
  kycDocsWaiverStatus?: "none" | "pending" | "approved" | "rejected";
  kycDocsWaiverReason?: string;
  kycDocsWaiverRequestedAt?: string;
  kycDocsWaiverApprovedBy?: string;
  bookingFeeRequired?: number;
  bookingFeeProofId?: string;
  bookingFeeStatus?: "not_required" | "pending" | "approved" | "rejected";
  // Late fee override
  lateFeePolicy?: LateFeePolicy;
  // Student-specific
  parentName?: string;
  parentWhatsapp?: string;
  parentEmail?: string;
  enrolledCourseIds?: string[];
  // Employee-specific
  designation?: string;
  department?: string;
  assignedBatchIds?: string[];
}

export interface SyllabusModule {
  id: string;
  moduleNumber: number;
  title: string;
  durationWeeks: string;
  topics: string[];
  outcome?: string;
  isVisible?: boolean;
}

export interface Course {
  id: string;
  slug: string;
  title: string;
  shortTitle: string;
  category: "flagship" | "specialist";
  instructorType: "Founder-Led" | "Specialist Trainer-Led";
  instructorName: string;
  tagline: string;
  description: string;
  duration: string;
  totalHours: string;
  schedule: string;
  mode: "Hybrid (Thane + Live Online)" | "Live Online & Classroom";
  standardFee: number;
  admissionFee: number;
  installmentMonths: number;
  level: "Beginner to Pro" | "Beginner Friendly" | "Intermediate" | "Final-Year / Project";
  highlights: string[];
  tools: string[];
  modules: SyllabusModule[];
  nextBatchDate: string;
  seatsLeft: number;
  published: boolean;
  isVisible?: boolean;
  displayOrder: number;
  accentColor: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: "embedded-kit" | "lab-kit" | "custom-pc" | "laptop";
  categoryLabel: string;
  shortDescription: string;
  description: string;
  price: number;
  inStock: boolean;
  stockCount: number;
  badge?: string;
  specs: string[];
  contents: string[];
  warranty: string;
  leadTime: string;
  published: boolean;
  isVisible?: boolean;
}

export interface ServiceOffering {
  id: string;
  slug: string;
  category: "web-apps" | "ai-automation" | "iot-prototyping";
  title: string;
  tagline: string;
  description: string;
  startingPrice: string;
  timeline: string;
  deliverables: string[];
  techStack: string[];
  published: boolean;
  isVisible?: boolean;
}

export interface PortfolioItem {
  id: string;
  title: string;
  category: "Web & App" | "AI & RAG" | "Embedded & IoT";
  client: string;
  summary: string;
  impact: string;
  stack: string[];
  isVisible?: boolean;
}

export interface CorporateProgram {
  id: string;
  type: "workshop" | "fdp" | "lab-setup";
  title: string;
  audience: string;
  duration: string;
  summary: string;
  outcomes: string[];
  format: string;
  published: boolean;
  isVisible?: boolean;
}

export interface Batch {
  id: string;
  courseId: string;
  courseTitle: string;
  name: string;
  schedule: string;
  teacherUids: string[];
  teacherNames: string[];
  studentUids: string[];
  startDate: string;
  active: boolean;
}

export interface AttendanceLog {
  id: string;
  batchId: string;
  batchName: string;
  courseId: string;
  courseTitle: string;
  sessionDate: string; // YYYY-MM-DD
  sessionLabel: string;
  teacherUid: string;
  teacherName: string;
  studentUid: string;
  studentName: string;
  status: "present" | "absent";
  availableTopics: string[];
  // Step 2 (student sign-off)
  topicSignOffSubmitted: boolean;
  coveredTopics: string[];
  confirmedDate?: string;
  lectureRating?: number; // 1-5
  lectureFeedback?: string;
  signedOffAt?: string;
  createdAt: string;
}

export interface EmployeeAttendanceRecord {
  id: string;
  employeeUid: string;
  employeeName: string;
  date: string; // YYYY-MM-DD
  clockInAt: string;
  clockOutAt?: string;
  clockInGeo?: string;
  clockOutGeo?: string;
  totalMinutes?: number;
  notes?: string;
  status: "clocked-in" | "completed";
}

export interface LeaveRequest {
  id: string;
  employeeUid: string;
  employeeName: string;
  fromDate: string;
  toDate: string;
  reason: string;
  status: "pending" | "approved" | "rejected";
  createdAt: string;
}

export type ProjectStage =
  | "Requirement Confirmed"
  | "In Development / Hardware Assembly"
  | "Testing & QA"
  | "Delivered";

export interface ClientOrderProject {
  id: string;
  orderNumber: string;
  clientUid: string;
  clientName: string;
  type: "service" | "hardware" | "pc-build";
  title: string;
  summary: string;
  currentStage: ProjectStage;
  stageProgress: number; // 0-100
  totalAmount: number;
  paidAmount: number;
  dueDate: string;
  previewUrl?: string;
  deliverables: { name: string; type: string; url?: string; uploadedAt: string }[];
  statusNotes: { date: string; author: string; note: string }[];
  assignedEmployeeUids: string[];
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  receiptNumber: string; // DIT-YYYY-XXXX
  uid: string;
  payerName: string;
  payerEmail: string;
  payerPhone?: string;
  purposeType: "course_fee" | "store_order" | "service_invoice" | "booking_fee";
  itemTitle: string;
  referenceId?: string;
  billingPlanId?: string;
  installmentId?: string;
  baseAmount?: number;
  lateFeeAmount?: number;
  amount: number; // INR
  totalFee: number;
  balanceRemaining: number;
  method: "razorpay" | "cashfree" | "upi_manual" | "upi" | "imps" | "neft" | "cash" | "bank_transfer";
  transactionRef?: string;
  razorpayOrderId?: string;
  razorpayPaymentId?: string;
  cashfreeOrderId?: string;
  cashfreePaymentId?: string;
  bankReference?: string;
  status: "paid" | "refunded" | "failed";
  notes?: string;
  createdAt: string;
}

export interface InquiryRecord {
  id: string;
  source: "institute" | "store" | "services" | "corporate";
  name: string;
  email: string;
  phone: string;
  organization?: string;
  subject: string;
  message: string;
  status: "new" | "contacted" | "converted" | "closed";
  createdAt: string;
}

export interface FAQItem {
  question: string;
  answer: string;
  isVisible?: boolean;
}

export type FeedbackMediaType = "text" | "audio" | "video";

export interface FeedbackItem {
  id: string;
  name: string;
  role: string;
  vertical: "Institute" | "Store" | "Services" | "Corporate";
  rating: number; // 1-5
  type: FeedbackMediaType;
  quote: string;
  mediaUrl?: string; // Audio mp3/wav/m4a or Video mp4/YouTube embed URL
  duration?: string; // e.g., "01:24"
  verified?: boolean;
  createdAt?: string;
  isVisible?: boolean;
}

export type FeedbackSubmissionStatus = "pending" | "approved" | "rejected";

export interface FeedbackSubmission {
  id: string;
  name: string;
  role: "Student" | "Client" | "Hardware Buyer" | "College / Corporate";
  roleDetail?: string;
  vertical: "Institute" | "Store" | "Services" | "Corporate";
  rating: number; // 1-5
  type: FeedbackMediaType;
  quote: string;
  mediaUrl?: string;
  status: FeedbackSubmissionStatus;
  createdAt: string;
  reviewedAt?: string;
  reviewedBy?: string;
}

// -----------------------------------------------------------------------------
// Custom Admin-Only Billing Plans (Discounts, Partial Payments & EMI)
// -----------------------------------------------------------------------------
export type BillingPlanType = "full" | "partial" | "emi";
export type BillingDiscountType = "none" | "flat" | "percent";

export interface BillingInstallment {
  id: string;
  label: string;
  amount: number;
  dueDate: string; // YYYY-MM-DD
  dueDateTime?: string; // ISO string or YYYY-MM-DDTHH:mm
  status: "pending" | "paid";
  paidAt?: string;
  receiptNumber?: string;
  lateFeeAmount?: number; // Manual override or snapshotted late fee
  lateFeeWaived?: boolean;
  lateFeeNotes?: string;
  remindersSent?: string[];
  lastReminderAt?: string;
}

export interface BillingPlan {
  id: string;
  uid: string;
  userName: string;
  userEmail: string;
  userPhone?: string;
  userRole: "student" | "client" | "hardware_buyer";
  purposeType: "course_fee" | "store_order" | "service_invoice";
  itemId: string;
  itemTitle: string;
  standardAmount: number;
  discountType: BillingDiscountType;
  discountValue: number;
  finalAmount: number;
  bookingFeeCredit?: number;
  planType: BillingPlanType;
  lateFeePolicy?: LateFeePolicy;
  installments: BillingInstallment[];
  active: boolean;
  notes?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

// -----------------------------------------------------------------------------
// Auth-Gated Syllabus Download Leads
// -----------------------------------------------------------------------------
export interface SyllabusDownloadLead {
  id: string;
  uid: string;
  name?: string;
  email: string;
  phone?: string;
  courseSlug: string;
  courseTitle?: string;
  timestamp: string;
}

// -----------------------------------------------------------------------------
// Site-Wide CMS Schema (`site_content` collection)
// -----------------------------------------------------------------------------
export interface PortalCardCMS {
  id: "institute" | "store" | "services" | "corporate";
  href: string;
  eyebrow: string;
  title: string;
  description: string;
  meta: string;
  cta: string;
  isVisible?: boolean;
}

export interface EcosystemTabCMS {
  id: "institute" | "store" | "services" | "corporate";
  label: string;
  title: string;
  subtitle: string;
  description: string;
  highlights: string[];
  metrics: { label: string; value: string }[];
  ctaLabel: string;
  ctaHref: string;
}

export interface ImpactStatCMS {
  id: string;
  label: string;
  value: number;
  suffix: string;
  displayValue?: string; // Optional factual text/credential headline (e.g., "100% Live", "MSME & Gumasta")
  description: string;
  isVisible?: boolean;
}

export interface TestimonialCMS {
  id: string;
  name: string;
  role: string;
  vertical: "Institute" | "Store" | "Services" | "Corporate";
  quote: string;
  rating: number;
  isVisible?: boolean;
}

export interface FounderSpotlightCMS {
  badge: string;
  name: string;
  title: string;
  bio: string;
  highlights: string[];
  location: string;
  credentials: string[];
}

export interface HomepageSectionVisibility {
  hero?: boolean;
  portalCards?: boolean;
  ecosystemPreview?: boolean;
  impactStrip?: boolean;
  founder?: boolean;
  techStack?: boolean;
  feedback?: boolean;
  testimonials?: boolean;
  faqs?: boolean;
  ctaBanner?: boolean;
}

export interface HomepageCMS {
  heroBadge: string;
  heroTitlePrefix: string;
  heroTitleHighlight: string;
  heroSubtitle: string;
  sectionVisibility?: HomepageSectionVisibility;
  portalCards: PortalCardCMS[];
  ecosystemTabs: EcosystemTabCMS[];
  impactStats: ImpactStatCMS[];
  founder: FounderSpotlightCMS;
  techStack: string[];
  testimonials: TestimonialCMS[];
  feedbackItems?: FeedbackItem[];
  faqs: FAQItem[];
  ctaTitle: string;
  ctaSubtitle: string;
  ctaPrimaryLabel: string;
  ctaPrimaryHref: string;
  ctaSecondaryLabel: string;
  ctaSecondaryHref: string;
}

export interface ContactCMS {
  phone: string;
  email: string;
  whatsappDigits: string;
  addressFull: string;
  cityShort: string;
  hours: string;
  udyam: string;
  gumasta: string;
}

export type SiteContentSection = "homepage" | "courses" | "store" | "services" | "corporate" | "contact";

export interface StoreCMS {
  products: Product[];
  faqs: FAQItem[];
}

export interface CoursesCMS {
  courses: Course[];
  faqs: FAQItem[];
}

export interface ServicesCMS {
  services: ServiceOffering[];
  portfolio: PortfolioItem[];
  faqs: FAQItem[];
}

export interface CorporateCMS {
  programs: CorporateProgram[];
  faqs: FAQItem[];
}

// -----------------------------------------------------------------------------
// Referral & Affiliate Partner Program Types
// -----------------------------------------------------------------------------
export type CommissionType = "percent" | "flat";
export type ReferralStatus = "lead" | "pending" | "eligible" | "paid" | "rejected";

export interface ReferralCommissionRule {
  itemId: string; // "default" | courseId | productId | "services"
  itemLabel: string;
  type: CommissionType;
  value: number; // percent (0-100) or flat INR
}

export interface ReferralSettings {
  programEnabled: boolean;
  defaultCommissionType: CommissionType;
  defaultCommissionValue: number;
  cookieDays: number;
  itemRules: ReferralCommissionRule[];
}

export interface ReferralPartner {
  id: string;
  uid: string;
  name: string;
  email: string;
  phone?: string;
  referralCode: string; // e.g., REF-A1B2
  upiId?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankIfsc?: string;
  totalClicks: number;
  totalLeads: number;
  pendingEarnings: number;
  eligibleEarnings: number;
  paidEarnings: number;
  active: boolean;
  createdAt: string;
}

export interface ReferralRecord {
  id: string;
  partnerUid: string;
  partnerCode: string;
  partnerName: string;
  referredUid?: string;
  referredName: string;
  referredEmail: string;
  referredPhone?: string;
  purposeType: "course_fee" | "store_order" | "service_invoice" | "inquiry" | "signup";
  itemId?: string;
  itemTitle: string;
  orderTotal: number;
  paidTotal: number;
  paymentPct: number; // 0-100
  commissionType: CommissionType;
  commissionValue: number;
  commissionAmount: number;
  status: ReferralStatus; // ONLY moves to "eligible" when paymentPct === 100
  receiptNumber?: string;
  payoutRef?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReferralPayout {
  id: string;
  partnerUid: string;
  partnerCode: string;
  partnerName: string;
  amount: number;
  method: "upi" | "bank_transfer";
  transactionRef: string;
  referralIds: string[];
  paidAt: string;
  paidBy: string;
  notes?: string;
}
