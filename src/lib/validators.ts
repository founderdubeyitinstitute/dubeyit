import { z } from "zod";

const phoneRegex = /^[+]?[\d\s-]{10,15}$/;

export const roleSchema = z.enum([
  "admin",
  "student",
  "client",
  "hardware_buyer",
  "employee",
  "partner",
]);

export const publicSignupRoleSchema = z.enum([
  "student",
  "client",
  "hardware_buyer",
  "employee",
  "partner",
]);

export const paymentModeSchema = z.enum(["upi", "imps", "neft", "cash", "razorpay", "cashfree"]);
export const activePaymentModeSchema = z.enum([
  "UPI_DIRECT",
  "CASHFREE",
  "RAZORPAY",
  "UPI_AND_CASHFREE",
  "BOTH",
]);
export const bankAccountTypeSchema = z.enum(["Savings", "Current"]);
export const upiAppNameSchema = z.enum([
  "GPay",
  "PhonePe",
  "Paytm",
  "Bank Transfer",
  "Cash",
  "Razorpay",
  "Cashfree",
]);

export const paymentConfigSchema = z.object({
  activeMode: activePaymentModeSchema.default("UPI_DIRECT"),
  merchantName: z.string().trim().min(2, "Merchant name is required").max(120),
  merchantUpiId: z
    .string()
    .trim()
    .min(3, "Valid UPI ID is required")
    .max(100)
    .regex(/^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$/, "Enter a valid UPI ID (e.g., name@bank)"),
  customQrImageBase64: z
    .string()
    .max(700_000, "Compressed QR image is too large (max ~500 KB)")
    .optional()
    .default("")
    .refine(
      (v) => !v || v.startsWith("data:image/"),
      "Custom QR must be a valid image data URL"
    ),
  bankAccountHolder: z.string().trim().min(2, "Account holder name is required").max(120),
  bankName: z.string().trim().min(2, "Bank name is required").max(120),
  bankAccountNumber: z.string().trim().max(40).default(""),
  bankIfsc: z
    .string()
    .trim()
    .max(20)
    .default("")
    .transform((v) => v.toUpperCase()),
  bankAccountType: bankAccountTypeSchema.default("Savings"),
  bankBranch: z.string().trim().max(100).optional().default(""),
  razorpayEnabled: z.boolean().default(false),
  cashfreeEnabled: z.boolean().default(false),
});

export function isValidTwelveDigitUtr(value: string): boolean {
  return /^\d{12}$/.test(value.trim());
}

export const lateFeePolicySchema = z.object({
  enabled: z.boolean().default(true),
  type: z.enum(["flat_per_day", "percent_per_day", "flat_once"]).default("flat_per_day"),
  value: z.number().min(0).max(100000),
  graceHours: z.number().min(0).max(720).default(24),
  maxCap: z.number().min(0).max(500000).default(2000),
});

export const onboardingSettingsSchema = z.object({
  bookingFees: z.object({
    student: z.number().int().min(0).max(200000),
    client: z.number().int().min(0).max(200000),
    hardware_buyer: z.number().int().min(0).max(200000),
    employee: z.number().int().min(0).max(200000),
    partner: z.number().int().min(0).max(200000),
  }),
  bankDetails: z.object({
    accountName: z.string().min(2).max(120),
    bankName: z.string().min(2).max(120),
    accountNumber: z.string().max(40).default(""),
    ifsc: z.string().max(20).default(""),
    upiId: z.string().min(3).max(100),
    branch: z.string().max(100).optional().default(""),
  }),
  defaultLateFeePolicy: lateFeePolicySchema,
});

export const paymentProofInputSchema = z
  .object({
    purpose: z.enum(["booking_fee", "installment"]),
    billingPlanId: z.string().max(120).optional(),
    installmentId: z.string().max(120).optional(),
    itemTitle: z.string().min(2).max(220),
    baseAmount: z.number().min(0).max(2000000),
    lateFeeAmount: z.number().min(0).max(500000).optional().default(0),
    totalAmount: z.number().min(0).max(2500000),
    paymentMode: paymentModeSchema,
    paymentApp: upiAppNameSchema.optional(),
    transactionId: z.string().max(120).optional().default(""),
    screenshotUrl: z.string().max(800).optional().default(""),
    paidAt: z.string().min(4).max(60),
    remarks: z.string().max(500).optional().default(""),
  })
  .refine(
    (data) => {
      if (
        data.totalAmount <= 0 ||
        data.paymentMode === "cash" ||
        data.paymentMode === "razorpay" ||
        data.paymentMode === "cashfree"
      ) {
        return true;
      }
      return /^\d{12}$/.test(data.transactionId.trim());
    },
    {
      message:
        "Please enter the exact 12-digit UTR / Transaction Reference Number (or select Cash if paying in person).",
    }
  );

export const inquirySchema = z.object({
  source: z.enum(["institute", "store", "services", "corporate", "chatbot", "refer"]),
  name: z.string().min(2, "Please enter your full name").max(100),
  email: z.string().email("Enter a valid email address").max(120),
  phone: z.string().regex(phoneRegex, "Enter a valid phone / WhatsApp number"),
  organization: z.string().max(150).optional().default(""),
  subject: z.string().min(3, "Subject is required").max(160),
  message: z.string().min(10, "Please share a few details (min 10 chars)").max(3000),
  referralCode: z.string().max(24).optional(),
});

export const createPaymentOrderSchema = z.object({
  purposeType: z.enum(["course_fee", "store_order", "service_invoice"]),
  itemId: z.string().min(1).max(300),
  itemTitle: z.string().min(2).max(200),
  amount: z.number().int().min(100, "Minimum amount is ₹100").max(2000000),
  totalFee: z.number().int().min(100).max(2000000),
  payerName: z.string().min(2).max(100),
  payerEmail: z.string().email().max(120),
  payerPhone: z.string().regex(phoneRegex).optional(),
  billingPlanId: z.string().max(120).optional(),
  installmentId: z.string().max(120).optional(),
  cartItems: z
    .array(
      z.object({
        productId: z.string().min(1).max(120),
        qty: z.number().int().min(1).max(100),
      })
    )
    .optional(),
});

export const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(5),
  razorpay_payment_id: z.string().min(5),
  razorpay_signature: z.string().min(10),
  meta: z.object({
    uid: z.string().optional(),
    payerName: z.string().min(2).max(100),
    payerEmail: z.string().email().max(120),
    payerPhone: z.string().optional(),
    purposeType: z.enum(["course_fee", "store_order", "service_invoice"]),
    itemTitle: z.string().min(2).max(200),
    referenceId: z.string().optional(),
    amount: z.number().int().min(100),
    totalFee: z.number().int().min(100),
    billingPlanId: z.string().optional(),
    installmentId: z.string().optional(),
  }),
});

export const billingInstallmentSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(2).max(160),
  amount: z.number().int().min(1).max(2000000),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  dueDateTime: z.string().max(60).optional(),
  status: z.enum(["pending", "paid"]).default("pending"),
  paidAt: z.string().optional(),
  receiptNumber: z.string().optional(),
  lateFeeAmount: z.number().min(0).max(500000).optional(),
  lateFeeWaived: z.boolean().optional(),
  lateFeeNotes: z.string().max(300).optional(),
  remindersSent: z.array(z.string()).optional(),
  lastReminderAt: z.string().optional(),
});

export const billingPlanSchema = z.object({
  id: z.string().max(120).optional(),
  uid: z.string().min(1).max(120),
  userName: z.string().min(2).max(120),
  userEmail: z.string().email().max(120),
  userPhone: z.string().max(30).optional(),
  userRole: z.enum(["student", "client", "hardware_buyer"]),
  purposeType: z.enum(["course_fee", "store_order", "service_invoice"]),
  itemId: z.string().min(1).max(160),
  itemTitle: z.string().min(2).max(200),
  standardAmount: z.number().int().min(100).max(2000000),
  discountType: z.enum(["none", "flat", "percent"]),
  discountValue: z.number().min(0).max(2000000),
  finalAmount: z.number().int().min(100).max(2000000),
  bookingFeeCredit: z.number().int().min(0).max(500000).optional(),
  planType: z.enum(["full", "partial", "emi"]),
  lateFeePolicy: lateFeePolicySchema.optional(),
  installments: z.array(billingInstallmentSchema).min(1),
  active: z.boolean().default(true),
  notes: z.string().max(600).optional(),
});

export const cmsSectionSchema = z.enum([
  "homepage",
  "courses",
  "store",
  "services",
  "corporate",
  "contact",
]);

export const manualPaymentSchema = z.object({
  uid: z.string().min(1),
  payerName: z.string().min(2).max(100),
  payerEmail: z.string().email(),
  payerPhone: z.string().optional(),
  purposeType: z.enum(["course_fee", "store_order", "service_invoice"]),
  itemTitle: z.string().min(2).max(200),
  amount: z.number().int().min(1).max(2000000),
  totalFee: z.number().int().min(1).max(2000000),
  method: z.enum(["upi_manual", "cash", "bank_transfer"]),
  notes: z.string().max(400).optional(),
});

export const markAttendanceSchema = z.object({
  batchId: z.string().min(1),
  studentUid: z.string().min(1),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  sessionLabel: z.string().min(2).max(120),
  status: z.enum(["present", "absent"]),
  availableTopics: z.array(z.string().min(1).max(160)).min(1),
});

export const topicSignOffSchema = z.object({
  attendanceLogId: z.string().min(1),
  coveredTopics: z.array(z.string().min(1).max(160)).min(1, "Select at least one topic covered"),
  confirmedDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lectureRating: z.number().int().min(1).max(5),
  lectureFeedback: z.string().min(5, "Please add brief feedback (min 5 characters)").max(1000),
});

export const provisionUserSchema = z.object({
  email: z.string().email(),
  displayName: z.string().min(2).max(100),
  password: z.string().min(8, "Password must be at least 8 characters").max(100),
  phone: z.string().regex(phoneRegex).optional(),
  role: roleSchema,
  designation: z.string().max(100).optional(),
});

export const parentSettingsSchema = z.object({
  parentName: z.string().min(2).max(100),
  parentWhatsapp: z.string().regex(phoneRegex, "Enter valid WhatsApp number"),
  parentEmail: z.string().email("Enter valid parent email"),
});

export const leaveRequestSchema = z.object({
  fromDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  toDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  reason: z.string().min(5).max(500),
});

export const orderTrackLookupSchema = z.object({
  orderNumber: z.string().min(3).max(40),
});

export const weeklyReportTriggerSchema = z.object({
  studentUid: z.string().optional(),
  parentName: z.string().optional(),
  parentEmail: z.string().email().optional(),
  parentWhatsapp: z.string().optional(),
  studentName: z.string().optional(),
  courseTitle: z.string().optional(),
  attendancePct: z.number().min(0).max(100).optional(),
  topicsCovered: z.array(z.string()).optional(),
  pendingFee: z.number().min(0).optional(),
});

export const feedbackSubmissionSchema = z.object({
  name: z.string().min(2, "Please enter your name").max(100),
  role: z.enum(["Student", "Client", "Hardware Buyer", "College / Corporate"]),
  roleDetail: z.string().max(100).optional().default(""),
  rating: z.number().int().min(1, "Select a rating between 1 and 5").max(5),
  quote: z.string().min(15, "Please share at least a sentence (min 15 chars)").max(1500),
  mediaUrl: z
    .string()
    .max(500)
    .optional()
    .default("")
    .refine(
      (val) => {
        if (!val.trim()) return true;
        try {
          const parsed = new URL(val.trim());
          return parsed.protocol === "https:" || parsed.protocol === "http:";
        } catch {
          return false;
        }
      },
      { message: "Please provide a valid http(s) audio or video link" }
    ),
});
