import { z } from "zod";

// ==========================================
// AUTH SCHEMAS & DTOS (SH-01)
// ==========================================

export const RegisterSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(128),
  businessName: z.string().trim().min(2, "Business name is required").max(120),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export interface AuthUserDto {
  id: string;
  email: string;
  name: string;
  roleTitle?: string;
  emailVerified: boolean;
  merchantId: string | null;
}

export const UpdateProfileSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Enter a valid email address").optional(),
  roleTitle: z.string().trim().min(2).max(60).optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

// ==========================================
// MERCHANT & BUSINESS HOURS (SH-01)
// ==========================================

const TIME_24H_REGEX = /^([01]\d|2[0-3]):[0-5]\d$/;

export const BusinessHoursItemSchema = z.object({
  dayOfWeek: z.number().int().min(0).max(6),
  openTime: z.string().regex(TIME_24H_REGEX, "Use HH:MM 24-hour format"),
  closeTime: z.string().regex(TIME_24H_REGEX, "Use HH:MM 24-hour format"),
  isClosed: z.boolean(),
});
export type BusinessHoursItemDto = z.infer<typeof BusinessHoursItemSchema>;

export const UpdateBusinessHoursSchema = z.object({
  hours: z.array(BusinessHoursItemSchema).length(7, "Provide all 7 days"),
});
export type UpdateBusinessHoursInput = z.infer<typeof UpdateBusinessHoursSchema>;

const optionalUrlSchema = z
  .string()
  .trim()
  .url("Enter a valid URL")
  .or(z.literal(""))
  .optional()
  .nullable();

export const UpdateMerchantSchema = z.object({
  name: z.string().trim().min(2, "Store name is required").max(120),
  logoUrl: optionalUrlSchema,
  bannerUrl: optionalUrlSchema,
  primaryColor: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, "Use hex color e.g. #0D9488")
    .default("#0D9488"),
  currency: z.string().trim().min(3).max(5).default("INR"),
  timezone: z.string().trim().min(2).max(64).default("Asia/Kolkata"),
  googleReviewUrl: optionalUrlSchema,
  address: z.string().trim().max(240).optional().nullable(),
});
export type UpdateMerchantInput = z.infer<typeof UpdateMerchantSchema>;

export interface MerchantDto {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  primaryColor: string;
  currency: string;
  timezone: string;
  googleReviewUrl: string | null;
  address?: string | null;
  posApiKey: string;
  businessHours: BusinessHoursItemDto[];
}

export interface AuthResponseDto {
  token: string;
  user: AuthUserDto;
  merchant: MerchantDto;
}

// ==========================================
// CUSTOMERS & ORDERS (SH-01)
// ==========================================

export const LifecycleStageSchema = z.enum(["NEW", "ACTIVE", "AT_RISK", "LAPSED"]);
export type LifecycleStageDto = z.infer<typeof LifecycleStageSchema>;

export const CustomerFilterSchema = z.object({
  search: z.string().trim().optional(),
  lifecycleStage: LifecycleStageSchema.optional(),
  tag: z.string().trim().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
  sortBy: z
    .enum(["createdAt", "lastVisitAt", "totalSpent", "visitCount", "pointsBalance"])
    .default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
});
export type CustomerFilterInput = z.infer<typeof CustomerFilterSchema>;

export const CsvCustomerRowSchema = z.object({
  phone: z.string().trim().min(8, "Phone must be at least 8 digits").max(20),
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().email("Invalid email").optional().or(z.literal("")),
  birthday: z.string().trim().optional(),
  anniversary: z.string().trim().optional(),
  tags: z.array(z.string().trim()).optional(),
  amount: z.coerce.number().nonnegative().optional(),
  totalSpent: z.coerce.number().nonnegative().optional(),
  visitCount: z.coerce.number().int().nonnegative().optional(),
});
export type CsvCustomerRowInput = z.infer<typeof CsvCustomerRowSchema>;

export const ImportCustomersCsvSchema = z.object({
  rows: z.array(CsvCustomerRowSchema).min(1, "At least one row is required"),
});
export type ImportCustomersCsvInput = z.infer<typeof ImportCustomersCsvSchema>;

export interface CustomerSummaryDto {
  id: string;
  phone: string;
  isPhoneValid: boolean;
  name: string | null;
  email: string | null;
  birthday: string | null;
  tags: string[];
  pointsBalance: number;
  cashbackBalance: number;
  visitCount: number;
  totalSpent: number;
  lifecycleStage: LifecycleStageDto;
  lastVisitAt: string | null;
  createdAt: string;
}

export interface OrderDto {
  id: string;
  externalPosId: string | null;
  amount: number;
  source: "MANUAL" | "CSV" | "POS_WEBHOOK" | "QR";
  orderedAt: string;
}

export interface LoyaltyTransactionDto {
  id: string;
  txType: "EARN" | "REDEEM" | "CASHBACK_CREDIT" | "CASHBACK_REDEEM" | "EXPIRE" | "ADJUST";
  pointsDelta: number;
  cashbackDelta: number;
  revenueImpact: number;
  note: string | null;
  createdAt: string;
}

export interface CustomerDetailDto extends CustomerSummaryDto {
  orders: OrderDto[];
  loyaltyTransactions: LoyaltyTransactionDto[];
}

export interface PaginatedCustomersDto {
  items: CustomerSummaryDto[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  stageCounts: Record<LifecycleStageDto | "ALL", number>;
}

export interface CsvImportResultDto {
  importedCount: number;
  updatedCount: number;
  skippedCount: number;
  errors: Array<{ rowIndex: number; phone?: string; message: string }>;
}

// ==========================================
// LOYALTY, REWARDS, QR & PUBLIC MICROSITE (SH-02)
// ==========================================

export const CashbackModeSchema = z.enum(["BASIC", "LIFETIME_SPENT"]);
export type CashbackModeDto = z.infer<typeof CashbackModeSchema>;

export const LoyaltyRewardTierSchema = z.object({
  id: z.string().min(1),
  title: z.string().trim().min(1, "Reward title is required").max(120),
  pointsCost: z.coerce.number().int().min(1, "Points cost must be at least 1"),
  cashbackCost: z.coerce.number().positive().optional(),
  description: z.string().trim().max(300).optional(),
  rewardType: z
    .enum(["FREE_ITEM", "PERCENT_DISCOUNT", "FLAT_DISCOUNT"])
    .optional(),
  value: z.coerce.number().nonnegative().optional(),
  minOrderAmount: z.coerce.number().nonnegative().optional(),
  isActive: z.boolean().optional(),
});
export type LoyaltyRewardTierDto = z.infer<typeof LoyaltyRewardTierSchema>;

export const RewardCatalogItemSchema = LoyaltyRewardTierSchema;
export type RewardCatalogItemDto = LoyaltyRewardTierDto;

export const CashbackTierSchema = z
  .object({
    minLifetimeSpend: z.coerce.number().nonnegative().optional(),
    minLifetimeSpent: z.coerce.number().nonnegative().optional(),
    percent: z.coerce
      .number()
      .min(0.5, "Cashback percentage must be at least 0.5%")
      .max(100, "Cashback percentage cannot exceed 100%"),
  })
  .transform((tier) => ({
    minLifetimeSpend: tier.minLifetimeSpend ?? tier.minLifetimeSpent ?? 0,
    percent: tier.percent,
  }));
export type CashbackTierDto = z.infer<typeof CashbackTierSchema>;

export const LoyaltyRulesConfigSchema = z.object({
  percent: z.coerce
    .number()
    .min(0.5, "Cashback percentage must be at least 0.5%")
    .max(100, "Cashback percentage cannot exceed 100%")
    .optional(),
  tiers: z.array(CashbackTierSchema).optional(),
  spendUnit: z.coerce.number().positive().optional(),
  pointsPerUnit: z.coerce.number().int().positive().optional(),
  pointsPerVisit: z.coerce.number().int().positive().optional(),
  minRedeemCashback: z.coerce.number().nonnegative().optional(),
  minOrderAmount: z.coerce.number().nonnegative().optional(),
});
export type LoyaltyRulesConfigDto = z.infer<typeof LoyaltyRulesConfigSchema>;

export const UpsertLoyaltyProgramSchema = z
  .object({
    type: z.enum(["CASHBACK", "AMOUNT_SPENT", "VISIT_MADE"]),
    cashbackMode: CashbackModeSchema.optional().nullable(),
    isActive: z.boolean().default(true),
    rulesConfig: LoyaltyRulesConfigSchema,
    rewardsCatalog: z.array(LoyaltyRewardTierSchema).default([]),
  })
  .superRefine((val, ctx) => {
    if (val.type === "CASHBACK") {
      const mode = val.cashbackMode ?? "BASIC";
      if (mode === "BASIC" && !val.rulesConfig.percent) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Cashback percentage is required",
          path: ["rulesConfig", "percent"],
        });
      }
      if (
        mode === "LIFETIME_SPENT" &&
        (!val.rulesConfig.tiers || val.rulesConfig.tiers.length === 0) &&
        !val.rulesConfig.percent
      ) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "At least one cashback tier is required",
          path: ["rulesConfig", "tiers"],
        });
      }
    } else if (val.type === "AMOUNT_SPENT") {
      if (!val.rulesConfig.spendUnit || !val.rulesConfig.pointsPerUnit) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Spend unit and points per unit are required",
          path: ["rulesConfig"],
        });
      }
    } else if (val.type === "VISIT_MADE") {
      if (!val.rulesConfig.pointsPerVisit) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: "Points per visit is required",
          path: ["rulesConfig", "pointsPerVisit"],
        });
      }
    }
  });
export type UpsertLoyaltyProgramInput = z.infer<typeof UpsertLoyaltyProgramSchema>;
export type UpsertLoyaltyProgramDto = UpsertLoyaltyProgramInput;

export interface LoyaltyProgramDto {
  id: string;
  merchantId: string;
  type: "CASHBACK" | "AMOUNT_SPENT" | "VISIT_MADE";
  cashbackMode: CashbackModeDto | null;
  isActive: boolean;
  rulesConfig: LoyaltyRulesConfigDto;
  rewardsCatalog: LoyaltyRewardTierDto[];
  createdAt?: string;
  updatedAt: string;
}

export const RedeemLoyaltySchema = z
  .object({
    customerId: z.string().min(1).optional(),
    phone: z.string().trim().min(8).max(20).optional(),
    rewardId: z.string().min(1).optional(),
    pointsToRedeem: z.coerce.number().int().positive().optional(),
    cashbackToRedeem: z.coerce.number().positive().optional(),
    orderAmount: z.coerce.number().nonnegative().optional(),
    note: z.string().trim().max(300).optional(),
  })
  .refine((v) => Boolean(v.customerId || v.phone), {
    message: "Customer is required",
  })
  .refine((v) => Boolean(v.rewardId || v.pointsToRedeem || v.cashbackToRedeem), {
    message: "Select a reward or enter points/cashback to redeem",
  });
export type RedeemLoyaltyInput = z.infer<typeof RedeemLoyaltySchema>;
export type RedeemLoyaltyDto = RedeemLoyaltyInput;

export interface RedeemLoyaltyResultDto {
  customer: CustomerDetailDto;
  transaction: LoyaltyTransactionDto;
}

export const QrPurposeSchema = z.enum(["LOYALTY_CHECKIN", "FEEDBACK", "REFERRAL"]);
export type QrPurposeDto = z.infer<typeof QrPurposeSchema>;

export const CreateQrCodeSchema = z.object({
  label: z.string().trim().min(2, "QR label is required").max(120),
  purpose: QrPurposeSchema.default("LOYALTY_CHECKIN"),
});
export type CreateQrCodeInput = z.infer<typeof CreateQrCodeSchema>;
export type CreateQrCodeDto = CreateQrCodeInput;

export interface QrCodeDto {
  id: string;
  merchantId?: string;
  label: string;
  purpose: QrPurposeDto;
  shortCode: string;
  scanCount: number;
  shortUrl?: string;
  targetUrl?: string;
  createdAt: string;
}

export const PublicCheckinSchema = z.object({
  phone: z.string().trim().min(8, "Enter a valid mobile number").max(20),
  name: z.string().trim().max(120).optional(),
  email: z.string().trim().email().optional(),
  qrShortCode: z.string().trim().optional(),
});
export type PublicCheckinInput = z.infer<typeof PublicCheckinSchema>;
export type PublicCheckinDto = PublicCheckinInput;

export const PublicRedeemSchema = z
  .object({
    phone: z.string().trim().min(8).max(20),
    rewardId: z.string().min(1).optional(),
    pointsToRedeem: z.coerce.number().int().positive().optional(),
    cashbackToRedeem: z.coerce.number().positive().optional(),
    cashbackAmount: z.coerce.number().positive().optional(),
    note: z.string().trim().max(300).optional(),
  })
  .refine(
    (v) =>
      Boolean(
        v.rewardId || v.pointsToRedeem || v.cashbackToRedeem || v.cashbackAmount
      ),
    {
      message: "Select a reward or cashback amount to redeem",
    }
  );
export type PublicRedeemInput = z.infer<typeof PublicRedeemSchema>;
export type PublicRedeemDto = PublicRedeemInput;

export interface PublicStoreSummaryDto {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  primaryColor: string;
  currency: string;
  googleReviewUrl: string | null;
}

export interface PublicMerchantDto extends PublicStoreSummaryDto {
  loyaltyProgram: LoyaltyProgramDto | null;
}

export interface PublicWalletDto {
  store: PublicStoreSummaryDto;
  customer: {
    id: string;
    phone: string;
    name: string | null;
    pointsBalance: number;
    cashbackBalance: number;
    visitCount: number;
    totalSpent: number;
    lifecycleStage: LifecycleStageDto;
  };
  loyaltyProgram: LoyaltyProgramDto | null;
  transactions: LoyaltyTransactionDto[];
}

// ==========================================
// ANALYTICS & SMART INSIGHTS (SPRINT 3)
// ==========================================

export const AnalyticsDaySchema = z.enum(["YESTERDAY", "TODAY"]);
export type AnalyticsDayDto = z.infer<typeof AnalyticsDaySchema>;

export interface DashboardHighlightsDto {
  day: AnalyticsDayDto;
  sales: number;
  orders: number;
  customers: number;
  rewardsRedeemed: number;
  hasBusinessHours: boolean;
  previous?: {
    sales: number;
    orders: number;
    customers: number;
    rewardsRedeemed: number;
  };
}

export interface TrendBucketDto {
  label: string;
  startDate: string;
  endDate: string;
  sales: number;
  orders: number;
  customers: number;
  rewardsRedeemed: number;
}

export interface DashboardTrendsDto {
  weeks: number;
  totals: {
    sales: number;
    orders: number;
    customers: number;
    rewardsRedeemed: number;
  };
  series: TrendBucketDto[];
}

export interface VisitFunnelStepDto {
  visitNumber: number;
  label: string;
  count: number;
  conversionPercent: number;
}

export interface MonthlyAovPointDto {
  month: string;
  averageOrderValue: number;
  orderCount: number;
}

export interface DashboardBenchmarksDto {
  captureRate30d: {
    validCapturedCount: number;
    totalOrdersCount: number;
    capturePercent: number;
    industryBenchmarkPercent: number;
  };
  visitFunnel6m: {
    fifthVisitPercent: number;
    steps: VisitFunnelStepDto[];
  };
  aov12m: {
    overallAov: number;
    series: MonthlyAovPointDto[];
  };
  programs: {
    loyalty: {
      redemptions: number;
      redemptionRate: number;
      estRevenueGain: number;
    };
    campaign: {
      totalSent: number;
      customersVisited: number;
      approxRevenueGain: number;
    };
    feedback: {
      totalFeedbacks: number;
      averageRating: number;
      negativePercent: number;
    };
    autoCampaign: {
      activeCount: number;
      totalCount: number;
      customersVisited: number;
      approxRevenueGain: number;
    };
    qrCodes: {
      activeCount: number;
      customersCaptured: number;
      approxRevenue: number;
    };
    referral: {
      potentialCustomers: number;
      newCustomers: number;
      approxRevenue: number;
    };
  };
}

export const SmartInsightCategorySchema = z.enum([
  "CAPTURE_RATE",
  "RETENTION",
  "LOYALTY",
  "CAMPAIGN",
]);
export type SmartInsightCategoryDto = z.infer<typeof SmartInsightCategorySchema>;

export const SmartInsightSeveritySchema = z.enum([
  "INFO",
  "WARNING",
  "OPPORTUNITY",
]);
export type SmartInsightSeverityDto = z.infer<typeof SmartInsightSeveritySchema>;

export interface SmartInsightDto {
  id: string;
  category: SmartInsightCategoryDto;
  severity: SmartInsightSeverityDto;
  title: string;
  description: string;
  ctaLabel: string | null;
  ctaRoute: string | null;
  isDismissed: boolean;
  createdAt: string;
}

export interface EmailReportResponseDto {
  queued: boolean;
  recipientEmail?: string;
  message: string;
}

// ==========================================
// CREDITS, CAMPAIGNS, AUTO CAMPAIGNS & WHATSAPP CHAT (SPRINT 4)
// ==========================================

export const CreditChannelSchema = z.enum([
  "SMS",
  "EMAIL",
  "WHATSAPP_UTILITY",
  "WHATSAPP_MARKETING",
]);
export type CreditChannelDto = z.infer<typeof CreditChannelSchema>;

export const RefillCreditsSchema = z.object({
  channel: CreditChannelSchema,
  amount: z.coerce.number().int().min(10, "Minimum refill is 10 credits").max(100000),
});
export type RefillCreditsInput = z.infer<typeof RefillCreditsSchema>;

export const AutoRefillSettingsSchema = z.object({
  channel: CreditChannelSchema,
  enabled: z.boolean(),
  minBalance: z.coerce.number().int().min(0).max(50000),
  refillAmount: z.coerce.number().int().min(50).max(100000),
});
export type AutoRefillSettingsInput = z.infer<typeof AutoRefillSettingsSchema>;

export interface CreditWalletDto {
  id: string;
  channel: CreditChannelDto;
  balance: number;
  autoRefillEnabled: boolean;
  autoRefillMin: number;
  autoRefillAmount: number;
  updatedAt: string;
}

export interface CreditTransactionItemDto {
  id: string;
  walletId: string;
  channel: CreditChannelDto;
  delta: number;
  reason: string;
  createdAt: string;
}

export interface CreditsSummaryDto {
  wallets: CreditWalletDto[];
  recentTransactions: CreditTransactionItemDto[];
}

export const CREDIT_UNIT_PRICE_PAISE: Record<CreditChannelDto, number> = {
  SMS: 25, // ₹0.25 per SMS credit
  EMAIL: 10, // ₹0.10 per Email credit
  WHATSAPP_UTILITY: 35, // ₹0.35 per WhatsApp Utility credit
  WHATSAPP_MARKETING: 85, // ₹0.85 per WhatsApp Marketing credit
};

export function calculateCreditPackPaise(
  channel: CreditChannelDto,
  amount: number
): number {
  return Math.max(100, Math.round(CREDIT_UNIT_PRICE_PAISE[channel] * amount));
}

export const CreateRazorpayCreditOrderSchema = RefillCreditsSchema;
export type CreateRazorpayCreditOrderInput = z.infer<
  typeof CreateRazorpayCreditOrderSchema
>;

export const VerifyRazorpayCreditPaymentSchema = z.object({
  razorpayOrderId: z.string().trim().min(1, "Razorpay order ID is required"),
  razorpayPaymentId: z
    .string()
    .trim()
    .min(1, "Razorpay payment ID is required"),
  razorpaySignature: z
    .string()
    .trim()
    .min(1, "Razorpay signature is required"),
});
export type VerifyRazorpayCreditPaymentInput = z.infer<
  typeof VerifyRazorpayCreditPaymentSchema
>;

export interface RazorpayCreditOrderDto {
  orderId: string;
  razorpayOrderId: string;
  keyId: string;
  amountPaise: number;
  currency: string;
  channel: CreditChannelDto;
  creditsAmount: number;
  merchantName: string;
  merchantEmail?: string | null;
}

export interface VerifyRazorpayCreditPaymentDto {
  wallet: CreditWalletDto;
  balance: number;
  paymentOrderId: string;
  alreadyProcessed: boolean;
}

export const CampaignSegmentFilterSchema = z.object({
  lifecycleStages: z.array(LifecycleStageSchema).optional(),
  tags: z.array(z.string().trim()).optional(),
  minVisits: z.coerce.number().int().nonnegative().optional(),
  minTotalSpent: z.coerce.number().nonnegative().optional(),
  hasValidPhone: z.boolean().optional(),
});
export type CampaignSegmentFilterInput = z.infer<typeof CampaignSegmentFilterSchema>;

export const CampaignButtonTypeSchema = z.enum([
  "QUICK_REPLY",
  "URL",
  "PHONE_NUMBER",
]);
export type CampaignButtonTypeDto = z.infer<typeof CampaignButtonTypeSchema>;

export const CampaignButtonSchema = z.object({
  type: CampaignButtonTypeSchema,
  text: z
    .string()
    .trim()
    .min(1, "Button label is required")
    .max(25, "Button label max 25 characters"),
  url: z.string().trim().max(500).optional().nullable(),
  phoneNumber: z.string().trim().max(25).optional().nullable(),
});
export type CampaignButtonInput = z.infer<typeof CampaignButtonSchema>;

export const CreateCampaignSchema = z.object({
  name: z.string().trim().min(2, "Campaign name is required").max(120),
  channel: CreditChannelSchema,
  segmentFilter: CampaignSegmentFilterSchema.default({}),
  templateBody: z.string().trim().min(3, "Message template is required").max(2000),
  headerText: z.string().trim().max(120).optional().nullable(),
  footerText: z.string().trim().max(120).optional().nullable(),
  metaTemplateName: z.string().trim().max(120).optional().nullable(),
  mediaUrl: z.string().trim().max(2_500_000).optional().nullable(),
  buttons: z.array(CampaignButtonSchema).max(3, "Maximum 3 buttons allowed").default([]),
  scheduledAt: z.string().datetime().optional().nullable(),
  sendNow: z.boolean().default(true),
});
export type CreateCampaignInput = z.infer<typeof CreateCampaignSchema>;

export type CampaignStatusDto =
  | "DRAFT"
  | "SCHEDULED"
  | "SENDING"
  | "COMPLETED"
  | "FAILED";

export interface CampaignDto {
  id: string;
  merchantId: string;
  name: string;
  channel: CreditChannelDto;
  segmentFilter: CampaignSegmentFilterInput;
  templateBody: string;
  headerText?: string | null;
  footerText?: string | null;
  metaTemplateName?: string | null;
  mediaUrl: string | null;
  buttons: CampaignButtonInput[] | null;
  status: CampaignStatusDto;
  scheduledAt: string | null;
  sentCount: number;
  visitedCount: number;
  approxRevenueGain: number;
  createdAt: string;
  updatedAt: string;
}

export interface AudiencePreviewDto {
  totalMatching: number;
  eligibleForChannel: number;
  sampleRecipients: Array<{
    id: string;
    name: string | null;
    phone: string;
    email: string | null;
    lifecycleStage: LifecycleStageDto;
  }>;
}

export const DeliveryStatusWebhookSchema = z.object({
  messageLogId: z.string().min(1).optional(),
  providerMsgId: z.string().min(1).optional(),
  status: z.enum(["QUEUED", "SENT", "DELIVERED", "READ", "FAILED"]),
  errorMessage: z.string().max(500).optional(),
});
export type DeliveryStatusWebhookInput = z.infer<typeof DeliveryStatusWebhookSchema>;

export const AutoCampaignTriggerSchema = z.enum([
  "WELCOME",
  "BIRTHDAY",
  "ANNIVERSARY",
  "WIN_BACK",
  "POST_VISIT",
  "CUSTOM",
]);
export type AutoCampaignTriggerDto = z.infer<typeof AutoCampaignTriggerSchema>;

export const CreateAutoCampaignSchema = z.object({
  name: z.string().trim().min(2, "Automation name is required").max(120),
  triggerRule: z.string().trim().max(120).optional().nullable(),
  channel: CreditChannelSchema.default("WHATSAPP_MARKETING"),
  isActive: z.boolean().default(true),
  delayHours: z.coerce.number().int().min(0).max(720).default(0),
  inactivityDays: z.coerce.number().int().min(7).max(365).optional().nullable(),
  templateBody: z.string().trim().min(3, "Template message is required").max(2000),
  headerText: z.string().trim().max(120).optional().nullable(),
  footerText: z.string().trim().max(120).optional().nullable(),
  metaTemplateName: z.string().trim().max(120).optional().nullable(),
  mediaUrl: z.string().trim().max(2_500_000).optional().nullable(),
  buttons: z.array(CampaignButtonSchema).max(3, "Maximum 3 buttons allowed").default([]),
});
export type CreateAutoCampaignInput = z.infer<typeof CreateAutoCampaignSchema>;

export const UpdateAutoCampaignSchema = z.object({
  id: z.string().min(1).optional(),
  trigger: AutoCampaignTriggerSchema,
  name: z.string().trim().max(120).optional().nullable(),
  triggerRule: z.string().trim().max(120).optional().nullable(),
  channel: CreditChannelSchema.default("WHATSAPP_MARKETING"),
  isActive: z.boolean(),
  delayHours: z.coerce.number().int().min(0).max(720).default(0),
  inactivityDays: z.coerce.number().int().min(7).max(365).optional().nullable(),
  templateBody: z.string().trim().min(3, "Template message is required").max(2000),
  headerText: z.string().trim().max(120).optional().nullable(),
  footerText: z.string().trim().max(120).optional().nullable(),
  metaTemplateName: z.string().trim().max(120).optional().nullable(),
  mediaUrl: z.string().trim().max(2_500_000).optional().nullable(),
  buttons: z.array(CampaignButtonSchema).max(3, "Maximum 3 buttons allowed").default([]),
});
export type UpdateAutoCampaignInput = z.infer<typeof UpdateAutoCampaignSchema>;

export interface AutoCampaignDto {
  id: string;
  merchantId: string;
  trigger: AutoCampaignTriggerDto;
  name?: string | null;
  triggerRule?: string | null;
  channel: CreditChannelDto;
  isActive: boolean;
  delayHours: number;
  inactivityDays: number | null;
  templateBody: string;
  headerText?: string | null;
  footerText?: string | null;
  metaTemplateName?: string | null;
  mediaUrl: string | null;
  buttons: CampaignButtonInput[] | null;
  visitedCount: number;
  approxRevenueGain: number;
  updatedAt: string;
}

export const SendWhatsappMessageSchema = z.object({
  body: z.string().trim().min(1, "Message cannot be empty").max(2000),
  mediaUrl: z.string().trim().max(2_500_000).optional().nullable(),
  channel: z
    .enum(["WHATSAPP_UTILITY", "WHATSAPP_MARKETING"])
    .default("WHATSAPP_UTILITY"),
});
export type SendWhatsappMessageInput = z.infer<typeof SendWhatsappMessageSchema>;

export interface WhatsappMessageDto {
  id: string;
  conversationId: string;
  direction: "INBOUND" | "OUTBOUND";
  body: string;
  headerText?: string | null;
  footerText?: string | null;
  mediaUrl?: string | null;
  buttons?: CampaignButtonInput[] | null;
  providerMsgId: string | null;
  createdAt: string;
}

export interface WhatsappConversationDto {
  id: string;
  merchantId: string;
  customerId: string;
  lastMessageAt: string;
  unreadCount: number;
  customer: {
    id: string;
    name: string | null;
    phone: string;
    lifecycleStage: LifecycleStageDto;
    pointsBalance: number;
    visitCount: number;
  };
  lastMessage?: WhatsappMessageDto | null;
}

// ==========================================
// FEEDBACK, REFERRALS, MEMBERSHIP & POS (SPRINT 5)
// ==========================================

export interface FeedbackItemDto {
  id: string;
  merchantId: string;
  customerId: string | null;
  customerName: string | null;
  customerPhone: string | null;
  rating: number;
  comment: string | null;
  routedTo: "GOOGLE_REVIEW" | "INTERNAL";
  isResolved: boolean;
  resolutionNote?: string | null;
  repliedAt?: string | null;
  createdAt: string;
}

export interface FeedbackSummaryDto {
  stats: {
    totalFeedbacks: number;
    averageRating: number;
    negativePercent: number;
    unresolvedCount: number;
  };
  items: FeedbackItemDto[];
}

export const ResolveFeedbackSchema = z.object({
  isResolved: z.boolean().default(true),
  resolutionNote: z.string().trim().max(1000).optional().nullable(),
});
export type ResolveFeedbackInput = z.infer<typeof ResolveFeedbackSchema>;

export const ReplyFeedbackSchema = z.object({
  message: z
    .string()
    .trim()
    .min(2, "Please write a message to send or log")
    .max(1000),
  markResolved: z.boolean().default(true),
  channel: z
    .enum(["WHATSAPP_UTILITY", "WHATSAPP_MARKETING"])
    .default("WHATSAPP_UTILITY"),
});
export type ReplyFeedbackInput = z.infer<typeof ReplyFeedbackSchema>;

export interface PublicFeedbackResponseDto {
  feedback: {
    id: string;
    rating: number;
    routedTo: "GOOGLE_REVIEW" | "INTERNAL";
  };
  googleReviewUrl: string | null;
  message: string;
}

export const UpdateReferralRulesSchema = z.object({
  isActive: z.boolean(),
  referrerPoints: z.coerce.number().int().min(0).max(50000),
  refereePoints: z.coerce.number().int().min(0).max(50000),
  minOrderAmount: z.coerce.number().nonnegative().optional(),
});
export type UpdateReferralRulesInput = z.infer<typeof UpdateReferralRulesSchema>;

export interface ReferralRulesDto extends UpdateReferralRulesInput {
  updatedAt: string;
}

export interface ReferralLeaderboardItemDto {
  customerId: string;
  name: string | null;
  phone: string;
  referralCode: string | null;
  completedCount: number;
  pointsEarned: number;
}

export interface ReferralActivityItemDto {
  id: string;
  code: string;
  status: "PENDING" | "COMPLETED";
  rewardPoints: number;
  referrerName: string | null;
  referrerPhone: string;
  refereeName: string | null;
  refereePhone: string | null;
  createdAt: string;
}

export interface ReferralSummaryDto {
  rules: ReferralRulesDto;
  stats: {
    totalReferrals: number;
    completedReferrals: number;
    pendingReferrals: number;
    totalPointsAwarded: number;
  };
  leaderboard: ReferralLeaderboardItemDto[];
  recentReferrals: ReferralActivityItemDto[];
}

export const ClaimReferralSchema = z.object({
  referralCode: z.string().trim().min(3, "Referral code is required").max(32),
  refereePhone: z.string().trim().min(8, "Enter a valid mobile number").max(20),
  refereeName: z.string().trim().max(120).optional(),
});
export type ClaimReferralInput = z.infer<typeof ClaimReferralSchema>;

export interface ClaimReferralResponseDto {
  referralCode: string;
  referrerName: string | null;
  referrerPointsAwarded: number;
  refereePointsAwarded: number;
  message: string;
}

export interface PublicReferralInfoDto {
  store: PublicStoreSummaryDto;
  rules: ReferralRulesDto;
  customer: {
    id: string;
    name: string | null;
    phone: string;
    referralCode: string;
  } | null;
}

export const CreateMembershipPlanSchema = z.object({
  name: z.string().trim().min(2, "Plan name is required").max(100),
  price: z.coerce.number().nonnegative("Price must be 0 or more"),
  durationDays: z.coerce.number().int().min(1).max(3650),
  perksSummary: z.string().trim().min(3, "Describe the perks").max(500),
  isActive: z.boolean().default(true),
});
export type CreateMembershipPlanInput = z.infer<typeof CreateMembershipPlanSchema>;

export const UpdateMembershipPlanSchema = CreateMembershipPlanSchema.partial().extend({
  id: z.string().min(1),
});
export type UpdateMembershipPlanInput = z.infer<typeof UpdateMembershipPlanSchema>;

export const EnrollMembershipSchema = z
  .object({
    planId: z.string().min(1, "Select a plan"),
    customerId: z.string().min(1).optional(),
    phone: z.string().trim().min(8).max(20).optional(),
    customerName: z.string().trim().max(120).optional(),
  })
  .refine((v) => Boolean(v.customerId || v.phone), {
    message: "Select a customer or enter a phone number",
  });
export type EnrollMembershipInput = z.infer<typeof EnrollMembershipSchema>;

export interface MembershipPlanDto {
  id: string;
  merchantId: string;
  name: string;
  price: number;
  durationDays: number;
  perksSummary: string;
  isActive: boolean;
  activeSubscribersCount?: number;
  createdAt: string;
}

export interface CustomerMembershipDto {
  id: string;
  planId: string;
  planName: string;
  planPrice: number;
  customerId: string;
  customerName: string | null;
  customerPhone: string;
  startsAt: string;
  expiresAt: string;
  status: "ACTIVE" | "EXPIRED" | "CANCELLED";
}

export interface MembershipOverviewDto {
  plans: MembershipPlanDto[];
  subscriptions: CustomerMembershipDto[];
}



