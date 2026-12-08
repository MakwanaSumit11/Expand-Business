import {
  normalizePhone,
  type LoyaltyProgramDto,
  type LoyaltyTransactionDto,
  type PublicCheckinInput,
  type PublicRedeemInput,
  type PublicStoreSummaryDto,
  type PublicWalletDto,
} from "@reelo/shared";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:4000";

const DEMO_STORAGE_KEY = "eb_customer_microsite_v1";

function titleFromSlug(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function createDemoWallet(storeSlug: string, phone: string, name?: string): PublicWalletDto {
  const storeName = titleFromSlug(storeSlug) || "Expand Business Store";
  const normalized = normalizePhone(phone).phone;

  const store: PublicStoreSummaryDto = {
    id: `store_${storeSlug}`,
    name: storeName,
    slug: storeSlug,
    logoUrl: null,
    bannerUrl: null,
    primaryColor: "#0D9488",
    currency: "INR",
    googleReviewUrl: null,
  };

  const loyaltyProgram: LoyaltyProgramDto = {
    id: "loy_public_demo",
    merchantId: store.id,
    type: "AMOUNT_SPENT",
    cashbackMode: null,
    isActive: true,
    rulesConfig: {
      spendUnit: 100,
      pointsPerUnit: 10,
      percent: 10,
      pointsPerVisit: 25,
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
        description: "Valid on orders above ₹700",
      },
    ],
    updatedAt: new Date().toISOString(),
  };

  const transactions: LoyaltyTransactionDto[] = [
    {
      id: "ltx_welcome",
      txType: "EARN",
      pointsDelta: 180,
      cashbackDelta: 0,
      revenueImpact: 0,
      note: "Welcome & check-in loyalty balance",
      createdAt: new Date().toISOString(),
    },
  ];

  return {
    store,
    customer: {
      id: `cust_${normalized}`,
      phone: normalized,
      name: name?.trim() || "Valued Guest",
      pointsBalance: 180,
      cashbackBalance: 50,
      visitCount: 2,
      totalSpent: 1200,
      lifecycleStage: "ACTIVE",
    },
    loyaltyProgram,
    transactions,
  };
}

function loadDemoMap(): Record<string, PublicWalletDto> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as Record<string, PublicWalletDto>) : {};
  } catch {
    return {};
  }
}

function saveDemoMap(map: Record<string, PublicWalletDto>) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(map));
}

function demoKey(storeSlug: string, phone: string): string {
  return `${storeSlug}::${normalizePhone(phone).phone}`;
}

async function fetchWithFallback<T>(
  path: string,
  init: RequestInit,
  fallback: () => T
): Promise<{ data: T; isDemo: boolean }> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  try {
    const res = await fetch(`${API_BASE_URL}${path}`, { ...init, headers });
    if (res.status === 404) {
      return { data: fallback(), isDemo: true };
    }
    if (!res.ok) {
      let msg = `Request failed (${res.status})`;
      try {
        const body = (await res.json()) as { message?: string; error?: string };
        msg = body.message || body.error || msg;
      } catch {
        // Ignore
      }
      throw new Error(msg);
    }
    const data = (await res.json()) as T;
    return { data, isDemo: false };
  } catch (err) {
    if (err instanceof Error && !err.message.includes("fetch")) {
      throw err;
    }
    return { data: fallback(), isDemo: true };
  }
}

export const publicApi = {
  async getStoreInfo(storeSlug: string) {
    return fetchWithFallback<{
      store: PublicStoreSummaryDto;
      loyaltyProgram: LoyaltyProgramDto | null;
    }>(
      `/api/v1/public/${encodeURIComponent(storeSlug)}`,
      { method: "GET" },
      () => {
        const sample = createDemoWallet(storeSlug, "+919876543210");
        return {
          store: sample.store,
          loyaltyProgram: sample.loyaltyProgram,
        };
      }
    );
  },

  async checkin(storeSlug: string, input: PublicCheckinInput) {
    return fetchWithFallback<PublicWalletDto>(
      `/api/v1/public/${encodeURIComponent(storeSlug)}/checkin`,
      { method: "POST", body: JSON.stringify(input) },
      () => {
        const map = loadDemoMap();
        const key = demoKey(storeSlug, input.phone);
        const existing = map[key];
        if (existing) {
          if (input.name?.trim()) existing.customer.name = input.name.trim();
          saveDemoMap(map);
          return existing;
        }
        const created = createDemoWallet(storeSlug, input.phone, input.name);
        map[key] = created;
        saveDemoMap(map);
        return created;
      }
    );
  },

  async getWallet(storeSlug: string, phone: string) {
    return fetchWithFallback<PublicWalletDto>(
      `/api/v1/public/${encodeURIComponent(storeSlug)}/wallet?phone=${encodeURIComponent(
        phone
      )}`,
      { method: "GET" },
      () => {
        const map = loadDemoMap();
        const key = demoKey(storeSlug, phone);
        if (map[key]) return map[key];
        const created = createDemoWallet(storeSlug, phone);
        map[key] = created;
        saveDemoMap(map);
        return created;
      }
    );
  },

  async redeem(storeSlug: string, input: PublicRedeemInput) {
    return fetchWithFallback<PublicWalletDto>(
      `/api/v1/public/${encodeURIComponent(storeSlug)}/redeem`,
      { method: "POST", body: JSON.stringify(input) },
      () => {
        const map = loadDemoMap();
        const key = demoKey(storeSlug, input.phone);
        const wallet = map[key] ?? createDemoWallet(storeSlug, input.phone);

        if (input.rewardId) {
          const reward = wallet.loyaltyProgram?.rewardsCatalog.find(
            (r) => r.id === input.rewardId
          );
          if (!reward) throw new Error("Reward not found");
          if (wallet.customer.pointsBalance < reward.pointsCost) {
            throw new Error(
              `Need ${reward.pointsCost - wallet.customer.pointsBalance} more points`
            );
          }
          wallet.customer.pointsBalance -= reward.pointsCost;
          wallet.transactions.unshift({
            id: `ltx_${Date.now()}`,
            txType: "REDEEM",
            pointsDelta: -reward.pointsCost,
            cashbackDelta: 0,
            revenueImpact: 0,
            note: `Redeemed: ${reward.title}`,
            createdAt: new Date().toISOString(),
          });
        } else if (input.cashbackAmount) {
          if (wallet.customer.cashbackBalance < input.cashbackAmount) {
            throw new Error("Insufficient cashback balance");
          }
          wallet.customer.cashbackBalance = Number(
            (wallet.customer.cashbackBalance - input.cashbackAmount).toFixed(2)
          );
          wallet.transactions.unshift({
            id: `ltx_${Date.now()}`,
            txType: "CASHBACK_REDEEM",
            pointsDelta: 0,
            cashbackDelta: -input.cashbackAmount,
            revenueImpact: 0,
            note: `Redeemed cashback (${wallet.store.currency} ${input.cashbackAmount})`,
            createdAt: new Date().toISOString(),
          });
        }

        map[key] = wallet;
        saveDemoMap(map);
        return wallet;
      }
    );
  },
};
