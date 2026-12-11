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
  CreateRazorpayCreditOrderInput,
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
  MembershipOverviewDto,
  MembershipPlanDto,
  MerchantDto,
  OrderDto,
  PaginatedCustomersDto,
  QrCodeDto,
  RazorpayCreditOrderDto,
  RecordOrderInput,
  RedeemLoyaltyInput,
  RedeemLoyaltyResultDto,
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
  VerifyRazorpayCreditPaymentDto,
  VerifyRazorpayCreditPaymentInput,
  WhatsappConversationDto,
  WhatsappMessageDto,
} from "@business-expand/shared";
import { demoStore } from "./demo-store";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:4000";

const TOKEN_STORAGE_KEY = "eb_auth_token";
const TOKEN_COOKIE_NAME = "eb_token";

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getAuthToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setAuthToken(token: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  document.cookie = `${TOKEN_COOKIE_NAME}=${encodeURIComponent(token)}; path=/; max-age=${60 * 60 * 24 * 7}; SameSite=Lax`;
}

export function clearAuthToken() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  document.cookie = `${TOKEN_COOKIE_NAME}=; path=/; max-age=0; SameSite=Lax`;
}

type FallbackTrigger = () => void;
let onFallbackCallback: FallbackTrigger | null = null;

export function registerDemoFallbackListener(cb: FallbackTrigger) {
  onFallbackCallback = cb;
}

async function requestWithFallback<T>(
  path: string,
  init: RequestInit,
  fallback: () => T
): Promise<{ data: T; isDemo: boolean }> {
  const token = getAuthToken();
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, {
      ...init,
      headers,
    });

    if (res.status === 404) {
      onFallbackCallback?.();
      return { data: fallback(), isDemo: true };
    }

    if (!res.ok) {
      let message = `Request failed (${res.status})`;
      try {
        const body = (await res.json()) as { message?: string; error?: string };
        message = body.message || body.error || message;
      } catch {
        // Ignore JSON parse failure
      }
      throw new ApiError(message, res.status);
    }

    const data = (await res.json()) as T;
    return { data, isDemo: false };
  } catch (err) {
    if (err instanceof ApiError) throw err;
    onFallbackCallback?.();
    return { data: fallback(), isDemo: true };
  }
}

export const apiClient = {
  async login(input: LoginInput) {
    const result = await requestWithFallback<AuthResponseDto>(
      "/api/v1/auth/login",
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.login(input)
    );
    setAuthToken(result.data.token);
    return result;
  },

  async register(input: RegisterInput) {
    const result = await requestWithFallback<AuthResponseDto>(
      "/api/v1/auth/register",
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.register(input)
    );
    setAuthToken(result.data.token);
    return result;
  },

  async getMe() {
    return requestWithFallback<{ user: AuthUserDto; merchant: MerchantDto }>(
      "/api/v1/auth/me",
      { method: "GET" },
      () => demoStore.me()
    );
  },

  async updateProfile(input: UpdateProfileInput) {
    return requestWithFallback<AuthUserDto>(
      "/api/v1/auth/me",
      { method: "PUT", body: JSON.stringify(input) },
      () => demoStore.updateProfile(input)
    );
  },

  async resendVerification() {
    return requestWithFallback<{ sent: boolean; message?: string }>(
      "/api/v1/auth/resend-verification",
      { method: "POST" },
      () => demoStore.resendVerification()
    );
  },

  async getMerchant() {
    return requestWithFallback<MerchantDto>(
      "/api/v1/merchants/me",
      { method: "GET" },
      () => demoStore.getMerchant()
    );
  },

  async updateMerchant(input: UpdateMerchantInput) {
    return requestWithFallback<MerchantDto>(
      "/api/v1/merchants/me",
      { method: "PUT", body: JSON.stringify(input) },
      () => demoStore.updateMerchant(input)
    );
  },

  async updateBusinessHours(input: UpdateBusinessHoursInput) {
    return requestWithFallback<BusinessHoursItemDto[]>(
      "/api/v1/merchants/business-hours",
      { method: "PUT", body: JSON.stringify(input) },
      () => demoStore.updateBusinessHours(input)
    );
  },

  async listCustomers(filter: Partial<CustomerFilterInput>) {
    const params = new URLSearchParams();
    if (filter.search) params.set("search", filter.search);
    if (filter.lifecycleStage) params.set("lifecycleStage", filter.lifecycleStage);
    if (filter.page) params.set("page", String(filter.page));
    if (filter.limit) params.set("limit", String(filter.limit));

    const query = params.toString();
    return requestWithFallback<PaginatedCustomersDto>(
      `/api/v1/customers${query ? `?${query}` : ""}`,
      { method: "GET" },
      () => demoStore.listCustomers(filter)
    );
  },

  async getCustomer(id: string) {
    return requestWithFallback<CustomerDetailDto | null>(
      `/api/v1/customers/${encodeURIComponent(id)}`,
      { method: "GET" },
      () => demoStore.getCustomer(id)
    );
  },

  async createCustomer(input: CreateCustomerInput) {
    return requestWithFallback<CustomerDetailDto>(
      "/api/v1/customers",
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.createCustomer(input)
    );
  },

  async recordOrder(input: RecordOrderInput) {
    return requestWithFallback<{ customer: CustomerDetailDto; order: OrderDto }>(
      "/api/v1/orders",
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.recordOrder(input)
    );
  },

  async importCustomersCsv(input: ImportCustomersCsvInput) {
    return requestWithFallback<CsvImportResultDto>(
      "/api/v1/customers/import-csv",
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.importCsv(input)
    );
  },

  async getLoyaltyPrograms() {
    const res = await requestWithFallback<
      | LoyaltyProgramDto
      | { program: LoyaltyProgramDto | null; programs?: LoyaltyProgramDto[] }
      | null
    >(
      "/api/v1/loyalty",
      { method: "GET" },
      () => demoStore.getLoyalty()
    );
    if (res.data && typeof res.data === "object" && "programs" in res.data) {
      return {
        data: {
          program: res.data.program ?? null,
          programs: res.data.programs ?? (res.data.program ? [res.data.program] : []),
        },
        isDemo: res.isDemo,
      };
    }
    const single =
      res.data && typeof res.data === "object" && "program" in res.data
        ? res.data.program
        : res.data;
    return {
      data: {
        program: single?.isActive ? single : null,
        programs: single ? [single] : [],
      },
      isDemo: res.isDemo,
    };
  },

  async getLoyaltyProgram() {
    const res = await this.getLoyaltyPrograms();
    return { data: res.data.program, isDemo: res.isDemo };
  },

  async saveLoyaltyProgram(input: UpsertLoyaltyProgramInput) {
    const res = await requestWithFallback<
      LoyaltyProgramDto | { program: LoyaltyProgramDto }
    >(
      "/api/v1/loyalty",
      { method: "PUT", body: JSON.stringify(input) },
      () => demoStore.saveLoyalty(input)
    );
    const program =
      res.data && typeof res.data === "object" && "program" in res.data
        ? res.data.program
        : res.data;
    return { data: program, isDemo: res.isDemo };
  },

  async redeemLoyalty(input: RedeemLoyaltyInput) {
    return requestWithFallback<RedeemLoyaltyResultDto>(
      "/api/v1/loyalty/redeem",
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.redeemLoyalty(input)
    );
  },

  async listQrCodes() {
    const res = await requestWithFallback<
      QrCodeDto[] | { items: QrCodeDto[]; lanIp?: string | null }
    >(
      "/api/v1/qr-codes",
      { method: "GET" },
      () => demoStore.listQrCodes()
    );
    const items = Array.isArray(res.data) ? res.data : (res.data?.items ?? []);
    const lanIp =
      !Array.isArray(res.data) && res.data && "lanIp" in res.data
        ? (res.data.lanIp ?? null)
        : null;
    return { data: items, lanIp, isDemo: res.isDemo };
  },

  async createQrCode(input: CreateQrCodeInput) {
    const res = await requestWithFallback<QrCodeDto | { qrCode: QrCodeDto }>(
      "/api/v1/qr-codes",
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.createQrCode(input)
    );
    const qrCode =
      res.data && typeof res.data === "object" && "qrCode" in res.data
        ? res.data.qrCode
        : res.data;
    return { data: qrCode, isDemo: res.isDemo };
  },

  async deleteQrCode(id: string) {
    return requestWithFallback<{ deleted: boolean }>(
      `/api/v1/qr-codes/${encodeURIComponent(id)}`,
      { method: "DELETE" },
      () => demoStore.deleteQrCode(id)
    );
  },

  async getAnalyticsHighlights(day: AnalyticsDayDto) {
    return requestWithFallback<DashboardHighlightsDto>(
      `/api/v1/analytics/highlights?day=${day}`,
      { method: "GET" },
      () => demoStore.getHighlights(day)
    );
  },

  async getAnalyticsTrends(weeks = 12) {
    return requestWithFallback<DashboardTrendsDto>(
      `/api/v1/analytics/trends?weeks=${weeks}`,
      { method: "GET" },
      () => demoStore.getTrends(weeks)
    );
  },

  async getAnalyticsBenchmarks() {
    return requestWithFallback<DashboardBenchmarksDto>(
      "/api/v1/analytics/benchmarks",
      { method: "GET" },
      () => demoStore.getBenchmarks()
    );
  },

  async sendEmailReport() {
    return requestWithFallback<EmailReportResponseDto>(
      "/api/v1/analytics/email-report",
      { method: "POST" },
      () => demoStore.sendEmailReport()
    );
  },

  async listSmartInsights(refresh = false) {
    const res = await requestWithFallback<
      SmartInsightDto[] | { items: SmartInsightDto[] }
    >(
      `/api/v1/smart-insights${refresh ? "?refresh=1" : ""}`,
      { method: "GET" },
      () => demoStore.listSmartInsights()
    );
    const items = Array.isArray(res.data) ? res.data : (res.data?.items ?? []);
    return { data: items, isDemo: res.isDemo };
  },

  async dismissSmartInsight(id: string) {
    return requestWithFallback<{ id: string; isDismissed: boolean }>(
      `/api/v1/smart-insights/${encodeURIComponent(id)}/dismiss`,
      { method: "POST" },
      () => demoStore.dismissSmartInsight(id)
    );
  },

  async getCredits() {
    return requestWithFallback<CreditsSummaryDto>(
      "/api/v1/credits",
      { method: "GET" },
      () => demoStore.getCredits()
    );
  },

  async refillCredits(input: RefillCreditsInput) {
    return requestWithFallback<{ wallet: CreditWalletDto; balance: number }>(
      "/api/v1/credits/refill",
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.refillCredits(input)
    );
  },

  async createRazorpayCreditOrder(input: CreateRazorpayCreditOrderInput) {
    return requestWithFallback<RazorpayCreditOrderDto>(
      "/api/v1/credits/razorpay/order",
      { method: "POST", body: JSON.stringify(input) },
      () => {
        throw new ApiError(
          "Razorpay checkout requires a live backend session. Sign in with a merchant account.",
          400
        );
      }
    );
  },

  async verifyRazorpayCreditPayment(input: VerifyRazorpayCreditPaymentInput) {
    return requestWithFallback<VerifyRazorpayCreditPaymentDto>(
      "/api/v1/credits/razorpay/verify",
      { method: "POST", body: JSON.stringify(input) },
      () => {
        throw new ApiError(
          "Razorpay verification requires a live backend session.",
          400
        );
      }
    );
  },

  async updateAutoRefill(input: AutoRefillSettingsInput) {
    return requestWithFallback<{ wallet: CreditWalletDto }>(
      "/api/v1/credits/auto-refill",
      { method: "PUT", body: JSON.stringify(input) },
      () => demoStore.updateAutoRefill(input)
    );
  },

  async listCampaigns() {
    const res = await requestWithFallback<
      CampaignDto[] | { items: CampaignDto[] }
    >(
      "/api/v1/campaigns",
      { method: "GET" },
      () => demoStore.listCampaigns()
    );
    const items = Array.isArray(res.data) ? res.data : (res.data?.items ?? []);
    return { data: items, isDemo: res.isDemo };
  },

  async previewCampaignAudience(
    channel: CreditChannelDto,
    segmentFilter: CampaignSegmentFilterInput
  ) {
    return requestWithFallback<AudiencePreviewDto>(
      "/api/v1/campaigns/audience-preview",
      {
        method: "POST",
        body: JSON.stringify({ channel, segmentFilter }),
      },
      () => demoStore.previewAudience(channel, segmentFilter)
    );
  },

  async createCampaign(input: CreateCampaignInput) {
    return requestWithFallback<{
      campaign: CampaignDto;
      queuedCount: number;
      remainingBalance?: number;
    }>(
      "/api/v1/campaigns",
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.createCampaign(input)
    );
  },

  async listAutoCampaigns() {
    return requestWithFallback<{
      items: AutoCampaignDto[];
      activeCount: number;
      totalCount: number;
    }>(
      "/api/v1/auto-campaigns",
      { method: "GET" },
      () => demoStore.listAutoCampaigns()
    );
  },

  async createAutoCampaign(input: CreateAutoCampaignInput) {
    return requestWithFallback<{
      autoCampaign: AutoCampaignDto;
      activeCount: number;
    }>(
      "/api/v1/auto-campaigns",
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.createAutoCampaign(input)
    );
  },

  async updateAutoCampaign(input: UpdateAutoCampaignInput) {
    return requestWithFallback<{
      autoCampaign: AutoCampaignDto;
      activeCount: number;
    }>(
      "/api/v1/auto-campaigns",
      { method: "PUT", body: JSON.stringify(input) },
      () => demoStore.updateAutoCampaign(input)
    );
  },

  async deleteAutoCampaign(id: string) {
    return requestWithFallback<{ deletedId: string; activeCount: number }>(
      `/api/v1/auto-campaigns/${encodeURIComponent(id)}`,
      { method: "DELETE" },
      () => demoStore.deleteAutoCampaign(id)
    );
  },

  async listWhatsappConversations() {
    const res = await requestWithFallback<
      WhatsappConversationDto[] | { items: WhatsappConversationDto[] }
    >(
      "/api/v1/whatsapp-chat/conversations",
      { method: "GET" },
      () => demoStore.listWhatsappConversations()
    );
    const items = Array.isArray(res.data) ? res.data : (res.data?.items ?? []);
    return { data: items, isDemo: res.isDemo };
  },

  async getWhatsappMessages(conversationId: string) {
    return requestWithFallback<{
      conversation: WhatsappConversationDto;
      messages: WhatsappMessageDto[];
      hasOpen24hWindow?: boolean;
    }>(
      `/api/v1/whatsapp-chat/conversations/${encodeURIComponent(
        conversationId
      )}/messages`,
      { method: "GET" },
      () => demoStore.getWhatsappMessages(conversationId)
    );
  },

  async listWhatsappTemplates() {
    return requestWithFallback<{
      items: Array<{ name: string; category?: string; language?: string }>;
      defaultTemplate: string | null;
    }>(
      "/api/v1/whatsapp-chat/templates",
      { method: "GET" },
      () => ({ items: [], defaultTemplate: null })
    );
  },

  async startWhatsappConversation(customerId: string) {
    return requestWithFallback<WhatsappConversationDto>(
      "/api/v1/whatsapp-chat/conversations",
      { method: "POST", body: JSON.stringify({ customerId }) },
      () => {
        const convs = demoStore.listWhatsappConversations();
        const found = convs.find((c) => c.customer.id === customerId);
        if (found) return found;
        return convs[0]!;
      }
    );
  },

  async sendWhatsappMessage(
    conversationId: string,
    input: SendWhatsappMessageInput
  ) {
    return requestWithFallback<{
      message: WhatsappMessageDto;
      remainingBalance: number;
    }>(
      `/api/v1/whatsapp-chat/conversations/${encodeURIComponent(
        conversationId
      )}/send`,
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.sendWhatsappMessage(conversationId, input)
    );
  },

  async getFeedbackSummary() {
    return requestWithFallback<FeedbackSummaryDto>(
      "/api/v1/feedback",
      { method: "GET" },
      () => demoStore.getFeedbackSummary()
    );
  },

  async resolveFeedback(
    id: string,
    isResolved: boolean,
    resolutionNote?: string | null
  ) {
    return requestWithFallback<FeedbackItemDto | { feedback: FeedbackItemDto }>(
      `/api/v1/feedback/${encodeURIComponent(id)}/resolve`,
      {
        method: "PATCH",
        body: JSON.stringify({
          isResolved,
          ...(resolutionNote !== undefined ? { resolutionNote } : {}),
        }),
      },
      () => demoStore.resolveFeedback(id, isResolved, resolutionNote)
    ).then((res) => ({
      data: "feedback" in res.data ? res.data.feedback : res.data,
      isDemo: res.isDemo,
    }));
  },

  async replyFeedback(id: string, input: ReplyFeedbackInput) {
    return requestWithFallback<{
      feedback: FeedbackItemDto;
      whatsappSent: boolean;
      remainingBalance?: number;
    }>(
      `/api/v1/feedback/${encodeURIComponent(id)}/reply`,
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.replyFeedback(id, input)
    );
  },

  async getReferralsSummary() {
    return requestWithFallback<ReferralSummaryDto>(
      "/api/v1/referrals",
      { method: "GET" },
      () => demoStore.getReferralsSummary()
    );
  },

  async updateReferralRules(input: UpdateReferralRulesInput) {
    return requestWithFallback<ReferralRulesDto | { rules: ReferralRulesDto }>(
      "/api/v1/referrals",
      { method: "PUT", body: JSON.stringify(input) },
      () => demoStore.updateReferralRules(input)
    ).then((res) => ({
      data: "rules" in res.data ? res.data.rules : res.data,
      isDemo: res.isDemo,
    }));
  },

  async getMembershipOverview() {
    return requestWithFallback<MembershipOverviewDto>(
      "/api/v1/membership/plans",
      { method: "GET" },
      () => demoStore.getMembershipOverview()
    );
  },

  async createMembershipPlan(input: CreateMembershipPlanInput) {
    return requestWithFallback<MembershipPlanDto | { plan: MembershipPlanDto }>(
      "/api/v1/membership/plans",
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.createMembershipPlan(input)
    ).then((res) => ({
      data: "plan" in res.data ? res.data.plan : res.data,
      isDemo: res.isDemo,
    }));
  },

  async updateMembershipPlan(input: UpdateMembershipPlanInput) {
    return requestWithFallback<MembershipPlanDto | { plan: MembershipPlanDto }>(
      "/api/v1/membership/plans",
      { method: "PUT", body: JSON.stringify(input) },
      () => demoStore.updateMembershipPlan(input)
    ).then((res) => ({
      data: "plan" in res.data ? res.data.plan : res.data,
      isDemo: res.isDemo,
    }));
  },

  async enrollMembership(input: EnrollMembershipInput) {
    return requestWithFallback<
      CustomerMembershipDto | { subscription: CustomerMembershipDto }
    >(
      "/api/v1/membership/enroll",
      { method: "POST", body: JSON.stringify(input) },
      () => demoStore.enrollMembership(input)
    ).then((res) => ({
      data: "subscription" in res.data ? res.data.subscription : res.data,
      isDemo: res.isDemo,
    }));
  },
};
