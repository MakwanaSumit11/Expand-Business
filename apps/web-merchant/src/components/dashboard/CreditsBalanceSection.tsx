"use client";

import { useEffect, useState } from "react";
import {
  Coins,
  Info,
  Zap,
  ShoppingCart,
  X,
  Check,
  ShieldCheck,
} from "lucide-react";
import {
  calculateCreditPackPaise,
  CREDIT_UNIT_PRICE_PAISE,
  type CreditChannelDto,
  type CreditWalletDto,
} from "@business-expand/shared";
import { apiClient } from "@/lib/api-client";
import { CreditChannelIcon } from "./HighlightIllustrations";

interface RazorpaySuccessResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

interface RazorpayFailureResponse {
  error?: {
    description?: string;
    reason?: string;
  };
}

interface RazorpayInstance {
  open: () => void;
  on: (
    event: "payment.failed",
    handler: (res: RazorpayFailureResponse) => void
  ) => void;
}

interface RazorpayOptions {
  key: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  order_id: string;
  prefill?: {
    email?: string;
  };
  notes?: Record<string, string>;
  theme?: {
    color?: string;
  };
  modal?: {
    ondismiss?: () => void;
  };
  handler: (response: RazorpaySuccessResponse) => void | Promise<void>;
}

declare global {
  interface Window {
    Razorpay?: new (options: RazorpayOptions) => RazorpayInstance;
  }
}

function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === "undefined") return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);

  return new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener("error", () => resolve(false));
      return;
    }

    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => resolve(false);
    document.body.appendChild(script);
  });
}

function formatInrFromPaise(paise: number): string {
  return `₹${(paise / 100).toFixed(2)}`;
}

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
  const [refillChannel, setRefillChannel] =
    useState<CreditChannelDto>("WHATSAPP_MARKETING");
  const [refillAmount, setRefillAmount] = useState(1000);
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
      const sdkLoaded = await loadRazorpayCheckoutScript();
      if (!sdkLoaded || !window.Razorpay) {
        throw new Error(
          "Could not load Razorpay Checkout. Check your internet connection and try again."
        );
      }

      const orderRes = await apiClient.createRazorpayCreditOrder({
        channel: refillChannel,
        amount: refillAmount,
      });
      const order = orderRes.data;
      const channelLabel =
        CHANNEL_META.find((c) => c.key === refillChannel)?.label ??
        refillChannel;

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amountPaise,
        currency: order.currency,
        name: order.merchantName || "Business Expand",
        description: `${order.creditsAmount} ${channelLabel} Credits`,
        order_id: order.razorpayOrderId,
        prefill: order.merchantEmail
          ? { email: order.merchantEmail }
          : undefined,
        theme: { color: "#008C95" },
        modal: {
          ondismiss: () => {
            setRefillSubmitting(false);
          },
        },
        handler: async (response) => {
          try {
            const verifyRes = await apiClient.verifyRazorpayCreditPayment({
              razorpayOrderId: response.razorpay_order_id,
              razorpayPaymentId: response.razorpay_payment_id,
              razorpaySignature: response.razorpay_signature,
            });
            setWallets((prev) =>
              prev.some((w) => w.channel === refillChannel)
                ? prev.map((w) =>
                    w.channel === refillChannel ? verifyRes.data.wallet : w
                  )
                : [...prev, verifyRes.data.wallet]
            );
            setShowRefillModal(false);
          } catch (verifyErr) {
            setRefillError(
              verifyErr instanceof Error
                ? verifyErr.message
                : "Payment verification failed."
            );
          } finally {
            setRefillSubmitting(false);
          }
        },
      });

      rzp.on("payment.failed", (failure) => {
        setRefillError(
          failure.error?.description || "Razorpay payment failed. Please try again."
        );
        setRefillSubmitting(false);
      });

      rzp.open();
    } catch (err) {
      setRefillError(
        err instanceof Error
          ? err.message
          : "Could not start Razorpay checkout."
      );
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
  const totalCredits = CHANNEL_META.reduce(
    (sum, meta) => sum + getBalance(meta.key),
    0
  );

  return (
    <section className="overflow-hidden rounded-2xl border border-teal-200/80 bg-gradient-to-br from-white via-teal-50/25 to-cyan-50/40 shadow-[0_6px_24px_-8px_rgba(0,140,149,0.14)]">
      <div className="h-1 w-full bg-gradient-to-r from-[#008C95] via-teal-500 to-cyan-400" />
      <div className="space-y-4 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative flex flex-wrap items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-teal-600/10 text-[#008C95]">
              <Coins className="h-4 w-4" strokeWidth={2} />
            </div>
            <h2 className="text-[15px] font-semibold text-slate-900">
              Your Credits Balance
            </h2>
            {!loading && (
              <span className="rounded-full bg-teal-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-xs">
                {totalCredits.toLocaleString("en-IN")} Total Credits
              </span>
            )}
            <button
              type="button"
              aria-label="About credits balance"
              onClick={() => setShowInfo((v) => !v)}
              className="text-slate-500 hover:text-slate-800"
            >
              <Info className="h-4 w-4" strokeWidth={1.75} />
            </button>

            {showInfo && (
              <div className="absolute top-9 left-0 z-20 w-72 rounded-xl border border-slate-200 bg-white p-3 text-xs text-slate-600 shadow-lg">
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
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#008C95] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#007880]"
            >
              <ShoppingCart className="h-3.5 w-3.5" strokeWidth={2} />
              <span>Refill Credits</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {CHANNEL_META.map((meta) => {
            const wallet = wallets.find((w) => w.channel === meta.key);
            const balance = getBalance(meta.key);
            const isWhatsapp =
              meta.key === "WHATSAPP_MARKETING" ||
              meta.key === "WHATSAPP_UTILITY";
            const isLow = !loading && isWhatsapp && balance < 50;
            return (
              <div
                key={meta.key}
                className={`rounded-xl border bg-white px-4 py-4 transition-all hover:shadow-sm ${
                  isLow
                    ? "border-amber-300 ring-1 ring-amber-100"
                    : "border-slate-200/80 hover:border-teal-200"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="text-[24px] leading-tight font-bold text-slate-900">
                    {loading ? "—" : balance.toLocaleString("en-IN")}
                  </div>
                  <div className="flex items-center gap-1">
                    {isLow && (
                      <button
                        type="button"
                        onClick={() => {
                          setRefillChannel(meta.key);
                          setRefillError(null);
                          setShowRefillModal(true);
                        }}
                        className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800 hover:bg-amber-200"
                      >
                        Low · Top up
                      </button>
                    )}
                    {wallet?.autoRefillEnabled && (
                      <span className="rounded-full bg-cyan-50 px-2 py-0.5 text-[10px] font-semibold text-cyan-700">
                        Auto
                      </span>
                    )}
                  </div>
                </div>
                <div className="mt-2.5 flex items-center gap-2">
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
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/70 px-6 py-4">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-50 text-[#008C95]">
                  <ShoppingCart className="h-5 w-5" strokeWidth={2} />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-slate-900">
                    Top Up Messaging Credits
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    Instant wallet refill via Razorpay Checkout
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowRefillModal(false)}
                className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-200/60 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleRefillSubmit} className="space-y-5 p-6">
              {refillError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
                  {refillError}
                </div>
              )}

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
                    1. Select Channel
                  </label>
                  <span className="text-[11px] text-slate-400">
                    SMS &amp; Email coming soon
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {(
                    [
                      {
                        key: "WHATSAPP_MARKETING" as CreditChannelDto,
                        label: "WhatsApp Marketing",
                        subtitle: "Campaigns & broadcasts",
                        enabled: true,
                      },
                      {
                        key: "WHATSAPP_UTILITY" as CreditChannelDto,
                        label: "WhatsApp Utility",
                        subtitle: "Order updates & alerts",
                        enabled: true,
                      },
                      {
                        key: "SMS" as CreditChannelDto,
                        label: "SMS",
                        subtitle: "Transactional & promo SMS",
                        enabled: false,
                      },
                      {
                        key: "EMAIL" as CreditChannelDto,
                        label: "Email",
                        subtitle: "Newsletter & receipts",
                        enabled: false,
                      },
                    ] as const
                  ).map((item) => {
                    const selected = refillChannel === item.key;
                    const unitRate = CREDIT_UNIT_PRICE_PAISE[item.key];
                    return (
                      <button
                        key={item.key}
                        type="button"
                        disabled={!item.enabled}
                        onClick={() => setRefillChannel(item.key)}
                        className={`relative flex items-start gap-3 rounded-xl border p-3 text-left transition ${
                          !item.enabled
                            ? "cursor-not-allowed border-slate-100 bg-slate-50/70 opacity-60"
                            : selected
                            ? "border-[#008C95] bg-teal-50/50 ring-1 ring-[#008C95]"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/50"
                        }`}
                      >
                        <div className="mt-0.5 shrink-0">
                          <CreditChannelIcon channel={item.key} />
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="truncate text-xs font-semibold text-slate-900">
                              {item.label}
                            </span>
                            {!item.enabled ? (
                              <span className="shrink-0 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                                Soon
                              </span>
                            ) : (
                              <span className="shrink-0 text-[11px] font-semibold text-[#008C95]">
                                {formatInrFromPaise(unitRate)}/msg
                              </span>
                            )}
                          </div>
                          <p className="mt-0.5 text-[11px] text-slate-500">
                            {item.subtitle}
                          </p>
                          <p className="mt-1 text-[11px] font-medium text-slate-600">
                            Balance:{" "}
                            <span className="font-semibold text-slate-900">
                              {getBalance(item.key)}
                            </span>
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="mb-2 flex items-center justify-between">
                  <label className="text-xs font-semibold tracking-wide text-slate-700 uppercase">
                    2. Choose Credit Pack
                  </label>
                  <div className="flex items-center gap-1.5">
                    <span className="text-[11px] text-slate-500">Custom:</span>
                    <input
                      type="number"
                      min={10}
                      max={100000}
                      step={10}
                      value={refillAmount}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        if (!Number.isNaN(val)) {
                          setRefillAmount(
                            Math.min(100000, Math.max(10, Math.round(val)))
                          );
                        }
                      }}
                      className="w-20 rounded-md border border-slate-200 px-2 py-1 text-right text-xs font-semibold text-slate-800 focus:border-[#008C95] focus:outline-none"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  {[250, 500, 1000, 2500].map((qty) => {
                    const pricePaise = calculateCreditPackPaise(
                      refillChannel,
                      qty
                    );
                    const isSelected = refillAmount === qty;
                    return (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setRefillAmount(qty)}
                        className={`relative rounded-xl border px-3 py-2.5 text-left transition ${
                          isSelected
                            ? "border-[#008C95] bg-teal-50/60 ring-1 ring-[#008C95]"
                            : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                        }`}
                      >
                        {qty === 1000 && (
                          <span className="absolute -top-2 right-2 rounded-full bg-[#008C95] px-2 py-0.5 text-[9px] font-bold tracking-wide text-white uppercase">
                            Popular
                          </span>
                        )}
                        <div className="text-sm font-bold text-slate-900">
                          +{qty.toLocaleString("en-IN")}
                        </div>
                        <div className="text-[11px] text-slate-500">credits</div>
                        <div className="mt-1.5 text-xs font-semibold text-[#008C95]">
                          {formatInrFromPaise(pricePaise)}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                <div className="flex items-center justify-between text-xs text-slate-600">
                  <span>
                    {CHANNEL_META.find((c) => c.key === refillChannel)?.label ??
                      refillChannel}{" "}
                    ({refillAmount.toLocaleString("en-IN")} credits ×{" "}
                    {formatInrFromPaise(CREDIT_UNIT_PRICE_PAISE[refillChannel])})
                  </span>
                  <span className="font-medium text-slate-800">
                    {formatInrFromPaise(
                      calculateCreditPackPaise(refillChannel, refillAmount)
                    )}
                  </span>
                </div>
                <div className="mt-2.5 flex items-center justify-between border-t border-slate-200/80 pt-2.5">
                  <span className="text-xs font-semibold text-slate-900">
                    Total Payable
                  </span>
                  <span className="text-base font-bold text-slate-900">
                    {formatInrFromPaise(
                      calculateCreditPackPaise(refillChannel, refillAmount)
                    )}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                  <ShieldCheck className="h-4 w-4 text-emerald-600" />
                  <span>Secured by Razorpay · UPI, Cards, NetBanking</span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowRefillModal(false)}
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-medium text-slate-700 transition hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={refillSubmitting}
                    className="rounded-lg bg-[#008C95] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#007880] disabled:opacity-60"
                  >
                    {refillSubmitting
                      ? "Opening Razorpay..."
                      : `Pay ${formatInrFromPaise(
                          calculateCreditPackPaise(refillChannel, refillAmount)
                        )}`}
                  </button>
                </div>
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
