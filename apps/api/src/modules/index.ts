import type { FastifyInstance } from "fastify";
import { SIDEBAR_MODULES } from "@reelo/shared";

const EXTRA_ROUTES = ["auth", "merchants", "credits", "webhooks", "public"] as const;

export async function registerModuleRoutes(app: FastifyInstance) {
  // Register stub endpoints for all 12 Reelo sidebar modules + core platform routes.
  // Partner 2 replaces each stub with a dedicated module plugin file under src/modules/.
  for (const mod of SIDEBAR_MODULES) {
    app.get(`/api/v1/${mod.key}/status`, async () => ({
      module: mod.key,
      label: mod.label,
      implemented: false,
    }));
  }

  for (const route of EXTRA_ROUTES) {
    app.get(`/api/v1/${route}/status`, async () => ({
      module: route,
      implemented: false,
    }));
  }
}
