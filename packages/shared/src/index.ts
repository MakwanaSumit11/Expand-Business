import { z } from "zod";

export * from "./schemas";

export const SIDEBAR_MODULES = [
  { key: "dashboard", label: "Dashboard", href: "/dashboard" },
  { key: "smart-insights", label: "Smart Insights", href: "/smart-insights" },
  { key: "campaigns", label: "Campaigns", href: "/campaigns" },
  { key: "customer-insights", label: "Customer insights", href: "/customer-insights" },
  { key: "loyalty", label: "Loyalty", href: "/loyalty" },
  { key: "auto-campaigns", label: "Auto Campaigns", href: "/auto-campaigns" },
  { key: "feedback", label: "Feedback", href: "/feedback" },
  { key: "qr-code", label: "QR Code", href: "/qr-code" },
  { key: "referrals", label: "Referrals", href: "/referrals" },
  { key: "membership", label: "Membership", href: "/membership" },
  { key: "whatsapp-chat", label: "Whatsapp Chat", href: "/whatsapp-chat" },
  { key: "add-customers", label: "Add customers", href: "/add-customers" },
] as const;

export const LoyaltyTypeSchema = z.enum(["CASHBACK", "AMOUNT_SPENT", "VISIT_MADE"]);
export type LoyaltyTypeDto = z.infer<typeof LoyaltyTypeSchema>;

export const MessageChannelSchema = z.enum([
  "SMS",
  "EMAIL",
  "WHATSAPP_UTILITY",
  "WHATSAPP_MARKETING",
]);
export type MessageChannelDto = z.infer<typeof MessageChannelSchema>;

export const CreateCustomerSchema = z.object({
  phone: z.string().min(8).max(20),
  name: z.string().min(1).max(120).optional(),
  email: z.string().email().optional(),
  birthday: z.string().datetime().optional(),
  anniversary: z.string().datetime().optional(),
  tags: z.array(z.string()).optional(),
});
export type CreateCustomerInput = z.infer<typeof CreateCustomerSchema>;

export const RecordOrderSchema = z.object({
  phone: z.string().min(8).max(20),
  customerName: z.string().optional(),
  amount: z.number().nonnegative(),
  externalPosId: z.string().optional(),
  source: z.enum(["MANUAL", "CSV", "POS_WEBHOOK", "QR"]).default("MANUAL"),
  orderedAt: z.string().datetime().optional(),
  qrCodeId: z.string().optional(),
});
export type RecordOrderInput = z.infer<typeof RecordOrderSchema>;

export const SubmitFeedbackSchema = z.object({
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(1000).optional(),
  phone: z.string().optional(),
});
export type SubmitFeedbackInput = z.infer<typeof SubmitFeedbackSchema>;

/**
 * Computes start/end timestamps for "Today" or "Yesterday" using a merchant's
 * business-day cutoff hour (default 00:00 if no late-night shift is configured).
 */
export function getBusinessDayWindow(
  day: "TODAY" | "YESTERDAY",
  cutoffHour = 0,
  now = new Date()
): { start: Date; end: Date } {
  const start = new Date(now);
  start.setHours(cutoffHour, 0, 0, 0);
  if (now < start) {
    start.setDate(start.getDate() - 1);
  }
  if (day === "YESTERDAY") {
    start.setDate(start.getDate() - 1);
  }
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return { start, end };
}

/**
 * Normalizes a phone string into E.164-like format (defaults 10-digit numbers to +91)
 * and reports whether the resulting phone number is valid.
 */
export function normalizePhone(rawPhone: string): {
  phone: string;
  isValid: boolean;
} {
  const trimmed = rawPhone.trim();
  const hasLeadingPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");

  if (!digits) {
    return { phone: trimmed, isValid: false };
  }

  let normalizedDigits = digits;
  if (!hasLeadingPlus && normalizedDigits.length === 11 && normalizedDigits.startsWith("0")) {
    normalizedDigits = normalizedDigits.slice(1);
  }

  if (!hasLeadingPlus && normalizedDigits.length === 10) {
    const isIndianMobile = /^[6-9]\d{9}$/.test(normalizedDigits);
    return {
      phone: `+91${normalizedDigits}`,
      isValid: isIndianMobile,
    };
  }

  if (normalizedDigits.length >= 10 && normalizedDigits.length <= 15) {
    return {
      phone: `+${normalizedDigits}`,
      isValid: true,
    };
  }

  return {
    phone: hasLeadingPlus ? `+${normalizedDigits}` : normalizedDigits,
    isValid: false,
  };
}

export function slugify(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "store";
}

export interface TemplateVariableDef {
  token: string;
  label: string;
  sample: string;
}

export const CAMPAIGN_TEMPLATE_VARIABLES: TemplateVariableDef[] = [
  { token: "{{name}}", label: "Customer Name", sample: "Priya" },
  { token: "{{store}}", label: "Store Name", sample: "Your Store" },
  { token: "{{points}}", label: "Loyalty Points", sample: "420" },
  { token: "{{cashback}}", label: "Cashback Balance", sample: "₹120" },
  { token: "{{visits}}", label: "Visit Count", sample: "6" },
  { token: "{{total_spent}}", label: "Total Spent", sample: "₹4,850" },
  { token: "{{stage}}", label: "Customer Tier", sample: "Active" },
  { token: "{{last_visit}}", label: "Last Visit", sample: "12 days ago" },
  { token: "{{referral_code}}", label: "Referral Code", sample: "PRIYA10" },
  { token: "{{reward_link}}", label: "Rewards Link", sample: "rewards.store/c/demo" },
];

export interface TemplateRenderVars {
  customerName?: string | null;
  storeName?: string | null;
  pointsBalance?: number | null;
  cashbackBalance?: number | null;
  visitCount?: number | null;
  totalSpent?: number | null;
  lifecycleStage?: string | null;
  lastVisitAt?: Date | string | null;
  referralCode?: string | null;
  rewardLink?: string | null;
  currency?: string | null;
}

function formatStageLabel(stage?: string | null): string {
  if (!stage) return "Guest";
  const map: Record<string, string> = {
    NEW: "New Guest",
    ACTIVE: "Regular",
    AT_RISK: "Valued Guest",
    LAPSED: "Returning Guest",
  };
  return map[stage] ?? stage;
}

function formatLastVisitLabel(lastVisitAt?: Date | string | null): string {
  if (!lastVisitAt) return "your last visit";
  const d = typeof lastVisitAt === "string" ? new Date(lastVisitAt) : lastVisitAt;
  if (Number.isNaN(d.getTime())) return "your last visit";
  const diffDays = Math.max(
    0,
    Math.floor((Date.now() - d.getTime()) / (1000 * 60 * 60 * 24))
  );
  if (diffDays === 0) return "today";
  if (diffDays === 1) return "yesterday";
  return `${diffDays} days ago`;
}

function formatMoneySimple(amount: number, currency?: string | null): string {
  const cur = currency || "INR";
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: cur,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${cur} ${Math.round(amount)}`;
  }
}

export function renderCampaignTemplate(
  template: string,
  vars: TemplateRenderVars
): string {
  const name = vars.customerName?.trim() || "there";
  const store = vars.storeName?.trim() || "our store";
  const points = String(vars.pointsBalance ?? 0);
  const cashback = formatMoneySimple(vars.cashbackBalance ?? 0, vars.currency);
  const visits = String(vars.visitCount ?? 1);
  const totalSpent = formatMoneySimple(vars.totalSpent ?? 0, vars.currency);
  const stage = formatStageLabel(vars.lifecycleStage);
  const lastVisit = formatLastVisitLabel(vars.lastVisitAt);
  const referralCode = vars.referralCode?.trim() || "WELCOME10";
  const rewardLink = vars.rewardLink?.trim() || "our rewards page";

  return template
    .replace(/\{\{\s*name\s*\}\}/gi, name)
    .replace(/\{\{\s*store\s*\}\}/gi, store)
    .replace(/\{\{\s*points\s*\}\}/gi, points)
    .replace(/\{\{\s*cashback\s*\}\}/gi, cashback)
    .replace(/\{\{\s*visits\s*\}\}/gi, visits)
    .replace(/\{\{\s*total_spent\s*\}\}/gi, totalSpent)
    .replace(/\{\{\s*(?:stage|tier)\s*\}\}/gi, stage)
    .replace(/\{\{\s*last_visit\s*\}\}/gi, lastVisit)
    .replace(/\{\{\s*referral_code\s*\}\}/gi, referralCode)
    .replace(/\{\{\s*reward_link\s*\}\}/gi, rewardLink);
}
