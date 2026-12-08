"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Gift, Search, X } from "lucide-react";
import {
  RedeemLoyaltySchema,
  type CustomerDetailDto,
  type CustomerSummaryDto,
  type LoyaltyProgramDto,
} from "@business-expand/shared";
import { apiClient } from "@/lib/api-client";

interface RedeemRewardModalProps {
  open: boolean;
  onClose: () => void;
  initialCustomer?: CustomerSummaryDto | null;
  currency?: string;
  onRedeemed?: (updatedCustomer: CustomerDetailDto) => void;
}

export function RedeemRewardModal({
  open,
  onClose,
  initialCustomer,
  currency = "INR",
  onRedeemed,
}: RedeemRewardModalProps) {
  const [program, setProgram] = useState<LoyaltyProgramDto | null>(null);
  const [customer, setCustomer] = useState<CustomerSummaryDto | null>(
    initialCustomer ?? null
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [searchResults, setSearchResults] = useState<CustomerSummaryDto[]>([]);
  const [searching, setSearching] = useState(false);

  const [mode, setMode] = useState<"reward" | "points" | "cashback">("reward");
  const [selectedRewardId, setSelectedRewardId] = useState<string>("");
  const [customPoints, setCustomPoints] = useState("");
  const [cashbackAmount, setCashbackAmount] = useState("");
  const [note, setNote] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setCustomer(initialCustomer ?? null);
    setError(null);
    setSuccessMsg(null);
    setNote("");
    setCustomPoints("");
    setCashbackAmount("");

    void apiClient.getLoyaltyProgram().then((res) => {
      setProgram(res.data);
      const firstReward = res.data?.rewardsCatalog?.[0];
      setSelectedRewardId(firstReward?.id ?? "");
      if (res.data?.type === "CASHBACK") {
        setMode("cashback");
      } else if (firstReward) {
        setMode("reward");
      } else {
        setMode("points");
      }
    });
  }, [open, initialCustomer]);

  useEffect(() => {
    if (!open || initialCustomer) return;
    if (!searchTerm.trim()) {
      setSearchResults([]);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await apiClient.listCustomers({
          search: searchTerm.trim(),
          limit: 6,
          page: 1,
        });
        setSearchResults(res.data.items);
      } finally {
        setSearching(false);
      }
    }, 180);
    return () => clearTimeout(timer);
  }, [open, initialCustomer, searchTerm]);

  if (!open) return null;

  async function handleRedeem(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    if (!customer) {
      setError("Select a customer first.");
      return;
    }

    const payload = {
      customerId: customer.id,
      rewardId: mode === "reward" ? selectedRewardId || undefined : undefined,
      pointsToRedeem:
        mode === "points" ? Number(customPoints) || undefined : undefined,
      cashbackToRedeem:
        mode === "cashback" ? Number(cashbackAmount) || undefined : undefined,
      note: note.trim() || undefined,
    };

    const parsed = RedeemLoyaltySchema.safeParse(payload);
    if (!parsed.success) {
      setError(
        parsed.error.issues[0]?.message ?? "Enter valid redemption details."
      );
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.redeemLoyalty(parsed.data);
      setCustomer(res.data.customer);
      setSuccessMsg(
        res.data.transaction.note || "Reward redeemed successfully!"
      );
      onRedeemed?.(res.data.customer);
      setCustomPoints("");
      setCashbackAmount("");
      setNote("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Redemption failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
              <Gift className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Redeem Customer Reward
              </h2>
              <p className="text-xs text-slate-500">
                Cashier redemption updates loyalty balance immediately.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleRedeem} className="space-y-4 p-6">
          {/* Customer Picker if not pre-selected */}
          {!initialCustomer && (
            <div className="space-y-2">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Find Customer by Name or Phone
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="Search phone or name..."
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-teal-600"
                />
              </div>
              {searching && (
                <p className="text-xs text-slate-400">Searching...</p>
              )}
              {searchResults.length > 0 && (
                <div className="max-h-36 divide-y divide-slate-100 overflow-y-auto rounded-xl border border-slate-200">
                  {searchResults.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => {
                        setCustomer(c);
                        setSearchResults([]);
                        setSearchTerm("");
                      }}
                      className="flex w-full items-center justify-between px-3 py-2 text-left text-xs hover:bg-teal-50"
                    >
                      <div>
                        <p className="font-semibold text-slate-900">
                          {c.name || "Unnamed"}
                        </p>
                        <p className="font-mono text-slate-500">{c.phone}</p>
                      </div>
                      <span className="font-semibold text-teal-700">
                        {c.pointsBalance} pts · {currency} {c.cashbackBalance}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Selected Customer Balance Strip */}
          {customer && (
            <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  {customer.name || "Customer"}
                </p>
                <p className="font-mono text-xs text-slate-500">
                  {customer.phone}
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold text-teal-700">
                  {customer.pointsBalance} pts
                </p>
                <p className="text-xs text-slate-500">
                  Cashback: {currency} {customer.cashbackBalance}
                </p>
              </div>
            </div>
          )}

          {/* Mode Switch */}
          <div className="inline-flex rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode("reward")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                mode === "reward"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Reward Catalog
            </button>
            <button
              type="button"
              onClick={() => setMode("points")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                mode === "points"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Custom Points
            </button>
            <button
              type="button"
              onClick={() => setMode("cashback")}
              className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                mode === "cashback"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600"
              }`}
            >
              Cashback
            </button>
          </div>

          {mode === "reward" && (
            <div className="space-y-2">
              {(program?.rewardsCatalog?.length ?? 0) === 0 ? (
                <p className="rounded-xl border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                  No catalog rewards configured yet. Switch to Custom Points or
                  add rewards in Loyalty.
                </p>
              ) : (
                program?.rewardsCatalog.map((rew) => {
                  const affordable = customer
                    ? customer.pointsBalance >= rew.pointsCost
                    : true;
                  return (
                    <label
                      key={rew.id}
                      className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition-colors ${
                        selectedRewardId === rew.id
                          ? "border-teal-600 bg-teal-50/50"
                          : "border-slate-200 hover:bg-slate-50"
                      } ${!affordable ? "opacity-60" : ""}`}
                    >
                      <div className="flex items-center gap-3">
                        <input
                          type="radio"
                          name="rewardId"
                          checked={selectedRewardId === rew.id}
                          onChange={() => setSelectedRewardId(rew.id)}
                          className="text-teal-600"
                        />
                        <div>
                          <p className="text-sm font-semibold text-slate-900">
                            {rew.title}
                          </p>
                          {rew.description && (
                            <p className="text-xs text-slate-500">
                              {rew.description}
                            </p>
                          )}
                        </div>
                      </div>
                      <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700">
                        {rew.pointsCost} pts
                      </span>
                    </label>
                  );
                })
              )}
            </div>
          )}

          {mode === "points" && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Points to Redeem
              </label>
              <input
                type="number"
                min="1"
                value={customPoints}
                onChange={(e) => setCustomPoints(e.target.value)}
                placeholder="e.g. 100"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
              />
            </div>
          )}

          {mode === "cashback" && (
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Cashback Amount ({currency})
              </label>
              <input
                type="number"
                min="1"
                step="0.01"
                value={cashbackAmount}
                onChange={(e) => setCashbackAmount(e.target.value)}
                placeholder="e.g. 50"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
              />
            </div>
          )}

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Cashier Note (Optional)
            </label>
            <input
              type="text"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="e.g. Applied on counter bill #204"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={submitting || !customer}
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {submitting ? "Redeeming..." : "Confirm Redemption"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
