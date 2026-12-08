import cors from "@fastify/cors";
import multipart from "@fastify/multipart";
import Fastify from "fastify";
import { loadMonorepoEnv } from "./lib/env.js";
import { apiErrorHandler } from "./lib/errors.js";
import { registerModuleRoutes } from "./modules/index.js";

loadMonorepoEnv();

export async function buildApp(opts?: { logger?: boolean }) {
  const app = Fastify({ logger: opts?.logger ?? true });

  await app.register(cors, {
    origin: true,
    credentials: true,
  });

  await app.register(multipart, {
    limits: {
      fileSize: 5 * 1024 * 1024, // 5 MB CSV upload limit
    },
  });

  app.setErrorHandler(apiErrorHandler);

  app.get("/health", async () => ({
    status: "ok",
    service: "business-expand-api",
    timestamp: new Date().toISOString(),
  }));

  await registerModuleRoutes(app);

  return app;
}

const isMain =
  process.argv[1] &&
  (process.argv[1].endsWith("server.ts") || process.argv[1].endsWith("server.js"));

if (isMain) {
  const app = await buildApp({ logger: true });
  const port = Number(process.env.API_PORT ?? 4000);
  await app.listen({ port, host: "0.0.0.0" });
}
