"use client";

import { useState } from "react";
import { Coins, Info, Zap, ShoppingCart, X, Check } from "lucide-react";
import { CreditChannelIcon } from "./HighlightIllustrations";

type ChannelKey = "SMS" | "EMAIL" | "WHATSAPP_UTILITY" | "WHATSAPP_MARKETING";

interface CreditBucket {
  key: ChannelKey;
  label: string;
  balance: number;
  dashedUnderline?: boolean;
}

const INITIAL_CREDITS: CreditBucket[] = [
  { key: "SMS", label: "SMS", balance: 100 },
  { key: "EMAIL", label: "Email", balance: 100 },
  {
    key: "WHATSAPP_UTILITY",
    label: "Whatsapp Utility",
    balance: 100,
    dashedUnderline: true,
  },
  {
    key: "WHATSAPP_MARKETING",
    label: "Whatsapp Marketing",
    balance: 100,
    dashedUnderline: true,
  },
];

export function CreditsBalanceSection() {
  const [credits, setCredits] = useState<CreditBucket[]>(INITIAL_CREDITS);
  const [showInfo, setShowInfo] = useState(false);
  const [showRefillModal, setShowRefillModal] = useState(false);
  const [showAutoRefillModal, setShowAutoRefillModal] = useState(false);
  const [autoRefillEnabled, setAutoRefillEnabled] = useState(false);
  const [refillChannel, setRefillChannel] = useState<ChannelKey>("SMS");
  const [refillAmount, setRefillAmount] = useState(500);

  function handleRefillSubmit(e: React.FormEvent) {
    e.preventDefault();
    setCredits((prev) =>
      prev.map((item) =>
        item.key === refillChannel
          ? { ...item, balance: item.balance + refillAmount }
          : item
      )
    );
    setShowRefillModal(false);
  }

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
            onClick={() => setShowAutoRefillModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#22D3EE] bg-white px-3.5 py-2 text-xs font-semibold text-slate-900 transition hover:bg-cyan-50/60"
          >
            <Zap className="h-3.5 w-3.5 text-slate-700" strokeWidth={2} />
            <span>
              {autoRefillEnabled ? "Auto Refill: On" : "Auto Refill Credits"}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setShowRefillModal(true)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#008C95] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#007880]"
          >
            <ShoppingCart className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Refill Credits</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-[#F8FAFC] p-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {credits.map((credit) => (
            <div
              key={credit.key}
              className="rounded-xl bg-white px-5 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
            >
              <div className="text-[22px] leading-tight font-bold text-slate-900">
                {credit.balance}
              </div>
              <div className="mt-2 flex items-center gap-2">
                <CreditChannelIcon channel={credit.key} />
                <span
                  className={`text-[13px] font-medium text-slate-700 ${
                    credit.dashedUnderline
                      ? "underline decoration-slate-300 decoration-dashed underline-offset-4"
                      : ""
                  }`}
                >
                  {credit.label}
                </span>
              </div>
            </div>
          ))}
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
              <div>
                <label className="block text-xs font-medium text-slate-700">
                  Channel
                </label>
                <select
                  value={refillChannel}
                  onChange={(e) =>
                    setRefillChannel(e.target.value as ChannelKey)
                  }
                  className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-teal-500 focus:outline-none"
                >
                  {credits.map((c) => (
                    <option key={c.key} value={c.key}>
                      {c.label} (Current: {c.balance})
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
                  className="rounded-lg bg-[#008C95] px-4 py-2 text-xs font-semibold text-white hover:bg-[#007880]"
                >
                  Add {refillAmount} Credits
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
                  Automatically top up when any bucket drops below 50 credits.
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

            <div className="mt-4 flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Enable Auto Refill
                </p>
                <p className="text-xs text-slate-500">
                  Refills +500 credits automatically
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAutoRefillEnabled((v) => !v)}
                className={`flex h-6 w-11 items-center rounded-full p-0.5 transition ${
                  autoRefillEnabled ? "bg-[#008C95]" : "bg-slate-300"
                }`}
              >
                <span
                  className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                    autoRefillEnabled ? "translate-x-5" : "translate-x-0"
                  }`}
                />
              </button>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setShowAutoRefillModal(false)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#008C95] px-4 py-2 text-xs font-semibold text-white hover:bg-[#007880]"
              >
                <Check className="h-3.5 w-3.5" />
                <span>Done</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
