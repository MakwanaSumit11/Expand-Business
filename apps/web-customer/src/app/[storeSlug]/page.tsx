"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Gift,
  MessageSquareHeart,
  Phone,
  Sparkles,
  User,
  UserPlus,
} from "lucide-react";
import {
  PublicCheckinSchema,
  type LoyaltyProgramDto,
  type PublicStoreSummaryDto,
} from "@business-expand/shared";
import { publicApi } from "@/lib/public-api";

function getOfferSummary(
  program: LoyaltyProgramDto | null,
  currency: string
): string {
  if (!program || !program.isActive) {
    return "Check in with your mobile number to view your member perks.";
  }
  if (program.type === "CASHBACK") {
    if (
      program.cashbackMode === "LIFETIME_SPENT" &&
      program.rulesConfig.tiers?.length
    ) {
      const topPct = Math.max(...program.rulesConfig.tiers.map((t) => t.percent));
      return `Unlock up to ${topPct}% cashback as your lifetime spend grows.`;
    }
    return `Earn ${program.rulesConfig.percent ?? 10}% instant cashback on every bill.`;
  }
  if (program.type === "VISIT_MADE") {
    return `Earn ${program.rulesConfig.pointsPerVisit ?? 25} points every time you visit.`;
  }
  return `Earn ${program.rulesConfig.pointsPerUnit ?? 10} pts for every ${currency} ${
    program.rulesConfig.spendUnit ?? 100
  } spent.`;
}

export default function StoreCheckinPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = use(params);
  const router = useRouter();

  const [store, setStore] = useState<PublicStoreSummaryDto | null>(null);
  const [program, setProgram] = useState<LoyaltyProgramDto | null>(null);
  const [phone, setPhone] = useState("");
  const [name, setName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void publicApi
      .getStoreInfo(storeSlug)
      .then((res) => {
        setStore(res.data.store);
        setProgram(res.data.loyaltyProgram);
      })
      .catch((err) => {
        setError(
          err instanceof Error ? err.message : "Could not load store details."
        );
      });
  }, [storeSlug]);

  const primaryColor = store?.primaryColor || "#0D9488";
  const storeName = store?.name || storeSlug.replace(/-/g, " ");
  const currency = store?.currency || "INR";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const qrShortCode =
      typeof window !== "undefined"
        ? new URLSearchParams(window.location.search).get("qr") || undefined
        : undefined;

    const parsed = PublicCheckinSchema.safeParse({
      phone,
      name: name.trim() || undefined,
      qrShortCode,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid mobile number.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await publicApi.checkin(storeSlug, parsed.data);
      router.push(
        `/${encodeURIComponent(storeSlug)}/wallet?phone=${encodeURIComponent(
          res.data.customer.phone
        )}`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not check in.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col justify-between px-4 py-6">
      <div className="space-y-5">
        {/* Branded Hero Card */}
        <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
          <div
            className="px-6 pt-8 pb-10 text-white"
            style={{ backgroundColor: primaryColor }}
          >
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-2xl bg-white/20 text-base font-bold">
                {store?.logoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={store.logoUrl}
                    alt={storeName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  storeName.slice(0, 2).toUpperCase()
                )}
              </div>
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
                  Loyalty Check-In
                </p>
                <h1 className="text-xl font-bold leading-tight">{storeName}</h1>
              </div>
            </div>

            <div className="mt-5 flex items-start gap-2 rounded-2xl bg-white/15 p-3.5 text-xs leading-relaxed text-white">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{getOfferSummary(program, currency)}</span>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="-mt-4 space-y-4 rounded-t-3xl bg-white p-6">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Enter your mobile number
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Check your points, cashback, and unlockable rewards.
              </p>
            </div>

            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                {error}
              </div>
            )}

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Mobile Number *
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Your Name (Optional)
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="First time? Tell us your name"
                  className="w-full rounded-xl border border-slate-300 py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95 disabled:opacity-60"
              style={{ backgroundColor: primaryColor }}
            >
              <Gift className="h-4 w-4" />
              {submitting ? "Checking in..." : "View My Rewards Wallet"}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>
        </div>

        {/* Quick Microsite Actions */}
        <div className="grid grid-cols-2 gap-3">
          <Link
            href={`/${encodeURIComponent(storeSlug)}/feedback`}
            className="flex items-center gap-2.5 rounded-2xl bg-white p-3.5 text-xs font-semibold text-slate-700 shadow-xs ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <MessageSquareHeart className="h-4 w-4 text-amber-500" />
            <span>Share Feedback</span>
          </Link>
          <Link
            href={`/${encodeURIComponent(storeSlug)}/refer`}
            className="flex items-center gap-2.5 rounded-2xl bg-white p-3.5 text-xs font-semibold text-slate-700 shadow-xs ring-1 ring-slate-200 hover:bg-slate-50"
          >
            <UserPlus className="h-4 w-4 text-violet-600" />
            <span>Refer a Friend</span>
          </Link>
        </div>
      </div>

      <p className="pt-8 text-center text-[11px] text-slate-400">
        Powered by <span className="font-semibold text-slate-500">Expand Business</span>
      </p>
    </main>
  );
}
