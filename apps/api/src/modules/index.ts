import { SIDEBAR_MODULES } from "@reelo/shared";
import type { FastifyInstance } from "fastify";
import { registerAuthRoutes } from "./auth.js";
import { registerCustomerRoutes } from "./customers.js";
import { registerMerchantRoutes } from "./merchants.js";
import { registerOrderRoutes } from "./orders.js";

const SPRINT1_SIDEBAR_KEYS = new Set(["customer-insights", "add-customers"]);
const EXTRA_STUB_ROUTES = ["credits", "webhooks", "public"] as const;

export async function registerModuleRoutes(app: FastifyInstance) {
  // Sprint 1 implemented modules (BE-01 to BE-04)
  await registerAuthRoutes(app);
  await registerMerchantRoutes(app);
  await registerCustomerRoutes(app);
  await registerOrderRoutes(app);

  // Stub status endpoints for Sprint 2-5 modules
  for (const mod of SIDEBAR_MODULES) {
    if (SPRINT1_SIDEBAR_KEYS.has(mod.key)) continue;
    app.get(`/api/v1/${mod.key}/status`, async () => ({
      module: mod.key,
      label: mod.label,
      implemented: false,
    }));
  }

  for (const route of EXTRA_STUB_ROUTES) {
    app.get(`/api/v1/${route}/status`, async () => ({
      module: route,
      implemented: false,
    }));
  }
}
