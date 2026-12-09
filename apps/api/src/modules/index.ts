import { SIDEBAR_MODULES } from "@business-expand/shared";
import type { FastifyInstance } from "fastify";
import { registerAnalyticsRoutes } from "./analytics.js";
import { registerAuthRoutes } from "./auth.js";
import { registerAutoCampaignRoutes } from "./auto-campaigns.js";
import { registerCampaignRoutes } from "./campaigns.js";
import { registerCreditRoutes } from "./credits.js";
import { registerCustomerRoutes } from "./customers.js";
import { registerLoyaltyRoutes } from "./loyalty.js";
import { registerMerchantRoutes } from "./merchants.js";
import { registerOrderRoutes } from "./orders.js";
import { registerPublicRoutes } from "./public.js";
import { registerQrCodeRoutes } from "./qr-code.js";
import { registerSmartInsightsRoutes } from "./smart-insights.js";
import { registerWhatsappChatRoutes } from "./whatsapp-chat.js";

const IMPLEMENTED_SIDEBAR_KEYS = new Set([
  "dashboard",
  "smart-insights",
  "campaigns",
  "customer-insights",
  "loyalty",
  "auto-campaigns",
  "qr-code",
  "whatsapp-chat",
  "add-customers",
]);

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

  // Stub status endpoints for Sprint 5 modules
  for (const mod of SIDEBAR_MODULES) {
    if (IMPLEMENTED_SIDEBAR_KEYS.has(mod.key)) continue;
    app.get(`/api/v1/${mod.key}/status`, async () => ({
      module: mod.key,
      label: mod.label,
      implemented: false,
    }));
  }
}
