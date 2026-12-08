"use client";

import { Suspense, use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  CheckCircle2,
  Gift,
  History,
  Sparkles,
  Store,
} from "lucide-react";
import type { PublicWalletDto } from "@business-expand/shared";
import { publicApi } from "@/lib/public-api";

function WalletContent({ storeSlug }: { storeSlug: string }) {
  const searchParams = useSearchParams();
  const phone = searchParams.get("phone") || "";

  const [wallet, setWallet] = useState<PublicWalletDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [redeemingId, setRedeemingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const loadWallet = useCallback(async () => {
    if (!phone) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await publicApi.getWallet(storeSlug, phone);
      setWallet(res.data);
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not load wallet.",
      });
    } finally {
      setLoading(false);
    }
  }, [phone, storeSlug]);

  useEffect(() => {
    void loadWallet();
  }, [loadWallet]);

  async function handleRedeemReward(rewardId: string, title: string) {
    if (!phone) return;
    setFeedback(null);
    setRedeemingId(rewardId);
    try {
      const res = await publicApi.redeem(storeSlug, { phone, rewardId });
      setWallet(res.data);
      setFeedback({
        type: "success",
        text: `Unlocked "${title}"! Show this screen at the billing counter.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not redeem reward.",
      });
    } finally {
      setRedeemingId(null);
    }
  }

  async function handleRedeemCashback() {
    if (!phone || !wallet || wallet.customer.cashbackBalance <= 0) return;
    setFeedback(null);
    setRedeemingId("cashback");
    try {
      const amount = wallet.customer.cashbackBalance;
      const res = await publicApi.redeem(storeSlug, {
        phone,
        cashbackAmount: amount,
      });
      setWallet(res.data);
      setFeedback({
        type: "success",
        text: `Applied ${wallet.store.currency} ${amount} cashback! Show this screen to the cashier.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not redeem cashback.",
      });
    } finally {
      setRedeemingId(null);
    }
  }

  if (!phone) {
    return (
      <main className="p-6">
        <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200">
          <Store className="mx-auto h-8 w-8 text-teal-600" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">
            Check In to Open Your Wallet
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            Enter your phone number to view your points and rewards.
          </p>
          <Link
            href={`/${encodeURIComponent(storeSlug)}`}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white"
          >
            Go to Check-in
          </Link>
        </div>
      </main>
    );
  }

  if (loading) {
    return (
      <main className="space-y-4 p-5">
        <div className="h-44 animate-pulse rounded-3xl bg-slate-200" />
        <div className="h-40 animate-pulse rounded-3xl bg-slate-200" />
      </main>
    );
  }

  if (!wallet) {
    return (
      <main className="p-6">
        <div className="rounded-3xl bg-white p-6 text-center shadow-sm ring-1 ring-slate-200">
          <Store className="mx-auto h-8 w-8 text-rose-500" />
          <h1 className="mt-3 text-lg font-bold text-slate-900">
            Wallet Unavailable
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {feedback?.text || "We could not load your loyalty wallet."}
          </p>
          <Link
            href={`/${encodeURIComponent(storeSlug)}`}
            className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white"
          >
            Back to Check-in
          </Link>
        </div>
      </main>
    );
  }

  const { store, customer, loyaltyProgram, transactions } = wallet;
  const primaryColor = store.primaryColor || "#0D9488";
  const rewards = loyaltyProgram?.rewardsCatalog ?? [];

  return (
    <main className="flex min-h-screen flex-col justify-between px-4 py-6">
      <div className="space-y-5">
        <div className="flex items-center justify-between">
          <Link
            href={`/${encodeURIComponent(storeSlug)}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="h-4 w-4" />
            Switch Number
          </Link>
          <span className="rounded-full bg-white px-2.5 py-1 font-mono text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
            {customer.phone}
          </span>
        </div>

        {/* Branded Digital Loyalty Card */}
        <div
          className="rounded-3xl p-6 text-white shadow-lg"
          style={{ backgroundColor: primaryColor }}
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-white/80">
                {store.name}
              </p>
              <h1 className="mt-1 text-lg font-bold">
                {customer.name || "Loyalty Member"}
              </h1>
            </div>
            <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[11px] font-semibold">
              {customer.visitCount} {customer.visitCount === 1 ? "Visit" : "Visits"}
            </span>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-white/15 p-4 backdrop-blur-xs">
            <div>
              <p className="text-[11px] uppercase tracking-wide text-white/75">
                Points Balance
              </p>
              <p className="mt-0.5 text-2xl font-bold">
                {customer.pointsBalance} <span className="text-xs font-medium">PTS</span>
              </p>
            </div>
            <div>
              <p className="text-[11px] uppercase tracking-wide text-white/75">
                Cashback Wallet
              </p>
              <p className="mt-0.5 text-2xl font-bold">
                {store.currency} {customer.cashbackBalance}
              </p>
            </div>
          </div>

          {customer.cashbackBalance > 0 && (
            <button
              type="button"
              disabled={redeemingId === "cashback"}
              onClick={() => void handleRedeemCashback()}
              className="mt-4 flex w-full items-center justify-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-xs font-bold text-slate-900 shadow-xs hover:bg-slate-50 disabled:opacity-60"
            >
              <Sparkles className="h-3.5 w-3.5 text-teal-600" />
              {redeemingId === "cashback"
                ? "Applying..."
                : `Redeem ${store.currency} ${customer.cashbackBalance} Cashback`}
            </button>
          )}
        </div>

        {feedback && (
          <div
            className={`flex items-start gap-2 rounded-2xl border px-4 py-3 text-xs font-medium ${
              feedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {feedback.type === "success" && (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        {/* Rewards Catalog */}
        <section className="rounded-3xl bg-white p-5 shadow-xs ring-1 ring-slate-200 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Gift className="h-4 w-4 text-teal-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Available Rewards
              </h2>
            </div>
            <span className="text-[11px] text-slate-500">
              {rewards.length} perks
            </span>
          </div>

          {rewards.length === 0 ? (
            <p className="rounded-2xl bg-slate-50 p-4 text-center text-xs text-slate-500">
              Rewards catalog is coming soon for this store.
            </p>
          ) : (
            <div className="space-y-3">
              {rewards.map((reward) => {
                const progress = Math.min(
                  100,
                  Math.round((customer.pointsBalance / reward.pointsCost) * 100)
                );
                const unlocked = customer.pointsBalance >= reward.pointsCost;

                return (
                  <div
                    key={reward.id}
                    className="rounded-2xl border border-slate-200 p-3.5 space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-slate-900">
                          {reward.title}
                        </p>
                        {reward.description && (
                          <p className="text-xs text-slate-500">
                            {reward.description}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        disabled={!unlocked || redeemingId === reward.id}
                        onClick={() =>
                          void handleRedeemReward(reward.id, reward.title)
                        }
                        className="shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold text-white transition-opacity disabled:bg-slate-200 disabled:text-slate-500"
                        style={
                          unlocked ? { backgroundColor: primaryColor } : undefined
                        }
                      >
                        {redeemingId === reward.id
                          ? "Redeeming..."
                          : unlocked
                            ? "Redeem"
                            : `${reward.pointsCost} pts`}
                      </button>
                    </div>

                    <div className="space-y-1">
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${progress}%`,
                            backgroundColor: primaryColor,
                          }}
                        />
                      </div>
                      <p className="text-[11px] text-slate-500">
                        {unlocked
                          ? `Ready to claim (${reward.pointsCost} pts)`
                          : `${reward.pointsCost - customer.pointsBalance} more pts to unlock`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Ledger */}
        <section className="rounded-3xl bg-white p-5 shadow-xs ring-1 ring-slate-200 space-y-3">
          <div className="flex items-center gap-2">
            <History className="h-4 w-4 text-slate-500" />
            <h2 className="text-sm font-bold text-slate-900">Recent Activity</h2>
          </div>

          {transactions.length === 0 ? (
            <p className="text-xs text-slate-500">No loyalty activity yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {transactions.slice(0, 8).map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between py-2.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-slate-800">
                      {tx.note || tx.txType}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {new Date(tx.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                  </div>
                  <span
                    className={`font-semibold ${
                      tx.pointsDelta >= 0 && tx.cashbackDelta >= 0
                        ? "text-emerald-700"
                        : "text-rose-600"
                    }`}
                  >
                    {tx.cashbackDelta !== 0
                      ? `${tx.cashbackDelta >= 0 ? "+" : "-"}${store.currency} ${Math.abs(
                          tx.cashbackDelta
                        )}`
                      : `${tx.pointsDelta >= 0 ? "+" : ""}${tx.pointsDelta} pts`}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <p className="pt-8 text-center text-[11px] text-slate-400">
        Powered by{" "}
        <span className="font-semibold text-slate-500">Expand Business</span>
      </p>
    </main>
  );
}

export default function CustomerWalletPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = use(params);
  return (
    <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading wallet...</div>}>
      <WalletContent storeSlug={storeSlug} />
    </Suspense>
  );
}
