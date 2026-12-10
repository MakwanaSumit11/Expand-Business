import type {
  ClaimReferralInput,
  ClaimReferralResponseDto,
  LoyaltyProgramDto,
  LoyaltyTransactionDto,
  PublicCheckinInput,
  PublicFeedbackResponseDto,
  PublicRedeemInput,
  PublicReferralInfoDto,
  PublicStoreSummaryDto,
  PublicWalletDto,
  SubmitFeedbackInput,
} from "@business-expand/shared";

export function getPublicApiBaseUrl(): string {
  const configured = (
    process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000"
  ).replace(/\/$/, "");

  if (typeof window === "undefined") {
    return configured;
  }

  const host = window.location.hostname;
  if (!host || host === "localhost" || host === "127.0.0.1") {
    return configured;
  }

  try {
    const parsed = new URL(configured);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      parsed.hostname = host;
      return parsed.toString().replace(/\/$/, "");
    }
  } catch {
    // Fallback to configured URL
  }
  return configured;
}

export class PublicApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

interface BackendPublicWalletPayload {
  store?: PublicStoreSummaryDto;
  merchant?: PublicStoreSummaryDto & { loyaltyProgram?: LoyaltyProgramDto | null };
  customer: PublicWalletDto["customer"] & {
    loyaltyTransactions?: LoyaltyTransactionDto[];
  };
  loyaltyProgram?: LoyaltyProgramDto | null;
  transactions?: LoyaltyTransactionDto[];
}

function normalizePublicWallet(payload: BackendPublicWalletPayload): PublicWalletDto {
  const merchantOrStore = payload.store ?? payload.merchant;
  if (!merchantOrStore) {
    throw new Error("Store details missing from server response");
  }
  const store: PublicStoreSummaryDto = {
    id: merchantOrStore.id,
    name: merchantOrStore.name,
    slug: merchantOrStore.slug,
    logoUrl: merchantOrStore.logoUrl,
    bannerUrl: merchantOrStore.bannerUrl,
    primaryColor: merchantOrStore.primaryColor,
    currency: merchantOrStore.currency,
    googleReviewUrl: merchantOrStore.googleReviewUrl,
  };
  const loyaltyProgram =
    payload.loyaltyProgram !== undefined
      ? payload.loyaltyProgram
      : (payload.merchant?.loyaltyProgram ?? null);
  const transactions =
    payload.transactions ?? payload.customer.loyaltyTransactions ?? [];

  return {
    store,
    customer: {
      id: payload.customer.id,
      phone: payload.customer.phone,
      name: payload.customer.name,
      pointsBalance: payload.customer.pointsBalance,
      cashbackBalance: payload.customer.cashbackBalance,
      visitCount: payload.customer.visitCount,
      totalSpent: payload.customer.totalSpent,
      lifecycleStage: payload.customer.lifecycleStage,
    },
    loyaltyProgram,
    transactions,
  };
}

async function fetchPublic<T>(path: string, init: RequestInit): Promise<{ data: T }> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const res = await fetch(`${getPublicApiBaseUrl()}${path}`, {
    ...init,
    headers,
    cache: "no-store",
  });

  if (!res.ok) {
    let msg = `Request failed (${res.status})`;
    try {
      const body = (await res.json()) as { message?: string; error?: string };
      msg = body.message || body.error || msg;
    } catch {
      // Ignore JSON parse error
    }
    throw new PublicApiError(msg, res.status);
  }

  const data = (await res.json()) as T;
  return { data };
}

export const publicApi = {
  async getStoreInfo(storeSlug: string) {
    const res = await fetchPublic<
      | { store: PublicStoreSummaryDto; loyaltyProgram: LoyaltyProgramDto | null }
      | { merchant: PublicStoreSummaryDto & { loyaltyProgram: LoyaltyProgramDto | null } }
    >(`/api/v1/public/${encodeURIComponent(storeSlug)}`, { method: "GET" });

    if ("merchant" in res.data) {
      return {
        data: {
          store: res.data.merchant,
          loyaltyProgram: res.data.merchant.loyaltyProgram ?? null,
        },
      };
    }
    return { data: res.data };
  },

  async checkin(storeSlug: string, input: PublicCheckinInput) {
    const res = await fetchPublic<BackendPublicWalletPayload>(
      `/api/v1/public/${encodeURIComponent(storeSlug)}/checkin`,
      { method: "POST", body: JSON.stringify(input) }
    );
    return { data: normalizePublicWallet(res.data) };
  },

  async getWallet(storeSlug: string, phone: string) {
    const res = await fetchPublic<BackendPublicWalletPayload>(
      `/api/v1/public/${encodeURIComponent(storeSlug)}/wallet?phone=${encodeURIComponent(
        phone
      )}`,
      { method: "GET" }
    );
    return { data: normalizePublicWallet(res.data) };
  },

  async redeem(storeSlug: string, input: PublicRedeemInput) {
    const res = await fetchPublic<BackendPublicWalletPayload>(
      `/api/v1/public/${encodeURIComponent(storeSlug)}/redeem`,
      { method: "POST", body: JSON.stringify(input) }
    );
    return { data: normalizePublicWallet(res.data) };
  },

  async submitFeedback(storeSlug: string, input: SubmitFeedbackInput) {
    const res = await fetchPublic<PublicFeedbackResponseDto>(
      `/api/v1/public/${encodeURIComponent(storeSlug)}/feedback`,
      { method: "POST", body: JSON.stringify(input) }
    );
    return res;
  },

  async getReferralInfo(storeSlug: string, phone?: string) {
    const qs = phone ? `?phone=${encodeURIComponent(phone)}` : "";
    const res = await fetchPublic<PublicReferralInfoDto>(
      `/api/v1/public/${encodeURIComponent(storeSlug)}/refer${qs}`,
      { method: "GET" }
    );
    return res;
  },

  async claimReferral(storeSlug: string, input: ClaimReferralInput) {
    const res = await fetchPublic<ClaimReferralResponseDto>(
      `/api/v1/public/${encodeURIComponent(storeSlug)}/refer/claim`,
      { method: "POST", body: JSON.stringify(input) }
    );
    return res;
  },
};
