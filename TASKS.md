# Business Expand — Master Work List (Horizontal Split)

This checklist breaks down all **12 Business Expand sidebar modules**, **Settings & Credits**, and the **Customer QR Microsite** into concrete tasks so both partners can pick items directly and avoid merge conflicts.

- **Partner 1 (Frontend Lead)** works inside `apps/web-merchant` and `apps/web-customer`.
- **Partner 2 (Backend & Data Lead)** works inside `packages/db`, `apps/api`, and `apps/worker`.
- **Shared Contract (`packages/shared`)** is updated together whenever an API payload changes.

---

## Sprint 1: Foundation, Auth, Business Setup & Customer Capture

### Shared (`packages/shared`)
- [x] **SH-01**: Add Zod schemas & response types for Auth (`login`, `register`), Merchant (`BusinessHours`), Customer (`filter`, `CSV row`), and Order (`create`).

### Partner 2 — Backend (`packages/db`, `apps/api`)
- [x] **BE-01 (`auth`)**: Implement `/api/v1/auth/register`, `/login`, `/me`, and `/resend-verification` (JWT + bcrypt + auto-create `Merchant` + 4 `CreditWallet` rows with 100 trial credits each).
- [x] **BE-02 (`merchants`)**: Implement `GET/PUT /api/v1/merchants/me` (name, logo, banner, `googleReviewUrl`, timezone) and `PUT /api/v1/merchants/business-hours` (7-day open/close times).
- [x] **BE-03 (`add-customers`)**: Implement `POST /api/v1/customers` (single add + phone validation/normalization), `POST /api/v1/orders` (manual bill entry updating `visitCount`, `totalSpent`, `lastVisitAt`), and `POST /api/v1/customers/import-csv`.
- [x] **BE-04 (`customer-insights`)**: Implement `GET /api/v1/customers` (search, lifecycle filter, pagination) and `GET /api/v1/customers/:id` (profile + order & loyalty history).

### Partner 1 — Frontend (`apps/web-merchant`)
- [x] **FE-01 (`auth`)**: Build `/login`, `/register`, auth guard middleware, and wire the top amber "Verify your email address... Resend" banner.
- [x] **FE-02 (`settings`)**: Build **Settings** page — store branding (logo, banner color/image, Google Review URL) and **Business Hours** 7-day editor (linked from Dashboard alert banner).
- [x] **FE-03 (`add-customers`)**: Build **Add customers** page — quick customer + bill entry form, CSV upload previewer, and POS webhook key copy box.
- [x] **FE-04 (`customer-insights`)**: Build **Customer insights** page — customer table, lifecycle stage pills (`New`, `Active`, `At Risk`, `Lapsed`), and slide-over customer profile drawer.

---

## Sprint 2: Loyalty Engine, QR Codes & Public Customer Microsite

### Shared (`packages/shared`)
- [x] **SH-02**: Add Zod schemas for all 3 Loyalty types (`CASHBACK`, `AMOUNT_SPENT`, `VISIT_MADE`), reward redemption, and public QR microsite payloads.

### Partner 2 — Backend (`apps/api`)
- [x] **BE-05 (`loyalty`)**: Implement `GET/POST/PUT /api/v1/loyalty` to configure Cashback (`Basic` / `Lifetime Spent`), `Amount Spent` (`₹X = Y pts` + reward tiers), or `Visit Made` (`1 visit = X pts`).
- [x] **BE-06 (`loyalty-ledger`)**: Auto-calculate & credit points/cashback inside `POST /api/v1/orders`, plus `POST /api/v1/loyalty/redeem` writing immutable `LoyaltyTransaction` rows.
- [x] **BE-07 (`qr-code`)**: Implement `GET/POST/DELETE /api/v1/qr-codes` and `GET /q/:shortCode` scan counter + redirect to `web-customer`.
- [x] **BE-08 (`public`)**: Implement unauthenticated endpoints `/api/v1/public/:storeSlug/checkin`, `/wallet?phone=...`, and `/redeem` for the mobile QR microsite.

### Partner 1 — Frontend (`apps/web-merchant` & `apps/web-customer`)
- [x] **FE-05 (`loyalty`)**: Build **Activate Loyalty** 3-column selector (`Cashback` with `Basic`/`Lifetime Spent` toggle, `Amount Spent`, `Visit Made`) + real-time branded mobile card preview.
- [x] **FE-06 (`loyalty-redeem`)**: Add quick "Redeem Reward" modal/flow for cashiers inside Customer profile or Add Customers.
- [x] **FE-07 (`qr-code`)**: Build **QR Code** page — create custom QR (Loyalty Check-in / Feedback / Referral), live QR SVG/PNG download, and scan count table.
- [x] **FE-08 (`web-customer`)**: Build mobile pages in `apps/web-customer`: `/[storeSlug]` (phone check-in), `/[storeSlug]/wallet` (live branded loyalty card + reward list).

---

## Sprint 3: Dashboard Analytics & Smart Insights

### Partner 2 — Backend (`apps/api`, `apps/worker`)
- [x] **BE-09 (`analytics-kpis`)**: Implement `GET /api/v1/analytics/highlights?day=YESTERDAY|TODAY` using `getBusinessDayWindow` (`Sales`, `Orders`, `Customers`, `Rewards Redeemed`) and `GET /api/v1/analytics/trends?weeks=12`.
- [x] **BE-10 (`analytics-benchmarks`)**: Implement `GET /api/v1/analytics/benchmarks` returning 30d valid mobile capture %, 6-month 1st-to-5th visit funnel, 12-month AOV series, and the 6 program summary cards (`Loyalty`, `Campaign`, `Feedback`, `Auto-campaign`, `QR Codes`, `Referral`).
- [x] **BE-11 (`smart-insights`)**: Implement `GET /api/v1/smart-insights`, `POST /api/v1/smart-insights/:id/dismiss`, and a worker rule scanner generating capture-rate and lapsed-VIP insights.
- [x] **BE-12 (`email-reports`)**: Implement `POST /api/v1/analytics/email-report` dispatching a summary email via BullMQ.

### Partner 1 — Frontend (`apps/web-merchant`)
- [x] **FE-09 (`dashboard-top`)**: Wire **Dashboard** greeting, `Get email report` button, `Yesterday | Today` toggle, 4 KPI cards, Business Hours alert strip, and 12-week `Business Highlights` 4-tab chart.
- [x] **FE-10 (`dashboard-lower`)**: Build the 3 benchmark cards (30d capture % with "Industry average is over 80%" badge, 5-visit funnel chart, 12m AOV chart) and the 6-card `See how your programs are performing` grid.
- [x] **FE-11 (`smart-insights`)**: Build **Smart Insights** page — categorized insight cards, dismiss action, and direct CTA links to Campaigns/Loyalty.

---

## Sprint 4: Credits Wallet, Campaigns, Auto Campaigns & WhatsApp Chat

### Partner 2 — Backend (`apps/api`, `apps/worker`)
- [x] **BE-13 (`credits`)**: Implement `GET /api/v1/credits`, `POST /api/v1/credits/refill`, `PUT /api/v1/credits/auto-refill`, and atomic credit deduction/refund helper for all 4 buckets (`SMS`, `Email`, `Whatsapp Utility`, `Whatsapp Marketing`).
- [x] **BE-14 (`worker-providers`)**: Build provider adapters in `apps/worker/src/providers/` (Meta WhatsApp Cloud API, SMS, Email) + mock/sandbox mode for local dev.
- [x] **BE-15 (`campaigns`)**: Implement `GET/POST /api/v1/campaigns`, segment audience resolver, BullMQ batch dispatch job, delivery status webhook, and 7-day visit/revenue attribution.
- [x] **BE-16 (`auto-campaigns`)**: Implement `GET/PUT /api/v1/auto-campaigns` for the 5 lifecycle triggers (`WELCOME`, `BIRTHDAY`, `ANNIVERSARY`, `WIN_BACK`, `POST_VISIT`) + event hooks & daily cron job.
- [x] **BE-17 (`whatsapp-chat`)**: Implement `GET /api/v1/whatsapp-chat/conversations`, `GET .../messages`, `POST .../send`, and Meta inbound webhook handler (`POST /api/v1/webhooks/whatsapp`).

### Partner 1 — Frontend (`apps/web-merchant`)
- [x] **FE-12 (`credits-ui`)**: Wire the Dashboard **Your Credits Balance** 4-card widget + **Refill Credits** and **Auto Refill Credits** modals.
- [x] **FE-13 (`campaigns`)**: Build **Campaigns** page — campaign performance list, multi-step creator (channel -> audience segment -> message template with live phone preview -> schedule/send).
- [x] **FE-14 (`auto-campaigns`)**: Build **Auto Campaigns** page — 5 lifecycle cards with active count (`X / 5 Currently Active`), toggle switch, delay/inactivity settings, and template editor.
- [x] **FE-15 (`whatsapp-chat`)**: Build **Whatsapp Chat** page — two-column inbox (conversation list + live chat thread + template quick-reply picker).

---

## Sprint 5: Feedback, Referrals, Membership & POS Webhooks

### Partner 2 — Backend (`apps/api`)
- [x] **BE-18 (`feedback`)**: Implement `POST /api/v1/public/:storeSlug/feedback` (smart routing decision: `>=4` -> return `googleReviewUrl`, `<=3` -> save internal alert), `GET /api/v1/feedback`, and `PATCH /api/v1/feedback/:id/resolve`.
- [x] **BE-19 (`referrals`)**: Implement `GET/PUT /api/v1/referrals` (reward rules + stats) and `POST /api/v1/public/:storeSlug/refer/claim` awarding points to both referrer and referee.
- [x] **BE-20 (`membership`)**: Implement `GET/POST/PUT /api/v1/membership/plans` and `POST /api/v1/membership/enroll` for paid VIP passes.
- [x] **BE-21 (`pos-webhooks`)**: Implement `POST /api/v1/webhooks/pos` authenticated by `Merchant.posApiKey` to ingest live POS bills automatically.

### Partner 1 — Frontend (`apps/web-merchant` & `apps/web-customer`)
- [x] **FE-16 (`feedback`)**: Build **Feedback** dashboard (total, avg rating, negative %, resolve ticket toggle) + `apps/web-customer` `/[storeSlug]/feedback` star-rating flow.
- [x] **FE-17 (`referrals`)**: Build **Referrals** merchant config/leaderboard + `apps/web-customer` `/[storeSlug]/refer` WhatsApp share page.
- [x] **FE-18 (`membership`)**: Build **Membership** merchant page — create VIP tiers, view active subscribers, and manage renewals.
