import type { FastifyInstance } from "fastify";
import { registerAnalyticsRoutes } from "./analytics.js";
import { registerAuthRoutes } from "./auth.js";
import { registerAutoCampaignRoutes } from "./auto-campaigns.js";
import { registerCampaignRoutes } from "./campaigns.js";
import { registerCreditRoutes } from "./credits.js";
import { registerCustomerRoutes } from "./customers.js";
import { registerFeedbackRoutes } from "./feedback.js";
import { registerLoyaltyRoutes } from "./loyalty.js";
import { registerMembershipRoutes } from "./membership.js";
import { registerMerchantRoutes } from "./merchants.js";
import { registerOrderRoutes } from "./orders.js";
import { registerPosWebhookRoutes } from "./pos-webhooks.js";
import { registerPublicRoutes } from "./public.js";
import { registerQrCodeRoutes } from "./qr-code.js";
import { registerReferralRoutes } from "./referrals.js";
import { registerSmartInsightsRoutes } from "./smart-insights.js";
import { registerWhatsappChatRoutes } from "./whatsapp-chat.js";

export async function registerModuleRoutes(app: FastifyInstance) {
  // Sprint 1 modules (BE-01 to BE-04)
  await registerAuthRoutes(app);
  await registerMerchantRoutes(app);
  await registerCustomerRoutes(app);
  await registerOrderRoutes(app);

  // Sprint 2 modules (BE-05 to BE-08)
  await registerLoyaltyRoutes(app);
  await registerQrCodeRoutes(app);
  await registerPublicRoutes(app);

  // Sprint 3 modules (BE-09 to BE-12)
  await registerAnalyticsRoutes(app);
  await registerSmartInsightsRoutes(app);

  // Sprint 4 modules (BE-13, BE-15, BE-16, BE-17)
  await registerCreditRoutes(app);
  await registerCampaignRoutes(app);
  await registerAutoCampaignRoutes(app);
  await registerWhatsappChatRoutes(app);

  // Sprint 5 modules (BE-18 to BE-21)
  await registerFeedbackRoutes(app);
  await registerReferralRoutes(app);
  await registerMembershipRoutes(app);
  await registerPosWebhookRoutes(app);
}
