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
  tags: z.array(z.string()).optional(),
});
export type CreateCustomerInput = z.infer<typeof CreateCustomerSchema>;

export const RecordOrderSchema = z.object({
  phone: z.string().min(8).max(20),
  customerName: z.string().optional(),
  amount: z.number().nonnegative(),
  externalPosId: z.string().optional(),
  source: z.enum(["MANUAL", "CSV", "POS_WEBHOOK", "QR"]).default("MANUAL"),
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
