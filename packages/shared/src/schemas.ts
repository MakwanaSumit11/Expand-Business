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
// LOYALTY, QR CODES & PUBLIC MICROSITE (SH-02)
// ==========================================

export const CashbackModeSchema = z.enum(["BASIC", "LIFETIME_SPENT"]);
export type CashbackModeDto = z.infer<typeof CashbackModeSchema>;

export const QrPurposeSchema = z.enum(["LOYALTY_CHECKIN", "FEEDBACK", "REFERRAL"]);
export type QrPurposeDto = z.infer<typeof QrPurposeSchema>;

export const RewardCatalogItemSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1).max(120),
  description: z.string().max(300).optional(),
  pointsCost: z.number().int().positive().optional(),
  cashbackCost: z.number().positive().optional(),
  rewardType: z
    .enum(["FREE_ITEM", "PERCENT_DISCOUNT", "FLAT_DISCOUNT"])
    .default("FLAT_DISCOUNT"),
  value: z.number().nonnegative().optional(),
  minOrderAmount: z.number().nonnegative().optional(),
  isActive: z.boolean().default(true),
});
export type RewardCatalogItemDto = z.infer<typeof RewardCatalogItemSchema>;

export const CashbackTierSchema = z.object({
  minLifetimeSpent: z.number().nonnegative(),
  percent: z.number().min(0.1).max(100),
});

export const CashbackRulesSchema = z.object({
  percent: z.number().min(0.1).max(100).optional(),
  tiers: z.array(CashbackTierSchema).min(1).optional(),
  minOrderAmount: z.number().nonnegative().default(0).optional(),
});

export const AmountSpentRulesSchema = z.object({
  spendUnit: z.number().positive(),
  pointsPerUnit: z.number().int().positive(),
  minOrderAmount: z.number().nonnegative().default(0).optional(),
});

export const VisitMadeRulesSchema = z.object({
  pointsPerVisit: z.number().int().positive(),
  minOrderAmount: z.number().nonnegative().default(0).optional(),
});

export const UpsertLoyaltyProgramSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("CASHBACK"),
    cashbackMode: CashbackModeSchema.default("BASIC"),
    isActive: z.boolean().default(true),
    rulesConfig: CashbackRulesSchema,
    rewardsCatalog: z.array(RewardCatalogItemSchema).default([]),
  }),
  z.object({
    type: z.literal("AMOUNT_SPENT"),
    cashbackMode: CashbackModeSchema.nullable().optional(),
    isActive: z.boolean().default(true),
    rulesConfig: AmountSpentRulesSchema,
    rewardsCatalog: z.array(RewardCatalogItemSchema).default([]),
  }),
  z.object({
    type: z.literal("VISIT_MADE"),
    cashbackMode: CashbackModeSchema.nullable().optional(),
    isActive: z.boolean().default(true),
    rulesConfig: VisitMadeRulesSchema,
    rewardsCatalog: z.array(RewardCatalogItemSchema).default([]),
  }),
]);
export type UpsertLoyaltyProgramDto = z.infer<typeof UpsertLoyaltyProgramSchema>;

export const RedeemLoyaltySchema = z.object({
  customerId: z.string().min(1).optional(),
  phone: z.string().min(8).max(20).optional(),
  rewardId: z.string().optional(),
  pointsToRedeem: z.number().int().positive().optional(),
  cashbackToRedeem: z.number().positive().optional(),
  orderAmount: z.number().nonnegative().optional(),
  note: z.string().max(300).optional(),
});
export type RedeemLoyaltyDto = z.infer<typeof RedeemLoyaltySchema>;

export const CreateQrCodeSchema = z.object({
  label: z.string().min(1).max(120),
  purpose: QrPurposeSchema.default("LOYALTY_CHECKIN"),
});
export type CreateQrCodeDto = z.infer<typeof CreateQrCodeSchema>;

export const PublicCheckinSchema = z.object({
  phone: z.string().min(8).max(20),
  name: z.string().min(1).max(120).optional(),
  email: z.string().email().optional(),
  qrShortCode: z.string().optional(),
});
export type PublicCheckinDto = z.infer<typeof PublicCheckinSchema>;

export const PublicRedeemSchema = z.object({
  phone: z.string().min(8).max(20),
  rewardId: z.string().min(1).optional(),
  pointsToRedeem: z.number().int().positive().optional(),
  cashbackToRedeem: z.number().positive().optional(),
  note: z.string().max(300).optional(),
});
export type PublicRedeemDto = z.infer<typeof PublicRedeemSchema>;

export interface LoyaltyProgramDto {
  id: string;
  merchantId: string;
  type: "CASHBACK" | "AMOUNT_SPENT" | "VISIT_MADE";
  cashbackMode: CashbackModeDto | null;
  isActive: boolean;
  rulesConfig: Record<string, unknown>;
  rewardsCatalog: RewardCatalogItemDto[];
  createdAt: string;
  updatedAt: string;
}

export interface QrCodeDto {
  id: string;
  merchantId: string;
  label: string;
  purpose: QrPurposeDto;
  shortCode: string;
  scanCount: number;
  shortUrl: string;
  targetUrl: string;
  createdAt: string;
}

export interface PublicMerchantDto {
  id: string;
  name: string;
  slug: string;
  logoUrl: string | null;
  bannerUrl: string | null;
  primaryColor: string;
  currency: string;
  googleReviewUrl: string | null;
  loyaltyProgram: LoyaltyProgramDto | null;
}

export interface PublicWalletDto {
  customer: CustomerSummaryDto & {
    referralCode: string | null;
    loyaltyTransactions: LoyaltyTransactionDto[];
  };
  merchant: PublicMerchantDto;
}
