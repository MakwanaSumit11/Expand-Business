"use client";

import { useEffect, useState } from "react";
import { Coins, Info, Zap, ShoppingCart, X, Check } from "lucide-react";
import type { CreditChannelDto, CreditWalletDto } from "@business-expand/shared";
import { apiClient } from "@/lib/api-client";
import { CreditChannelIcon } from "./HighlightIllustrations";

const CHANNEL_META: Array<{
  key: CreditChannelDto;
  label: string;
  dashedUnderline?: boolean;
}> = [
  { key: "SMS", label: "SMS" },
  { key: "EMAIL", label: "Email" },
  {
    key: "WHATSAPP_UTILITY",
    label: "Whatsapp Utility",
    dashedUnderline: true,
  },
  {
    key: "WHATSAPP_MARKETING",
    label: "Whatsapp Marketing",
    dashedUnderline: true,
  },
];

export function CreditsBalanceSection() {
  const [wallets, setWallets] = useState<CreditWalletDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [showInfo, setShowInfo] = useState(false);

  const [showRefillModal, setShowRefillModal] = useState(false);
  const [refillChannel, setRefillChannel] = useState<CreditChannelDto>("SMS");
  const [refillAmount, setRefillAmount] = useState(500);
  const [refillSubmitting, setRefillSubmitting] = useState(false);
  const [refillError, setRefillError] = useState<string | null>(null);

  const [showAutoRefillModal, setShowAutoRefillModal] = useState(false);
  const [autoChannel, setAutoChannel] = useState<CreditChannelDto>("SMS");
  const [autoEnabled, setAutoEnabled] = useState(false);
  const [autoMin, setAutoMin] = useState(25);
  const [autoAmount, setAutoAmount] = useState(500);
  const [autoSubmitting, setAutoSubmitting] = useState(false);
  const [autoError, setAutoError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void apiClient
      .getCredits()
      .then((res) => {
        if (!active) return;
        setWallets(res.data.wallets);
        const first = res.data.wallets[0];
        if (first) {
          setAutoChannel(first.channel);
          setAutoEnabled(first.autoRefillEnabled);
          setAutoMin(first.autoRefillMin);
          setAutoAmount(first.autoRefillAmount);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  function getBalance(channel: CreditChannelDto): number {
    return wallets.find((w) => w.channel === channel)?.balance ?? 100;
  }

  function openAutoRefillForChannel(ch: CreditChannelDto) {
    setAutoChannel(ch);
    const existing = wallets.find((w) => w.channel === ch);
    setAutoEnabled(existing?.autoRefillEnabled ?? false);
    setAutoMin(existing?.autoRefillMin ?? 25);
    setAutoAmount(existing?.autoRefillAmount ?? 500);
    setAutoError(null);
  }

  async function handleRefillSubmit(e: React.FormEvent) {
    e.preventDefault();
    setRefillError(null);
    setRefillSubmitting(true);
    try {
      const res = await apiClient.refillCredits({
        channel: refillChannel,
        amount: refillAmount,
      });
      setWallets((prev) =>
        prev.some((w) => w.channel === refillChannel)
          ? prev.map((w) =>
              w.channel === refillChannel ? res.data.wallet : w
            )
          : [...prev, res.data.wallet]
      );
      setShowRefillModal(false);
    } catch (err) {
      setRefillError(
        err instanceof Error ? err.message : "Could not refill credits."
      );
    } finally {
      setRefillSubmitting(false);
    }
  }

  async function handleAutoRefillSubmit(e: React.FormEvent) {
    e.preventDefault();
    setAutoError(null);
    setAutoSubmitting(true);
    try {
      const res = await apiClient.updateAutoRefill({
        channel: autoChannel,
        enabled: autoEnabled,
        minBalance: autoMin,
        refillAmount: autoAmount,
      });
      setWallets((prev) =>
        prev.some((w) => w.channel === autoChannel)
          ? prev.map((w) => (w.channel === autoChannel ? res.data.wallet : w))
          : [...prev, res.data.wallet]
      );
      setShowAutoRefillModal(false);
    } catch (err) {
      setAutoError(
        err instanceof Error ? err.message : "Could not save auto-refill."
      );
    } finally {
      setAutoSubmitting(false);
    }
  }

  const anyAutoRefillOn = wallets.some((w) => w.autoRefillEnabled);

  return (
    <section className="space-y-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex items-center gap-2">
          <Coins className="h-4 w-4 text-slate-700" strokeWidth={1.75} />
          <h2 className="text-[15px] font-semibold text-slate-900">
            Your Credits Balance
          </h2>
          <button
            type="button"
            aria-label="About credits balance"
            onClick={() => setShowInfo((v) => !v)}
            className="text-slate-500 hover:text-slate-800"
          >
            <Info className="h-4 w-4" strokeWidth={1.75} />
          </button>

          {showInfo && (
            <div className="absolute top-7 left-0 z-20 w-72 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600 shadow-lg">
              Credits are used to send automated and one-time campaigns across
              SMS, Email, WhatsApp Utility, and WhatsApp Marketing.
            </div>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              openAutoRefillForChannel(autoChannel);
              setShowAutoRefillModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#22D3EE] bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 transition hover:bg-cyan-50/60"
          >
            <Zap className="h-3.5 w-3.5 text-slate-700" strokeWidth={2} />
            <span>
              {anyAutoRefillOn ? "Auto Refill: On" : "Auto Refill Credits"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setRefillError(null);
              setShowRefillModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#008C95] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#007880]"
          >
            <ShoppingCart className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Refill Credits</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-[#F8FAFC] p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CHANNEL_META.map((meta) => {
            const wallet = wallets.find((w) => w.channel === meta.key);
            return (
              <div
                key={meta.key}
                className="rounded-xl bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
              >
                <div className="flex items-center justify-between">
                  <div className="text-[22px] leading-tight font-bold text-slate-900">
                    {loading ? "—" : getBalance(meta.key)}
                  </div>
                  {wallet?.autoRefillEnabled && (
                    <span className="rounded-full bg-cyan-50 px-2 py-0.5 text-[10px] font-semibold text-cyan-700">
                      Auto
                    </span>
                  )}
                </div>
                <div className="mt-2 flex items-center gap-2">
                  <CreditChannelIcon channel={meta.key} />
                  <span
                    className={`text-[13px] font-medium text-slate-700 ${
                      meta.dashedUnderline
                        ? "underline decoration-slate-300 decoration-dashed underline-offset-4"
                        : ""
                    }`}
                  >
                    {meta.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {showRefillModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Refill Credits
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Top up messaging credits for your selected channel.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRefillModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleRefillSubmit} className="mt-4 space-y-4">
              {refillError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {refillError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Channel
                </label>
                <select
                  value={refillChannel}
                  onChange={(e) =>
                    setRefillChannel(e.target.value as CreditChannelDto)
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-teal-500 focus:outline-none"
                >
                  {CHANNEL_META.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label} (Current: {getBalance(c.key)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Pack Size
                </label>
                <div className="mt-1.5 grid grid-cols-3 gap-2">
                  {[250, 500, 1000].map((qty) => (
                    <button
                      key={qty}
                      type="button"
                      onClick={() => setRefillAmount(qty)}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold ${
                        refillAmount === qty
                          ? "border-[#008C95] bg-teal-50 text-[#008C95]"
                          : "border-slate-200 text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      +{qty} credits
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowRefillModal(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={refillSubmitting}
                  className="rounded-lg bg-[#008C95] px-4 py-2 text-xs font-semibold text-white hover:bg-[#007880] disabled:opacity-60"
                >
                  {refillSubmitting
                    ? "Adding..."
                    : `Add ${refillAmount} Credits`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAutoRefillModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Auto Refill Credits
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Automatically top up when a channel drops below your minimum
                  threshold.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAutoRefillModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form
              onSubmit={handleAutoRefillSubmit}
              className="mt-4 space-y-4"
            >
              {autoError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {autoError}
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Channel
                </label>
                <select
                  value={autoChannel}
                  onChange={(e) =>
                    openAutoRefillForChannel(
                      e.target.value as CreditChannelDto
                    )
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-teal-500 focus:outline-none"
                >
                  {CHANNEL_META.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label} (Balance: {getBalance(c.key)})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    Enable Auto Refill
                  </p>
                  <p className="text-xs text-slate-500">
                    Prevent campaign failures due to low credits
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setAutoEnabled((v) => !v)}
                  className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${
                    autoEnabled ? "bg-[#008C95]" : "bg-slate-300"
                  }`}
                >
                  <span
                    className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                      autoEnabled ? "translate-x-5" : "translate-x-0"
                    }`}
                  />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Trigger below
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={autoMin}
                    onChange={(e) => setAutoMin(Number(e.target.value) || 0)}
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Refill amount
                  </label>
                  <input
                    type="number"
                    min="50"
                    step="50"
                    value={autoAmount}
                    onChange={(e) =>
                      setAutoAmount(Number(e.target.value) || 50)
                    }
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAutoRefillModal(false)}
                  className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={autoSubmitting}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#008C95] px-4 py-2 text-xs font-semibold text-white hover:bg-[#007880] disabled:opacity-60"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>{autoSubmitting ? "Saving..." : "Save Settings"}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
