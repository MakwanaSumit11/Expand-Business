import type {
  AuthResponseDto,
  AuthUserDto,
  BusinessHoursItemDto,
  CreateCustomerInput,
  CsvImportResultDto,
  CustomerDetailDto,
  CustomerFilterInput,
  ImportCustomersCsvInput,
  LoginInput,
  MerchantDto,
  OrderDto,
  PaginatedCustomersDto,
  RecordOrderInput,
  RegisterInput,
  UpdateBusinessHoursInput,
  UpdateMerchantInput,
  UpdateProfileInput,
} from "@reelo/shared";

const STORAGE_KEY = "eb_demo_state_v1";

interface DemoState {
  user: AuthUserDto;
  merchant: MerchantDto;
  customers: CustomerDetailDto[];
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
    return JSON.parse(raw) as DemoState;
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

    const earnedPoints = Math.floor(input.amount / 10);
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
};
