import type {
  AuthResponseDto,
  AuthUserDto,
  BusinessHoursItemDto,
  CreateCustomerInput,
  CreateQrCodeInput,
  CsvImportResultDto,
  CustomerDetailDto,
  CustomerFilterInput,
  ImportCustomersCsvInput,
  LoginInput,
  LoyaltyProgramDto,
  LoyaltyTransactionDto,
  MerchantDto,
  OrderDto,
  PaginatedCustomersDto,
  QrCodeDto,
  RecordOrderInput,
  RedeemLoyaltyInput,
  RedeemLoyaltyResultDto,
  RegisterInput,
  UpdateBusinessHoursInput,
  UpdateMerchantInput,
  UpdateProfileInput,
  UpsertLoyaltyProgramInput,
} from "@business-expand/shared";

const STORAGE_KEY = "eb_demo_state_v1";

interface DemoState {
  user: AuthUserDto;
  merchant: MerchantDto;
  customers: CustomerDetailDto[];
  loyaltyProgram: LoyaltyProgramDto;
  qrCodes: QrCodeDto[];
}

function defaultBusinessHours(): BusinessHoursItemDto[] {
  return [
    { dayOfWeek: 0, openTime: "11:00", closeTime: "23:00", isClosed: false },
    { dayOfWeek: 1, openTime: "10:00", closeTime: "22:30", isClosed: false },
    { dayOfWeek: 2, openTime: "10:00", closeTime: "22:30", isClosed: false },
    { dayOfWeek: 3, openTime: "10:00", closeTime: "22:30", isClosed: false },
    { dayOfWeek: 4, openTime: "10:00", closeTime: "23:00", isClosed: false },
    { dayOfWeek: 5, openTime: "10:00", closeTime: "23:30", isClosed: false },
    { dayOfWeek: 6, openTime: "10:00", closeTime: "23:30", isClosed: false },
  ];
}

function defaultLoyaltyProgram(merchantId: string): LoyaltyProgramDto {
  return {
    id: "loy_demo_01",
    merchantId,
    type: "AMOUNT_SPENT",
    cashbackMode: null,
    isActive: true,
    rulesConfig: {
      spendUnit: 100,
      pointsPerUnit: 10,
      percent: 10,
      pointsPerVisit: 25,
      tiers: [
        { minLifetimeSpend: 0, percent: 5 },
        { minLifetimeSpend: 5000, percent: 8 },
        { minLifetimeSpend: 15000, percent: 12 },
      ],
    },
    rewardsCatalog: [
      {
        id: "rew_1",
        title: "Free Espresso or Iced Tea",
        pointsCost: 150,
        description: "Redeemable on any beverage up to ₹220",
      },
      {
        id: "rew_2",
        title: "₹250 Off Total Bill",
        pointsCost: 300,
        description: "Minimum order value ₹700",
      },
      {
        id: "rew_3",
        title: "Signature Pastry Combo",
        pointsCost: 500,
        description: "Two artisan pastries + 2 coffees",
      },
    ],
    updatedAt: new Date().toISOString(),
  };
}

function defaultQrCodes(): QrCodeDto[] {
  return [
    {
      id: "qr_demo_01",
      label: "Main Billing Counter",
      purpose: "LOYALTY_CHECKIN",
      shortCode: "brew-ctr-1",
      scanCount: 42,
      createdAt: daysAgoIso(14),
    },
    {
      id: "qr_demo_02",
      label: "Table Tent Card",
      purpose: "FEEDBACK",
      shortCode: "brew-fb-2",
      scanCount: 19,
      createdAt: daysAgoIso(6),
    },
  ];
}

function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function createInitialState(): DemoState {
  const merchantId = "merch_demo_01";
  return {
    user: {
      id: "user_demo_01",
      email: "owner@brewbean.in",
      name: "Store Owner",
      roleTitle: "Store Owner",
      emailVerified: true,
      merchantId,
    },
    merchant: {
      id: merchantId,
      name: "Brew & Bean Roastery",
      slug: "brew-and-bean-roastery",
      logoUrl: "",
      bannerUrl: "",
      primaryColor: "#0D9488",
      currency: "INR",
      timezone: "Asia/Kolkata",
      googleReviewUrl: "https://g.page/r/brew-bean-roastery/review",
      posApiKey: "eb_pos_live_9f8a2c41e7b03d12",
      businessHours: defaultBusinessHours(),
    },
    customers: [
      {
        id: "cust_01",
        phone: "+919876543210",
        isPhoneValid: true,
        name: "Priya Sharma",
        email: "priya.sharma@example.com",
        birthday: "1996-05-14T00:00:00.000Z",
        tags: ["VIP", "Latte Lover"],
        pointsBalance: 420,
        cashbackBalance: 165,
        visitCount: 8,
        totalSpent: 4850,
        lifecycleStage: "ACTIVE",
        lastVisitAt: daysAgoIso(2),
        createdAt: daysAgoIso(90),
        orders: [
          {
            id: "ord_101",
            externalPosId: "POS-8841",
            amount: 720,
            source: "POS_WEBHOOK",
            orderedAt: daysAgoIso(2),
          },
          {
            id: "ord_100",
            externalPosId: null,
            amount: 540,
            source: "MANUAL",
            orderedAt: daysAgoIso(11),
          },
        ],
        loyaltyTransactions: [
          {
            id: "ltx_101",
            txType: "EARN",
            pointsDelta: 72,
            cashbackDelta: 0,
            revenueImpact: 720,
            note: "Order #POS-8841",
            createdAt: daysAgoIso(2),
          },
          {
            id: "ltx_100",
            txType: "REDEEM",
            pointsDelta: -100,
            cashbackDelta: 0,
            revenueImpact: 540,
            note: "Free Cold Brew reward",
            createdAt: daysAgoIso(11),
          },
        ],
      },
      {
        id: "cust_02",
        phone: "+919820112233",
        isPhoneValid: true,
        name: "Rohan Verma",
        email: "rohan.v@example.com",
        birthday: null,
        tags: ["Weekend Regular"],
        pointsBalance: 180,
        cashbackBalance: 40,
        visitCount: 3,
        totalSpent: 1920,
        lifecycleStage: "AT_RISK",
        lastVisitAt: daysAgoIso(36),
        createdAt: daysAgoIso(75),
        orders: [
          {
            id: "ord_102",
            externalPosId: "POS-8410",
            amount: 640,
            source: "POS_WEBHOOK",
            orderedAt: daysAgoIso(36),
          },
        ],
        loyaltyTransactions: [
          {
            id: "ltx_102",
            txType: "EARN",
            pointsDelta: 64,
            cashbackDelta: 0,
            revenueImpact: 640,
            note: "Order #POS-8410",
            createdAt: daysAgoIso(36),
          },
        ],
      },
      {
        id: "cust_03",
        phone: "+919911002244",
        isPhoneValid: true,
        name: "Ananya Iyer",
        email: null,
        birthday: null,
        tags: ["QR Walk-in"],
        pointsBalance: 50,
        cashbackBalance: 0,
        visitCount: 1,
        totalSpent: 390,
        lifecycleStage: "NEW",
        lastVisitAt: daysAgoIso(1),
        createdAt: daysAgoIso(1),
        orders: [
          {
            id: "ord_103",
            externalPosId: null,
            amount: 390,
            source: "QR",
            orderedAt: daysAgoIso(1),
          },
        ],
        loyaltyTransactions: [
          {
            id: "ltx_103",
            txType: "EARN",
            pointsDelta: 50,
            cashbackDelta: 0,
            revenueImpact: 390,
            note: "Welcome check-in bonus",
            createdAt: daysAgoIso(1),
          },
        ],
      },
      {
        id: "cust_04",
        phone: "+919765432109",
        isPhoneValid: true,
        name: "Vikram Malhotra",
        email: "vikram.m@example.com",
        birthday: "1991-11-22T00:00:00.000Z",
        tags: ["Corporate"],
        pointsBalance: 90,
        cashbackBalance: 0,
        visitCount: 2,
        totalSpent: 1450,
        lifecycleStage: "LAPSED",
        lastVisitAt: daysAgoIso(84),
        createdAt: daysAgoIso(140),
        orders: [
          {
            id: "ord_104",
            externalPosId: null,
            amount: 850,
            source: "CSV",
            orderedAt: daysAgoIso(84),
          },
        ],
        loyaltyTransactions: [],
      },
    ],
    loyaltyProgram: defaultLoyaltyProgram(merchantId),
    qrCodes: defaultQrCodes(),
  };
}

function loadState(): DemoState {
  if (typeof window === "undefined") return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    const fallback = createInitialState();
    return {
      user: parsed.user ?? fallback.user,
      merchant: parsed.merchant ?? fallback.merchant,
      customers: parsed.customers ?? fallback.customers,
      loyaltyProgram:
        parsed.loyaltyProgram ??
        defaultLoyaltyProgram(parsed.merchant?.id ?? fallback.merchant.id),
      qrCodes: parsed.qrCodes ?? defaultQrCodes(),
    };
  } catch {
    return createInitialState();
  }
}

function saveState(state: DemoState) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function normalizePhone(raw: string): string {
  const trimmed = raw.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`;
  return `+${digits}`;
}

function slugify(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "my-store";
}

export const demoStore = {
  login(input: LoginInput): AuthResponseDto {
    const state = loadState();
    state.user = { ...state.user, email: input.email };
    saveState(state);
    return {
      token: "demo_jwt_token",
      user: state.user,
      merchant: state.merchant,
    };
  },

  register(input: RegisterInput): AuthResponseDto {
    const state = loadState();
    state.user = {
      id: `user_${Date.now()}`,
      email: input.email,
      name: input.name,
      roleTitle: "Store Owner",
      emailVerified: true,
      merchantId: state.merchant.id,
    };
    state.merchant = {
      ...state.merchant,
      name: input.businessName,
      slug: slugify(input.businessName),
    };
    saveState(state);
    return {
      token: "demo_jwt_token",
      user: state.user,
      merchant: state.merchant,
    };
  },

  me(): { user: AuthUserDto; merchant: MerchantDto } {
    const state = loadState();
    return { user: state.user, merchant: state.merchant };
  },

  updateProfile(input: UpdateProfileInput): AuthUserDto {
    const state = loadState();
    state.user = {
      ...state.user,
      name: input.name,
      email: input.email ?? state.user.email,
      roleTitle: input.roleTitle ?? state.user.roleTitle ?? "Store Owner",
    };
    saveState(state);
    return state.user;
  },

  resendVerification(): { sent: boolean; message: string } {
    return {
      sent: true,
      message: "Verification email queued (demo mode).",
    };
  },

  getMerchant(): MerchantDto {
    return loadState().merchant;
  },

  updateMerchant(input: UpdateMerchantInput): MerchantDto {
    const state = loadState();
    state.merchant = {
      ...state.merchant,
      name: input.name,
      slug: slugify(input.name),
      logoUrl: input.logoUrl || null,
      bannerUrl: input.bannerUrl || null,
      primaryColor: input.primaryColor,
      currency: input.currency,
      timezone: input.timezone,
      googleReviewUrl: input.googleReviewUrl || null,
    };
    saveState(state);
    return state.merchant;
  },

  updateBusinessHours(input: UpdateBusinessHoursInput): BusinessHoursItemDto[] {
    const state = loadState();
    state.merchant = {
      ...state.merchant,
      businessHours: [...input.hours].sort((a, b) => a.dayOfWeek - b.dayOfWeek),
    };
    saveState(state);
    return state.merchant.businessHours;
  },

  listCustomers(filter: Partial<CustomerFilterInput>): PaginatedCustomersDto {
    const state = loadState();
    const search = filter.search?.trim().toLowerCase() ?? "";
    const page = filter.page ?? 1;
    const limit = filter.limit ?? 20;

    const stageCounts: PaginatedCustomersDto["stageCounts"] = {
      ALL: state.customers.length,
      NEW: 0,
      ACTIVE: 0,
      AT_RISK: 0,
      LAPSED: 0,
    };
    for (const c of state.customers) {
      stageCounts[c.lifecycleStage] += 1;
    }

    const filtered = state.customers.filter((c) => {
      if (filter.lifecycleStage && c.lifecycleStage !== filter.lifecycleStage) {
        return false;
      }
      if (!search) return true;
      return (
        c.phone.toLowerCase().includes(search) ||
        (c.name?.toLowerCase().includes(search) ?? false) ||
        (c.email?.toLowerCase().includes(search) ?? false)
      );
    });

    const start = (page - 1) * limit;
    const items = filtered.slice(start, start + limit);

    return {
      items,
      total: filtered.length,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(filtered.length / limit)),
      stageCounts,
    };
  },

  getCustomer(id: string): CustomerDetailDto | null {
    const state = loadState();
    return state.customers.find((c) => c.id === id) ?? null;
  },

  createCustomer(input: CreateCustomerInput): CustomerDetailDto {
    const state = loadState();
    const phone = normalizePhone(input.phone);
    const existing = state.customers.find((c) => c.phone === phone);

    if (existing) {
      existing.name = input.name ?? existing.name;
      existing.email = input.email ?? existing.email;
      existing.birthday = input.birthday ?? existing.birthday;
      existing.tags = input.tags ?? existing.tags;
      saveState(state);
      return existing;
    }

    const created: CustomerDetailDto = {
      id: `cust_${Date.now()}`,
      phone,
      isPhoneValid: phone.replace(/\D/g, "").length >= 10,
      name: input.name ?? null,
      email: input.email ?? null,
      birthday: input.birthday ?? null,
      tags: input.tags ?? [],
      pointsBalance: 0,
      cashbackBalance: 0,
      visitCount: 0,
      totalSpent: 0,
      lifecycleStage: "NEW",
      lastVisitAt: null,
      createdAt: new Date().toISOString(),
      orders: [],
      loyaltyTransactions: [],
    };
    state.customers.unshift(created);
    saveState(state);
    return created;
  },

  recordOrder(input: RecordOrderInput): { customer: CustomerDetailDto; order: OrderDto } {
    const state = loadState();
    const phone = normalizePhone(input.phone);
    let customer = state.customers.find((c) => c.phone === phone);

    if (!customer) {
      customer = {
        id: `cust_${Date.now()}`,
        phone,
        isPhoneValid: phone.replace(/\D/g, "").length >= 10,
        name: input.customerName ?? null,
        email: null,
        birthday: null,
        tags: [],
        pointsBalance: 0,
        cashbackBalance: 0,
        visitCount: 0,
        totalSpent: 0,
        lifecycleStage: "NEW",
        lastVisitAt: null,
        createdAt: new Date().toISOString(),
        orders: [],
        loyaltyTransactions: [],
      };
      state.customers.unshift(customer);
    } else if (input.customerName && !customer.name) {
      customer.name = input.customerName;
    }

    const now = new Date().toISOString();
    const order: OrderDto = {
      id: `ord_${Date.now()}`,
      externalPosId: input.externalPosId ?? null,
      amount: input.amount,
      source: input.source ?? "MANUAL",
      orderedAt: now,
    };

    customer.orders.unshift(order);
    customer.visitCount += 1;
    customer.totalSpent += input.amount;
    customer.lastVisitAt = now;
    customer.lifecycleStage = customer.visitCount > 1 ? "ACTIVE" : "NEW";

    const prog = state.loyaltyProgram;
    if (prog?.isActive && input.amount > 0) {
      if (prog.type === "CASHBACK") {
        let pct = prog.rulesConfig.percent ?? 10;
        if (prog.cashbackMode === "LIFETIME_SPENT" && prog.rulesConfig.tiers?.length) {
          const sorted = [...prog.rulesConfig.tiers].sort(
            (a, b) => b.minLifetimeSpend - a.minLifetimeSpend
          );
          const matched = sorted.find((t) => customer.totalSpent >= t.minLifetimeSpend);
          if (matched) pct = matched.percent;
        }
        const cashbackEarned = Number(((input.amount * pct) / 100).toFixed(2));
        if (cashbackEarned > 0) {
          customer.cashbackBalance = Number(
            (customer.cashbackBalance + cashbackEarned).toFixed(2)
          );
          customer.loyaltyTransactions.unshift({
            id: `ltx_${Date.now()}`,
            txType: "CASHBACK_CREDIT",
            pointsDelta: 0,
            cashbackDelta: cashbackEarned,
            revenueImpact: input.amount,
            note: `${pct}% cashback on bill (${order.source})`,
            createdAt: now,
          });
        }
      } else if (prog.type === "VISIT_MADE") {
        const pts = prog.rulesConfig.pointsPerVisit ?? 10;
        if (pts > 0) {
          customer.pointsBalance += pts;
          customer.loyaltyTransactions.unshift({
            id: `ltx_${Date.now()}`,
            txType: "EARN",
            pointsDelta: pts,
            cashbackDelta: 0,
            revenueImpact: input.amount,
            note: `Visit reward (${order.source})`,
            createdAt: now,
          });
        }
      } else {
        const unit = prog.rulesConfig.spendUnit ?? 100;
        const perUnit = prog.rulesConfig.pointsPerUnit ?? 10;
        const earnedPoints = Math.floor(input.amount / unit) * perUnit;
        if (earnedPoints > 0) {
          customer.pointsBalance += earnedPoints;
          customer.loyaltyTransactions.unshift({
            id: `ltx_${Date.now()}`,
            txType: "EARN",
            pointsDelta: earnedPoints,
            cashbackDelta: 0,
            revenueImpact: input.amount,
            note: `Bill entry (${order.source})`,
            createdAt: now,
          });
        }
      }
    }

    saveState(state);
    return { customer, order };
  },

  importCsv(input: ImportCustomersCsvInput): CsvImportResultDto {
    const state = loadState();
    let importedCount = 0;
    let updatedCount = 0;
    let skippedCount = 0;
    const errors: CsvImportResultDto["errors"] = [];

    input.rows.forEach((row, index) => {
      const digits = row.phone.replace(/\D/g, "");
      if (digits.length < 8) {
        skippedCount += 1;
        errors.push({
          rowIndex: index + 1,
          phone: row.phone,
          message: "Phone number has fewer than 8 digits",
        });
        return;
      }

      const phone = normalizePhone(row.phone);
      const existing = state.customers.find((c) => c.phone === phone);

      if (existing) {
        existing.name = row.name || existing.name;
        existing.email = row.email || existing.email;
        existing.tags = row.tags?.length ? row.tags : existing.tags;
        updatedCount += 1;
      } else {
        state.customers.unshift({
          id: `cust_${Date.now()}_${index}`,
          phone,
          isPhoneValid: digits.length >= 10,
          name: row.name || null,
          email: row.email || null,
          birthday: row.birthday || null,
          tags: row.tags ?? ["CSV Import"],
          pointsBalance: 0,
          cashbackBalance: 0,
          visitCount: 0,
          totalSpent: 0,
          lifecycleStage: "NEW",
          lastVisitAt: null,
          createdAt: new Date().toISOString(),
          orders: [],
          loyaltyTransactions: [],
        });
        importedCount += 1;
      }
    });

    saveState(state);
    return { importedCount, updatedCount, skippedCount, errors };
  },

  getLoyalty(): LoyaltyProgramDto {
    return loadState().loyaltyProgram;
  },

  saveLoyalty(input: UpsertLoyaltyProgramInput): LoyaltyProgramDto {
    const state = loadState();
    state.loyaltyProgram = {
      id: state.loyaltyProgram?.id || "loy_demo_01",
      merchantId: state.merchant.id,
      type: input.type,
      cashbackMode: input.cashbackMode ?? null,
      isActive: input.isActive,
      rulesConfig: input.rulesConfig,
      rewardsCatalog: input.rewardsCatalog,
      updatedAt: new Date().toISOString(),
    };
    saveState(state);
    return state.loyaltyProgram;
  },

  redeemLoyalty(input: RedeemLoyaltyInput): RedeemLoyaltyResultDto {
    const state = loadState();
    const customer = state.customers.find((c) => c.id === input.customerId);
    if (!customer) {
      throw new Error("Customer not found");
    }

    let pointsDelta = 0;
    let cashbackDelta = 0;
    let note = input.note || "Reward redeemed";
    let txType: LoyaltyTransactionDto["txType"] = "REDEEM";

    if (input.rewardId) {
      const reward = state.loyaltyProgram.rewardsCatalog.find(
        (r) => r.id === input.rewardId
      );
      if (!reward) {
        throw new Error("Selected reward does not exist");
      }
      if (customer.pointsBalance < reward.pointsCost) {
        throw new Error(
          `Insufficient points: needs ${reward.pointsCost} pts, customer has ${customer.pointsBalance} pts`
        );
      }
      pointsDelta = -reward.pointsCost;
      note = `Redeemed: ${reward.title}`;
    } else if (input.pointsToRedeem) {
      if (customer.pointsBalance < input.pointsToRedeem) {
        throw new Error(
          `Insufficient points: needs ${input.pointsToRedeem} pts, customer has ${customer.pointsBalance} pts`
        );
      }
      pointsDelta = -input.pointsToRedeem;
      note = input.note || `Redeemed ${input.pointsToRedeem} pts`;
    } else if (input.cashbackToRedeem) {
      if (customer.cashbackBalance < input.cashbackToRedeem) {
        throw new Error(
          `Insufficient cashback: customer has ${customer.cashbackBalance}`
        );
      }
      cashbackDelta = -input.cashbackToRedeem;
      txType = "CASHBACK_REDEEM";
      note = input.note || `Cashback redeemed (${input.cashbackToRedeem})`;
    }

    customer.pointsBalance += pointsDelta;
    customer.cashbackBalance = Math.max(
      0,
      Number((customer.cashbackBalance + cashbackDelta).toFixed(2))
    );

    const transaction: LoyaltyTransactionDto = {
      id: `ltx_${Date.now()}`,
      txType,
      pointsDelta,
      cashbackDelta,
      revenueImpact: 0,
      note,
      createdAt: new Date().toISOString(),
    };
    customer.loyaltyTransactions.unshift(transaction);
    saveState(state);
    return { customer, transaction };
  },

  listQrCodes(): QrCodeDto[] {
    return loadState().qrCodes;
  },

  createQrCode(input: CreateQrCodeInput): QrCodeDto {
    const state = loadState();
    const shortCode = `${state.merchant.slug.slice(0, 6)}-${Math.random()
      .toString(36)
      .slice(2, 6)}`;
    const qr: QrCodeDto = {
      id: `qr_${Date.now()}`,
      label: input.label,
      purpose: input.purpose,
      shortCode,
      scanCount: 0,
      createdAt: new Date().toISOString(),
    };
    state.qrCodes.unshift(qr);
    saveState(state);
    return qr;
  },

  deleteQrCode(id: string): { deleted: boolean } {
    const state = loadState();
    state.qrCodes = state.qrCodes.filter((q) => q.id !== id);
    saveState(state);
    return { deleted: true };
  },
};
