import Fastify from "fastify";
import cors from "@fastify/cors";
import { registerModuleRoutes } from "./modules/index.js";

const app = Fastify({ logger: true });

await app.register(cors, {
  origin: true,
  credentials: true,
});

app.get("/health", async () => ({
  status: "ok",
  service: "reelo-api",
  timestamp: new Date().toISOString(),
}));

await registerModuleRoutes(app);

const port = Number(process.env.API_PORT ?? 4000);
await app.listen({ port, host: "0.0.0.0" });
