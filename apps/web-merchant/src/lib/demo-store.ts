import type {
  AnalyticsDayDto,
  AudiencePreviewDto,
  AuthResponseDto,
  AuthUserDto,
  AutoCampaignDto,
  AutoRefillSettingsInput,
  BusinessHoursItemDto,
  CampaignDto,
  CampaignSegmentFilterInput,
  CreateCampaignInput,
  CreateCustomerInput,
  CreateMembershipPlanInput,
  CreateQrCodeInput,
  CreditChannelDto,
  CreditsSummaryDto,
  CreditWalletDto,
  CsvImportResultDto,
  CustomerDetailDto,
  CustomerFilterInput,
  CustomerMembershipDto,
  DashboardBenchmarksDto,
  DashboardHighlightsDto,
  DashboardTrendsDto,
  EmailReportResponseDto,
  EnrollMembershipInput,
  FeedbackItemDto,
  FeedbackSummaryDto,
  ImportCustomersCsvInput,
  LoginInput,
  LoyaltyProgramDto,
  LoyaltyTransactionDto,
  MembershipOverviewDto,
  MembershipPlanDto,
  MerchantDto,
  OrderDto,
  PaginatedCustomersDto,
  QrCodeDto,
  RecordOrderInput,
  RedeemLoyaltyInput,
  RedeemLoyaltyResultDto,
  ReferralActivityItemDto,
  ReferralRulesDto,
  ReferralSummaryDto,
  RefillCreditsInput,
  RegisterInput,
  ReplyFeedbackInput,
  SendWhatsappMessageInput,
  SmartInsightDto,
  CreateAutoCampaignInput,
  UpdateAutoCampaignInput,
  UpdateBusinessHoursInput,
  UpdateMembershipPlanInput,
  UpdateMerchantInput,
  UpdateProfileInput,
  UpdateReferralRulesInput,
  UpsertLoyaltyProgramInput,
  WhatsappConversationDto,
  WhatsappMessageDto,
} from "@business-expand/shared";

const STORAGE_KEY = "eb_demo_state_v1";

interface DemoWhatsappThread {
  conversation: WhatsappConversationDto;
  messages: WhatsappMessageDto[];
}

interface DemoState {
  user: AuthUserDto;
  merchant: MerchantDto;
  customers: CustomerDetailDto[];
  loyaltyProgram: LoyaltyProgramDto;
  qrCodes: QrCodeDto[];
  dismissedInsightIds?: string[];
  creditWallets?: CreditWalletDto[];
  campaigns?: CampaignDto[];
  autoCampaigns?: AutoCampaignDto[];
  whatsappThreads?: DemoWhatsappThread[];
  feedbacks?: FeedbackItemDto[];
  referralRules?: ReferralRulesDto;
  referrals?: ReferralActivityItemDto[];
  membershipPlans?: MembershipPlanDto[];
  memberships?: CustomerMembershipDto[];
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

function defaultCreditWallets(): CreditWalletDto[] {
  const now = new Date().toISOString();
  const channels: CreditChannelDto[] = [
    "SMS",
    "EMAIL",
    "WHATSAPP_UTILITY",
    "WHATSAPP_MARKETING",
  ];
  return channels.map((ch, idx) => ({
    id: `cw_demo_${idx + 1}`,
    channel: ch,
    balance: 100,
    autoRefillEnabled: false,
    autoRefillMin: 25,
    autoRefillAmount: 500,
    updatedAt: now,
  }));
}

function defaultAutoCampaigns(merchantId: string): AutoCampaignDto[] {
  const now = new Date().toISOString();
  return [
    {
      id: "ac_welcome",
      merchantId,
      trigger: "WELCOME",
      channel: "WHATSAPP_MARKETING",
      isActive: true,
      delayHours: 0,
      inactivityDays: null,
      templateBody:
        "Welcome to {{store}}, {{name}}! You've unlocked rewards with your first visit. Show your phone number next time to earn more points!",
      mediaUrl: null,
      buttons: [],
      visitedCount: 3,
      approxRevenueGain: 1650,
      updatedAt: now,
    },
    {
      id: "ac_birthday",
      merchantId,
      trigger: "BIRTHDAY",
      channel: "WHATSAPP_MARKETING",
      isActive: false,
      delayHours: 0,
      inactivityDays: null,
      templateBody:
        "Happy Birthday {{name}}! Celebrate with us at {{store}} and enjoy a special birthday treat on your next visit.",
      mediaUrl: null,
      buttons: [],
      visitedCount: 0,
      approxRevenueGain: 0,
      updatedAt: now,
    },
    {
      id: "ac_anniversary",
      merchantId,
      trigger: "ANNIVERSARY",
      channel: "WHATSAPP_MARKETING",
      isActive: false,
      delayHours: 0,
      inactivityDays: null,
      templateBody:
        "Happy Anniversary {{name}}! Your {{points}} loyalty points are waiting at {{store}}.",
      mediaUrl: null,
      buttons: [],
      visitedCount: 0,
      approxRevenueGain: 0,
      updatedAt: now,
    },
    {
      id: "ac_win_back",
      merchantId,
      trigger: "WIN_BACK",
      channel: "WHATSAPP_MARKETING",
      isActive: false,
      delayHours: 0,
      inactivityDays: 45,
      templateBody:
        "We miss you at {{store}}, {{name}}! Drop by this week and earn double loyalty points on your order.",
      mediaUrl: null,
      buttons: [],
      visitedCount: 0,
      approxRevenueGain: 0,
      updatedAt: now,
    },
    {
      id: "ac_post_visit",
      merchantId,
      trigger: "POST_VISIT",
      channel: "WHATSAPP_UTILITY",
      isActive: true,
      delayHours: 2,
      inactivityDays: null,
      templateBody:
        "Thanks for visiting {{store}}, {{name}}! Your current balance is {{points}} pts.",
      mediaUrl: null,
      buttons: [],
      visitedCount: 5,
      approxRevenueGain: 2800,
      updatedAt: now,
    },
  ];
}

function defaultWhatsappThreads(
  merchantId: string,
  customers: CustomerDetailDto[]
): DemoWhatsappThread[] {
  const c1 = customers[0];
  const c2 = customers[1];
  const threads: DemoWhatsappThread[] = [];

  if (c1) {
    const m1: WhatsappMessageDto = {
      id: "wm_demo_1",
      conversationId: "conv_demo_1",
      direction: "OUTBOUND",
      body: "Thanks for visiting Brew & Bean Roastery, Priya! You earned 72 points today.",
      providerMsgId: "wamid.demo_1",
      createdAt: daysAgoIso(2),
    };
    const m2: WhatsappMessageDto = {
      id: "wm_demo_2",
      conversationId: "conv_demo_1",
      direction: "INBOUND",
      body: "Awesome! Can I redeem my free cold brew tomorrow morning?",
      providerMsgId: "wamid.demo_2",
      createdAt: daysAgoIso(1),
    };
    threads.push({
      conversation: {
        id: "conv_demo_1",
        merchantId,
        customerId: c1.id,
        lastMessageAt: m2.createdAt,
        unreadCount: 1,
        customer: {
          id: c1.id,
          name: c1.name,
          phone: c1.phone,
          lifecycleStage: c1.lifecycleStage,
          pointsBalance: c1.pointsBalance,
          visitCount: c1.visitCount,
        },
        lastMessage: m2,
      },
      messages: [m1, m2],
    });
  }

  if (c2) {
    const m3: WhatsappMessageDto = {
      id: "wm_demo_3",
      conversationId: "conv_demo_2",
      direction: "INBOUND",
      body: "Hi, do you have weekend coffee beans in stock?",
      providerMsgId: "wamid.demo_3",
      createdAt: daysAgoIso(3),
    };
    threads.push({
      conversation: {
        id: "conv_demo_2",
        merchantId,
        customerId: c2.id,
        lastMessageAt: m3.createdAt,
        unreadCount: 0,
        customer: {
          id: c2.id,
          name: c2.name,
          phone: c2.phone,
          lifecycleStage: c2.lifecycleStage,
          pointsBalance: c2.pointsBalance,
          visitCount: c2.visitCount,
        },
        lastMessage: m3,
      },
      messages: [m3],
    });
  }

  return threads;
}

function defaultFeedbacks(
  merchantId: string,
  customers: CustomerDetailDto[]
): FeedbackItemDto[] {
  const c1 = customers[0];
  const c2 = customers[1];
  const c3 = customers[2];
  return [
    {
      id: "fb_demo_1",
      merchantId,
      customerId: c1?.id ?? null,
      customerName: c1?.name ?? "Priya Sharma",
      customerPhone: c1?.phone ?? "+919876543210",
      rating: 5,
      comment: "Loved the pour-over coffee and fast check-in!",
      routedTo: "GOOGLE_REVIEW",
      isResolved: true,
      createdAt: daysAgoIso(2),
    },
    {
      id: "fb_demo_2",
      merchantId,
      customerId: c2?.id ?? null,
      customerName: c2?.name ?? "Rohan Verma",
      customerPhone: c2?.phone ?? "+919820112233",
      rating: 2,
      comment: "Order took 25 minutes during evening rush.",
      routedTo: "INTERNAL",
      isResolved: false,
      createdAt: daysAgoIso(1),
    },
    {
      id: "fb_demo_3",
      merchantId,
      customerId: c3?.id ?? null,
      customerName: c3?.name ?? "Ananya Iyer",
      customerPhone: c3?.phone ?? "+919911002244",
      rating: 4,
      comment: "Great ambiance and friendly staff.",
      routedTo: "GOOGLE_REVIEW",
      isResolved: true,
      createdAt: daysAgoIso(4),
    },
  ];
}

function defaultReferralRules(): ReferralRulesDto {
  return {
    isActive: true,
    referrerPoints: 150,
    refereePoints: 100,
    minOrderAmount: 250,
    updatedAt: new Date().toISOString(),
  };
}

function defaultReferrals(
  customers: CustomerDetailDto[]
): ReferralActivityItemDto[] {
  const c1 = customers[0];
  const c3 = customers[2];
  return [
    {
      id: "ref_demo_1",
      code: "PRIY8841",
      status: "COMPLETED",
      rewardPoints: 150,
      referrerName: c1?.name ?? "Priya Sharma",
      referrerPhone: c1?.phone ?? "+919876543210",
      refereeName: c3?.name ?? "Ananya Iyer",
      refereePhone: c3?.phone ?? "+919911002244",
      createdAt: daysAgoIso(5),
    },
    {
      id: "ref_demo_2",
      code: "ROHA1102",
      status: "PENDING",
      rewardPoints: 150,
      referrerName: "Rohan Verma",
      referrerPhone: "+919820112233",
      refereeName: null,
      refereePhone: null,
      createdAt: daysAgoIso(2),
    },
  ];
}

function defaultMembershipPlans(merchantId: string): MembershipPlanDto[] {
  return [
    {
      id: "mp_gold",
      merchantId,
      name: "Gold Brew Pass",
      price: 999,
      durationDays: 90,
      perksSummary: "15% off every order + 1 free beverage per week + priority seating",
      isActive: true,
      createdAt: daysAgoIso(30),
    },
    {
      id: "mp_vip",
      merchantId,
      name: "Annual VIP Club",
      price: 2999,
      durationDays: 365,
      perksSummary: "20% off all bills + 2X loyalty points + birthday dessert box",
      isActive: true,
      createdAt: daysAgoIso(60),
    },
  ];
}

function defaultMemberships(
  customers: CustomerDetailDto[],
  plans: MembershipPlanDto[]
): CustomerMembershipDto[] {
  const c1 = customers[0];
  const p1 = plans[0];
  if (!c1 || !p1) return [];
  const expires = new Date();
  expires.setDate(expires.getDate() + 62);
  return [
    {
      id: "cm_demo_1",
      planId: p1.id,
      planName: p1.name,
      planPrice: p1.price,
      customerId: c1.id,
      customerName: c1.name,
      customerPhone: c1.phone,
      startsAt: daysAgoIso(28),
      expiresAt: expires.toISOString(),
      status: "ACTIVE",
    },
  ];
}

function loadState(): DemoState {
  if (typeof window === "undefined") return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createInitialState();
      initial.creditWallets = defaultCreditWallets();
      initial.autoCampaigns = defaultAutoCampaigns(initial.merchant.id);
      initial.campaigns = [];
      initial.whatsappThreads = defaultWhatsappThreads(
        initial.merchant.id,
        initial.customers
      );
      initial.feedbacks = defaultFeedbacks(initial.merchant.id, initial.customers);
      initial.referralRules = defaultReferralRules();
      initial.referrals = defaultReferrals(initial.customers);
      initial.membershipPlans = defaultMembershipPlans(initial.merchant.id);
      initial.memberships = defaultMemberships(
        initial.customers,
        initial.membershipPlans
      );
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<DemoState>;
    const fallback = createInitialState();
    const merchantId = parsed.merchant?.id ?? fallback.merchant.id;
    const customers = parsed.customers ?? fallback.customers;
    const plans = parsed.membershipPlans ?? defaultMembershipPlans(merchantId);
    return {
      user: parsed.user ?? fallback.user,
      merchant: parsed.merchant ?? fallback.merchant,
      customers,
      loyaltyProgram:
        parsed.loyaltyProgram ?? defaultLoyaltyProgram(merchantId),
      qrCodes: parsed.qrCodes ?? defaultQrCodes(),
      dismissedInsightIds: parsed.dismissedInsightIds ?? [],
      creditWallets: parsed.creditWallets ?? defaultCreditWallets(),
      campaigns: parsed.campaigns ?? [],
      autoCampaigns: parsed.autoCampaigns ?? defaultAutoCampaigns(merchantId),
      whatsappThreads:
        parsed.whatsappThreads ?? defaultWhatsappThreads(merchantId, customers),
      feedbacks: parsed.feedbacks ?? defaultFeedbacks(merchantId, customers),
      referralRules: parsed.referralRules ?? defaultReferralRules(),
      referrals: parsed.referrals ?? defaultReferrals(customers),
      membershipPlans: plans,
      memberships: parsed.memberships ?? defaultMemberships(customers, plans),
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
      ...(input.address !== undefined
        ? { address: input.address || null }
        : {}),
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

  getHighlights(day: AnalyticsDayDto): DashboardHighlightsDto {
    const state = loadState();
    const now = new Date();
    const targetDate = new Date(now);
    if (day === "YESTERDAY") {
      targetDate.setDate(targetDate.getDate() - 1);
    }
    const dayKey = targetDate.toISOString().slice(0, 10);

    let sales = 0;
    let orders = 0;
    const customerIds = new Set<string>();
    let rewardsRedeemed = 0;

    for (const c of state.customers) {
      for (const ord of c.orders) {
        if (ord.orderedAt.slice(0, 10) === dayKey) {
          sales += ord.amount;
          orders += 1;
          customerIds.add(c.id);
        }
      }
      for (const tx of c.loyaltyTransactions) {
        if (
          tx.createdAt.slice(0, 10) === dayKey &&
          (tx.txType === "REDEEM" || tx.txType === "CASHBACK_REDEEM")
        ) {
          rewardsRedeemed += 1;
        }
      }
    }

    // Seed baseline demo numbers if no orders happened exactly today/yesterday
    if (orders === 0 && day === "YESTERDAY") {
      sales = 4280;
      orders = 7;
      rewardsRedeemed = 1;
    }

    return {
      day,
      sales,
      orders,
      customers: customerIds.size || (day === "YESTERDAY" ? 6 : 0),
      rewardsRedeemed,
      hasBusinessHours: (state.merchant.businessHours?.length ?? 0) === 7,
      previous:
        day === "TODAY"
          ? { sales: 4280, orders: 7, customers: 6, rewardsRedeemed: 1 }
          : { sales: 3650, orders: 5, customers: 5, rewardsRedeemed: 1 },
    };
  },

  getTrends(weeks = 12): DashboardTrendsDto {
    const state = loadState();
    const now = new Date();
    const count = Math.max(4, Math.min(26, weeks));
    const series: DashboardTrendsDto["series"] = [];

    let totalSales = 0;
    let totalOrders = 0;
    let totalCustomers = 0;
    let totalRewards = 0;

    const baselineMultipliers = [0.65, 0.72, 0.8, 0.74, 0.9, 1.05, 0.95, 1.12, 1.08, 1.24, 1.18, 1.32];

    for (let i = count - 1; i >= 0; i -= 1) {
      const end = new Date(now);
      end.setDate(end.getDate() - i * 7);
      const start = new Date(end);
      start.setDate(start.getDate() - 6);

      const label = start.toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
      });

      const mult = baselineMultipliers[(count - 1 - i) % baselineMultipliers.length];
      let sales = Math.round(6200 * mult);
      let orders = Math.round(11 * mult);
      let customers = Math.round(9 * mult);
      let rewardsRedeemed = Math.max(1, Math.round(2 * mult));

      if (i === 0) {
        // Reflect live orders created in demo store this week
        const liveSales = state.customers.reduce(
          (sum, c) =>
            sum +
            c.orders
              .filter((o) => new Date(o.orderedAt) >= start)
              .reduce((s, o) => s + o.amount, 0),
          0
        );
        const liveOrders = state.customers.reduce(
          (sum, c) =>
            sum + c.orders.filter((o) => new Date(o.orderedAt) >= start).length,
          0
        );
        if (liveOrders > 0) {
          sales += Math.round(liveSales);
          orders += liveOrders;
          customers += Math.min(liveOrders, state.customers.length);
        }
      }

      totalSales += sales;
      totalOrders += orders;
      totalCustomers += customers;
      totalRewards += rewardsRedeemed;

      series.push({
        label,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        sales,
        orders,
        customers,
        rewardsRedeemed,
      });
    }

    return {
      weeks: count,
      totals: {
        sales: totalSales,
        orders: totalOrders,
        customers: totalCustomers,
        rewardsRedeemed: totalRewards,
      },
      series,
    };
  },

  getBenchmarks(): DashboardBenchmarksDto {
    const state = loadState();
    const totalCustomers = state.customers.length;
    const validPhones = state.customers.filter((c) => c.isPhoneValid).length;
    const totalOrders = Math.max(
      totalCustomers,
      state.customers.reduce((s, c) => s + c.visitCount, 0)
    );
    const capturePercent = totalOrders
      ? Math.min(100, Math.round((validPhones / Math.max(1, totalCustomers)) * 74))
      : 0;

    const visitCounts = [1, 2, 3, 4, 5].map((n) => ({
      visitNumber: n,
      label:
        n === 1
          ? "1st visit"
          : n === 2
            ? "2nd visit"
            : n === 3
              ? "3rd visit"
              : `${n}th visit`,
      count: state.customers.filter((c) => c.visitCount >= n).length,
    }));
    const baseCount = Math.max(1, visitCounts[0].count);
    const steps = visitCounts.map((step) => ({
      ...step,
      conversionPercent: Math.round((step.count / baseCount) * 100),
    }));

    const totalRevenue = state.customers.reduce((s, c) => s + c.totalSpent, 0);
    const totalVisits = Math.max(
      1,
      state.customers.reduce((s, c) => s + c.visitCount, 0)
    );
    const overallAov = Math.round(totalRevenue / totalVisits) || 580;

    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const nowMonth = new Date().getMonth();
    const aovSeries = Array.from({ length: 12 }, (_, idx) => {
      const mIdx = (nowMonth - 11 + idx + 12) % 12;
      const factor = 0.85 + ((idx * 7) % 15) * 0.025;
      return {
        month: monthNames[mIdx],
        averageOrderValue: Math.round(overallAov * factor),
        orderCount: 18 + ((idx * 5) % 14),
      };
    });

    const redemptions = state.customers.reduce(
      (sum, c) =>
        sum +
        c.loyaltyTransactions.filter(
          (tx) => tx.txType === "REDEEM" || tx.txType === "CASHBACK_REDEEM"
        ).length,
      0
    );

    const qrScans = state.qrCodes.reduce((sum, q) => sum + q.scanCount, 0);

    return {
      captureRate30d: {
        validCapturedCount: validPhones,
        totalOrdersCount: totalOrders,
        capturePercent,
        industryBenchmarkPercent: 80,
      },
      visitFunnel6m: {
        fifthVisitPercent: steps[4]?.conversionPercent ?? 0,
        steps,
      },
      aov12m: {
        overallAov,
        series: aovSeries,
      },
      programs: {
        loyalty: {
          redemptions,
          redemptionRate: totalCustomers
            ? Math.round((redemptions / totalCustomers) * 100)
            : 0,
          estRevenueGain: redemptions * overallAov,
        },
        campaign: {
          totalSent: 0,
          customersVisited: 0,
          approxRevenueGain: 0,
        },
        feedback: {
          totalFeedbacks: 0,
          averageRating: 0,
          negativePercent: 0,
        },
        autoCampaign: {
          activeCount: 0,
          totalCount: 5,
          customersVisited: 0,
          approxRevenueGain: 0,
        },
        qrCodes: {
          activeCount: state.qrCodes.length,
          customersCaptured: qrScans,
          approxRevenue: qrScans * Math.round(overallAov * 0.6),
        },
        referral: {
          potentialCustomers: 0,
          newCustomers: 0,
          approxRevenue: 0,
        },
      },
    };
  },

  listSmartInsights(): SmartInsightDto[] {
    const state = loadState();
    const dismissed = new Set(state.dismissedInsightIds ?? []);
    const atRiskOrLapsed = state.customers.filter(
      (c) => c.lifecycleStage === "AT_RISK" || c.lifecycleStage === "LAPSED"
    ).length;

    const allInsights: SmartInsightDto[] = [
      {
        id: "ins_capture_80",
        category: "CAPTURE_RATE",
        severity: "WARNING",
        title: "Mobile capture rate is below the 80% industry benchmark",
        description:
          "Capturing customer phone numbers at checkout powers automated win-backs and loyalty retention. Place counter QR standees or connect your POS webhook.",
        ctaLabel: "Create Counter QR",
        ctaRoute: "/qr-code",
        isDismissed: dismissed.has("ins_capture_80"),
        createdAt: daysAgoIso(1),
      },
      {
        id: "ins_lapsed_winback",
        category: "RETENTION",
        severity: "OPPORTUNITY",
        title: `${atRiskOrLapsed || 2} high-potential customers haven't visited recently`,
        description:
          "Customers in At-Risk and Lapsed stages respond well to a limited-time bonus points or cashback nudge via WhatsApp or SMS.",
        ctaLabel: "Launch Win-Back Campaign",
        ctaRoute: "/campaigns",
        isDismissed: dismissed.has("ins_lapsed_winback"),
        createdAt: daysAgoIso(2),
      },
      {
        id: "ins_loyalty_active",
        category: "LOYALTY",
        severity: "INFO",
        title: state.loyaltyProgram.isActive
          ? "Boost repeat visits with a 2nd-visit milestone reward"
          : "Activate your Loyalty program to turn walk-ins into repeat regulars",
        description: state.loyaltyProgram.isActive
          ? "Adding an entry-level reward around 100-150 points increases 2nd-to-3rd visit conversion."
          : "Choose Cashback, Amount Spent, or Visit Made rewards and publish your digital wallet.",
        ctaLabel: "Configure Loyalty",
        ctaRoute: "/loyalty",
        isDismissed: dismissed.has("ins_loyalty_active"),
        createdAt: daysAgoIso(3),
      },
      {
        id: "ins_pos_capture",
        category: "CAMPAIGN",
        severity: "OPPORTUNITY",
        title: "Automate bill ingestion from your POS",
        description:
          "Use your store's POS API key to sync completed orders in real time and trigger instant loyalty earn notifications.",
        ctaLabel: "View POS Webhook Key",
        ctaRoute: "/add-customers",
        isDismissed: dismissed.has("ins_pos_capture"),
        createdAt: daysAgoIso(4),
      },
    ];

    return allInsights;
  },

  dismissSmartInsight(id: string): { id: string; isDismissed: boolean } {
    const state = loadState();
    const next = new Set(state.dismissedInsightIds ?? []);
    next.add(id);
    state.dismissedInsightIds = Array.from(next);
    saveState(state);
    return { id, isDismissed: true };
  },

  sendEmailReport(): EmailReportResponseDto {
    const state = loadState();
    return {
      queued: true,
      recipientEmail: state.user.email,
      message: `Summary report queued for ${state.user.email}.`,
    };
  },

  getCredits(): CreditsSummaryDto {
    const state = loadState();
    const wallets = state.creditWallets ?? defaultCreditWallets();
    return {
      wallets,
      recentTransactions: [],
    };
  },

  refillCredits(input: RefillCreditsInput): { wallet: CreditWalletDto; balance: number } {
    const state = loadState();
    const wallets = state.creditWallets ?? defaultCreditWallets();
    const updated = wallets.map((w) =>
      w.channel === input.channel
        ? {
            ...w,
            balance: w.balance + input.amount,
            updatedAt: new Date().toISOString(),
          }
        : w
    );
    state.creditWallets = updated;
    saveState(state);
    const wallet = updated.find((w) => w.channel === input.channel)!;
    return { wallet, balance: wallet.balance };
  },

  updateAutoRefill(input: AutoRefillSettingsInput): { wallet: CreditWalletDto } {
    const state = loadState();
    const wallets = state.creditWallets ?? defaultCreditWallets();
    const updated = wallets.map((w) =>
      w.channel === input.channel
        ? {
            ...w,
            autoRefillEnabled: input.enabled,
            autoRefillMin: input.minBalance,
            autoRefillAmount: input.refillAmount,
            updatedAt: new Date().toISOString(),
          }
        : w
    );
    state.creditWallets = updated;
    saveState(state);
    return { wallet: updated.find((w) => w.channel === input.channel)! };
  },

  listCampaigns(): CampaignDto[] {
    return loadState().campaigns ?? [];
  },

  previewAudience(
    channel: CreditChannelDto,
    filter: CampaignSegmentFilterInput
  ): AudiencePreviewDto {
    const state = loadState();
    const matching = state.customers.filter((c) => {
      if (
        filter.lifecycleStages?.length &&
        !filter.lifecycleStages.includes(c.lifecycleStage)
      ) {
        return false;
      }
      if (filter.minVisits !== undefined && c.visitCount < filter.minVisits) {
        return false;
      }
      if (
        filter.minTotalSpent !== undefined &&
        c.totalSpent < filter.minTotalSpent
      ) {
        return false;
      }
      if (
        filter.tags?.length &&
        !filter.tags.some((t) => c.tags.includes(t))
      ) {
        return false;
      }
      return true;
    });

    const eligible = matching.filter((c) =>
      channel === "EMAIL" ? Boolean(c.email) : c.isPhoneValid
    );

    return {
      totalMatching: matching.length,
      eligibleForChannel: eligible.length,
      sampleRecipients: eligible.slice(0, 5).map((c) => ({
        id: c.id,
        name: c.name,
        phone: c.phone,
        email: c.email,
        lifecycleStage: c.lifecycleStage,
      })),
    };
  },

  createCampaign(input: CreateCampaignInput): {
    campaign: CampaignDto;
    queuedCount: number;
    remainingBalance: number;
  } {
    const state = loadState();
    const preview = this.previewAudience(input.channel, input.segmentFilter);
    const wallets = state.creditWallets ?? defaultCreditWallets();
    const wallet = wallets.find((w) => w.channel === input.channel)!;

    if (wallet.balance < preview.eligibleForChannel) {
      throw new Error(
        `Insufficient ${input.channel} credits: need ${preview.eligibleForChannel}, have ${wallet.balance}`
      );
    }

    wallet.balance -= preview.eligibleForChannel;
    state.creditWallets = wallets;

    const now = new Date().toISOString();
    const campaign: CampaignDto = {
      id: `camp_${Date.now()}`,
      merchantId: state.merchant.id,
      name: input.name,
      channel: input.channel,
      segmentFilter: input.segmentFilter,
      templateBody: input.templateBody,
      headerText: input.headerText || null,
      footerText: input.footerText || null,
      metaTemplateName: input.metaTemplateName || null,
      mediaUrl: input.mediaUrl || null,
      buttons: input.buttons ?? [],
      status: input.sendNow ? "COMPLETED" : "SCHEDULED",
      scheduledAt: input.scheduledAt ?? null,
      sentCount: preview.eligibleForChannel,
      visitedCount: 0,
      approxRevenueGain: 0,
      createdAt: now,
      updatedAt: now,
    };

    state.campaigns = [campaign, ...(state.campaigns ?? [])];
    saveState(state);

    return {
      campaign,
      queuedCount: preview.eligibleForChannel,
      remainingBalance: wallet.balance,
    };
  },

  listAutoCampaigns(): {
    items: AutoCampaignDto[];
    activeCount: number;
    totalCount: number;
  } {
    const state = loadState();
    const items =
      state.autoCampaigns ?? defaultAutoCampaigns(state.merchant.id);
    return {
      items,
      activeCount: items.filter((i) => i.isActive).length,
      totalCount: items.length,
    };
  },

  createAutoCampaign(input: CreateAutoCampaignInput): {
    autoCampaign: AutoCampaignDto;
    activeCount: number;
  } {
    const state = loadState();
    const items =
      state.autoCampaigns ?? defaultAutoCampaigns(state.merchant.id);
    const now = new Date().toISOString();
    const created: AutoCampaignDto = {
      id: `ac_custom_${Date.now()}`,
      merchantId: state.merchant.id,
      trigger: "CUSTOM",
      name: input.name,
      triggerRule: input.triggerRule ?? null,
      channel: input.channel,
      isActive: input.isActive,
      delayHours: input.delayHours,
      inactivityDays: input.inactivityDays ?? null,
      templateBody: input.templateBody,
      headerText: input.headerText || null,
      footerText: input.footerText || null,
      metaTemplateName: input.metaTemplateName || null,
      mediaUrl: input.mediaUrl || null,
      buttons: input.buttons ?? [],
      visitedCount: 0,
      approxRevenueGain: 0,
      updatedAt: now,
    };
    const next = [...items, created];
    state.autoCampaigns = next;
    saveState(state);
    return {
      autoCampaign: created,
      activeCount: next.filter((i) => i.isActive).length,
    };
  },

  updateAutoCampaign(input: UpdateAutoCampaignInput): {
    autoCampaign: AutoCampaignDto;
    activeCount: number;
  } {
    const state = loadState();
    const items =
      state.autoCampaigns ?? defaultAutoCampaigns(state.merchant.id);
    const now = new Date().toISOString();
    const matchesTarget = (item: AutoCampaignDto) =>
      input.id ? item.id === input.id : item.trigger === input.trigger;
    const updated = items.map((item) =>
      matchesTarget(item)
        ? {
            ...item,
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.triggerRule !== undefined
              ? { triggerRule: input.triggerRule }
              : {}),
            channel: input.channel,
            isActive: input.isActive,
            delayHours: input.delayHours,
            inactivityDays:
              input.trigger === "WIN_BACK"
                ? (input.inactivityDays ?? 45)
                : input.trigger === "CUSTOM"
                  ? (input.inactivityDays ?? null)
                  : null,
            templateBody: input.templateBody,
            headerText: input.headerText || null,
            footerText: input.footerText || null,
            metaTemplateName: input.metaTemplateName || null,
            mediaUrl: input.mediaUrl || null,
            buttons: input.buttons ?? [],
            updatedAt: now,
          }
        : item
    );
    state.autoCampaigns = updated;
    saveState(state);
    return {
      autoCampaign: updated.find(matchesTarget)!,
      activeCount: updated.filter((i) => i.isActive).length,
    };
  },

  deleteAutoCampaign(id: string): {
    deletedId: string;
    activeCount: number;
  } {
    const state = loadState();
    const items =
      state.autoCampaigns ?? defaultAutoCampaigns(state.merchant.id);
    const next = items.filter((item) => item.id !== id);
    state.autoCampaigns = next;
    saveState(state);
    return {
      deletedId: id,
      activeCount: next.filter((i) => i.isActive).length,
    };
  },

  listWhatsappConversations(): WhatsappConversationDto[] {
    const state = loadState();
    const threads =
      state.whatsappThreads ??
      defaultWhatsappThreads(state.merchant.id, state.customers);
    return threads
      .map((t) => t.conversation)
      .sort(
        (a, b) =>
          new Date(b.lastMessageAt).getTime() -
          new Date(a.lastMessageAt).getTime()
      );
  },

  getWhatsappMessages(conversationId: string): {
    conversation: WhatsappConversationDto;
    messages: WhatsappMessageDto[];
  } {
    const state = loadState();
    const threads =
      state.whatsappThreads ??
      defaultWhatsappThreads(state.merchant.id, state.customers);
    const found = threads.find((t) => t.conversation.id === conversationId);
    if (!found) {
      throw new Error("Conversation not found");
    }
    found.conversation.unreadCount = 0;
    state.whatsappThreads = threads;
    saveState(state);
    return {
      conversation: found.conversation,
      messages: found.messages,
    };
  },

  sendWhatsappMessage(
    conversationId: string,
    input: SendWhatsappMessageInput
  ): { message: WhatsappMessageDto; remainingBalance: number } {
    const state = loadState();
    const threads =
      state.whatsappThreads ??
      defaultWhatsappThreads(state.merchant.id, state.customers);
    const found = threads.find((t) => t.conversation.id === conversationId);
    if (!found) {
      throw new Error("Conversation not found");
    }

    const wallets = state.creditWallets ?? defaultCreditWallets();
    const wallet = wallets.find((w) => w.channel === input.channel)!;
    if (wallet.balance < 1) {
      throw new Error(`Insufficient ${input.channel} credits`);
    }
    wallet.balance -= 1;

    const now = new Date().toISOString();
    const msg: WhatsappMessageDto = {
      id: `wm_${Date.now()}`,
      conversationId,
      direction: "OUTBOUND",
      body: input.body,
      mediaUrl: input.mediaUrl || null,
      providerMsgId: `wamid.demo_${Date.now()}`,
      createdAt: now,
    };
    found.messages.push(msg);
    found.conversation.lastMessageAt = now;
    found.conversation.lastMessage = msg;

    state.creditWallets = wallets;
    state.whatsappThreads = threads;
    saveState(state);

    return { message: msg, remainingBalance: wallet.balance };
  },

  getFeedbackSummary(): FeedbackSummaryDto {
    const state = loadState();
    const items = state.feedbacks ?? defaultFeedbacks(state.merchant.id, state.customers);
    const totalFeedbacks = items.length;
    const averageRating =
      totalFeedbacks > 0
        ? Number(
            (items.reduce((s, f) => s + f.rating, 0) / totalFeedbacks).toFixed(1)
          )
        : 0;
    const negCount = items.filter((f) => f.rating <= 3).length;
    const negativePercent =
      totalFeedbacks > 0 ? Math.round((negCount / totalFeedbacks) * 100) : 0;
    const unresolvedCount = items.filter(
      (f) => f.routedTo === "INTERNAL" && !f.isResolved
    ).length;

    return {
      stats: { totalFeedbacks, averageRating, negativePercent, unresolvedCount },
      items,
    };
  },

  resolveFeedback(
    id: string,
    isResolved: boolean,
    resolutionNote?: string | null
  ): FeedbackItemDto {
    const state = loadState();
    const items = state.feedbacks ?? defaultFeedbacks(state.merchant.id, state.customers);
    const next = items.map((f) =>
      f.id === id
        ? {
            ...f,
            isResolved,
            ...(resolutionNote !== undefined
              ? { resolutionNote: resolutionNote || null }
              : {}),
          }
        : f
    );
    state.feedbacks = next;
    saveState(state);
    const updated = next.find((f) => f.id === id);
    if (!updated) throw new Error("Feedback not found");
    return updated;
  },

  replyFeedback(
    id: string,
    input: ReplyFeedbackInput
  ): {
    feedback: FeedbackItemDto;
    whatsappSent: boolean;
    remainingBalance?: number;
  } {
    const state = loadState();
    const items = state.feedbacks ?? defaultFeedbacks(state.merchant.id, state.customers);
    const target = items.find((f) => f.id === id);
    if (!target) throw new Error("Feedback not found");

    const now = new Date().toISOString();
    let whatsappSent = false;
    let remainingBalance: number | undefined;

    if (target.customerId) {
      const threads =
        state.whatsappThreads ??
        defaultWhatsappThreads(state.merchant.id, state.customers);
      let thread = threads.find((t) => t.conversation.customerId === target.customerId);
      const cust = state.customers.find((c) => c.id === target.customerId);
      if (!thread && cust) {
        thread = {
          conversation: {
            id: `wconv_${Date.now()}`,
            merchantId: state.merchant.id,
            customerId: cust.id,
            lastMessageAt: now,
            unreadCount: 0,
            customer: {
              id: cust.id,
              name: cust.name,
              phone: cust.phone,
              lifecycleStage: cust.lifecycleStage,
              pointsBalance: cust.pointsBalance,
              visitCount: cust.visitCount,
            },
            lastMessage: null,
          },
          messages: [],
        };
        threads.unshift(thread);
      }
      if (thread) {
        const wallets = state.creditWallets ?? defaultCreditWallets();
        const wallet = wallets.find((w) => w.channel === input.channel)!;
        if (wallet.balance < 1) {
          throw new Error(`Insufficient ${input.channel} credits`);
        }
        wallet.balance -= 1;
        remainingBalance = wallet.balance;
        state.creditWallets = wallets;

        const msg: WhatsappMessageDto = {
          id: `wm_${Date.now()}`,
          conversationId: thread.conversation.id,
          direction: "OUTBOUND",
          body: input.message,
          providerMsgId: `wamid.demo_${Date.now()}`,
          createdAt: now,
        };
        thread.messages.push(msg);
        thread.conversation.lastMessageAt = now;
        thread.conversation.lastMessage = msg;
        state.whatsappThreads = threads;
        whatsappSent = true;
      }
    }

    const next = items.map((f) =>
      f.id === id
        ? {
            ...f,
            resolutionNote: input.message,
            repliedAt: now,
            isResolved: input.markResolved,
          }
        : f
    );
    state.feedbacks = next;
    saveState(state);

    return {
      feedback: next.find((f) => f.id === id)!,
      whatsappSent,
      remainingBalance,
    };
  },

  getReferralsSummary(): ReferralSummaryDto {
    const state = loadState();
    const rules = state.referralRules ?? defaultReferralRules();
    const referrals = state.referrals ?? defaultReferrals(state.customers);
    const completed = referrals.filter((r) => r.status === "COMPLETED");
    const pending = referrals.filter((r) => r.status === "PENDING");

    const leaderMap = new Map<
      string,
      {
        customerId: string;
        name: string | null;
        phone: string;
        referralCode: string | null;
        completedCount: number;
        pointsEarned: number;
      }
    >();
    for (const r of completed) {
      const key = r.referrerPhone;
      const prev = leaderMap.get(key) ?? {
        customerId: key,
        name: r.referrerName,
        phone: r.referrerPhone,
        referralCode: r.code,
        completedCount: 0,
        pointsEarned: 0,
      };
      prev.completedCount += 1;
      prev.pointsEarned += r.rewardPoints;
      leaderMap.set(key, prev);
    }

    return {
      rules,
      stats: {
        totalReferrals: referrals.length,
        completedReferrals: completed.length,
        pendingReferrals: pending.length,
        totalPointsAwarded: completed.reduce((s, r) => s + r.rewardPoints, 0),
      },
      leaderboard: Array.from(leaderMap.values()).sort(
        (a, b) => b.completedCount - a.completedCount
      ),
      recentReferrals: referrals,
    };
  },

  updateReferralRules(input: UpdateReferralRulesInput): ReferralRulesDto {
    const state = loadState();
    const next: ReferralRulesDto = {
      ...input,
      updatedAt: new Date().toISOString(),
    };
    state.referralRules = next;
    saveState(state);
    return next;
  },

  getMembershipOverview(): MembershipOverviewDto {
    const state = loadState();
    const plans =
      state.membershipPlans ?? defaultMembershipPlans(state.merchant.id);
    const subscriptions =
      state.memberships ?? defaultMemberships(state.customers, plans);
    return {
      plans: plans.map((p) => ({
        ...p,
        activeSubscribersCount: subscriptions.filter(
          (s) => s.planId === p.id && s.status === "ACTIVE"
        ).length,
      })),
      subscriptions,
    };
  },

  createMembershipPlan(input: CreateMembershipPlanInput): MembershipPlanDto {
    const state = loadState();
    const plans =
      state.membershipPlans ?? defaultMembershipPlans(state.merchant.id);
    const created: MembershipPlanDto = {
      id: `mp_${Date.now()}`,
      merchantId: state.merchant.id,
      name: input.name,
      price: input.price,
      durationDays: input.durationDays,
      perksSummary: input.perksSummary,
      isActive: input.isActive,
      activeSubscribersCount: 0,
      createdAt: new Date().toISOString(),
    };
    state.membershipPlans = [created, ...plans];
    saveState(state);
    return created;
  },

  updateMembershipPlan(input: UpdateMembershipPlanInput): MembershipPlanDto {
    const state = loadState();
    const plans =
      state.membershipPlans ?? defaultMembershipPlans(state.merchant.id);
    const next = plans.map((p) =>
      p.id === input.id
        ? {
            ...p,
            ...(input.name !== undefined ? { name: input.name } : {}),
            ...(input.price !== undefined ? { price: input.price } : {}),
            ...(input.durationDays !== undefined
              ? { durationDays: input.durationDays }
              : {}),
            ...(input.perksSummary !== undefined
              ? { perksSummary: input.perksSummary }
              : {}),
            ...(input.isActive !== undefined
              ? { isActive: input.isActive }
              : {}),
          }
        : p
    );
    state.membershipPlans = next;
    saveState(state);
    const updated = next.find((p) => p.id === input.id);
    if (!updated) throw new Error("Plan not found");
    return updated;
  },

  enrollMembership(input: EnrollMembershipInput): CustomerMembershipDto {
    const state = loadState();
    const plans =
      state.membershipPlans ?? defaultMembershipPlans(state.merchant.id);
    const plan = plans.find((p) => p.id === input.planId);
    if (!plan) throw new Error("Plan not found");

    let customer = input.customerId
      ? state.customers.find((c) => c.id === input.customerId)
      : undefined;
    if (!customer && input.phone) {
      const phone = normalizePhone(input.phone);
      customer = state.customers.find((c) => c.phone === phone);
      if (!customer) {
        customer = this.createCustomer({
          phone,
          name: input.customerName,
        });
      }
    }
    if (!customer) throw new Error("Customer not found");

    const now = new Date();
    const expires = new Date(now);
    expires.setDate(expires.getDate() + plan.durationDays);

    const sub: CustomerMembershipDto = {
      id: `cm_${Date.now()}`,
      planId: plan.id,
      planName: plan.name,
      planPrice: plan.price,
      customerId: customer.id,
      customerName: customer.name,
      customerPhone: customer.phone,
      startsAt: now.toISOString(),
      expiresAt: expires.toISOString(),
      status: "ACTIVE",
    };

    const subs =
      state.memberships ?? defaultMemberships(state.customers, plans);
    state.memberships = [sub, ...subs];
    saveState(state);
    return sub;
  },
};
