# Business Expand — Loyalty, CRM & Marketing Automation Platform

Monorepo built with **Next.js (App Router)**, **Fastify**, **PostgreSQL (Prisma)**, and **Redis (BullMQ)** using `npm` workspaces.

## Horizontal Team Split

| Partner | Ownership | Workspaces |
| :--- | :--- | :--- |
| **Partner 1 (Frontend Lead)** | Merchant Dashboard (all 12 Business Expand sidebar modules + Settings) & Mobile Customer QR Microsite | `apps/web-merchant`, `apps/web-customer` |
| **Partner 2 (Backend & Data Lead)** | PostgreSQL schema, Fastify REST API, BullMQ Workers, WhatsApp/POS Webhooks | `packages/db`, `apps/api`, `apps/worker` |
| **Shared Contract** | Zod schemas, API DTOs, Enums, Business-Day Helpers | `packages/shared` |

## Local Setup

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Start PostgreSQL & Redis:
   ```bash
   docker compose up -d
   ```
3. Install dependencies & push database schema:
   ```bash
   npm install
   npm run db:generate
   npm run db:push
   ```
4. Run services in separate terminals:
   ```bash
   npm run dev:api       # http://localhost:4000
   npm run dev:worker    # BullMQ background workers
   npm run dev:merchant  # http://localhost:3000
   npm run dev:customer  # http://localhost:3001
   ```
