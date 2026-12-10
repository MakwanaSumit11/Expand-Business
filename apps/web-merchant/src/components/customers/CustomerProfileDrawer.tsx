"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar, Gift, Mail, Phone, Receipt, X } from "lucide-react";
import type {
  CustomerDetailDto,
  LifecycleStageDto,
} from "@business-expand/shared";
import { RedeemRewardModal } from "@/components/loyalty/RedeemRewardModal";
import { apiClient } from "@/lib/api-client";

const STAGE_META: Record<
  LifecycleStageDto,
  { label: string; pillClass: string }
> = {
  NEW: {
    label: "New",
    pillClass: "bg-sky-50 text-sky-700 border-sky-200",
  },
  ACTIVE: {
    label: "Active",
    pillClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
  },
  AT_RISK: {
    label: "At Risk",
    pillClass: "bg-amber-50 text-amber-800 border-amber-200",
  },
  LAPSED: {
    label: "Lapsed",
    pillClass: "bg-rose-50 text-rose-700 border-rose-200",
  },
};

function formatDate(iso: string | null): string {
  if (!iso) return "Never";
  return new Date(iso).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatMoney(amount: number, currency = "INR"): string {
  try {
    return new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toFixed(0)}`;
  }
}

interface CustomerProfileDrawerProps {
  customerId: string | null;
  currency?: string;
  onClose: () => void;
  onCustomerUpdated?: (updated: CustomerDetailDto) => void;
}

export function CustomerProfileDrawer({
  customerId,
  currency = "INR",
  onClose,
  onCustomerUpdated,
}: CustomerProfileDrawerProps) {
  const [detail, setDetail] = useState<CustomerDetailDto | null>(null);
  const [loading, setLoading] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);

  useEffect(() => {
    if (!customerId) {
      setDetail(null);
      return;
    }
    let active = true;
    setLoading(true);
    void apiClient
      .getCustomer(customerId)
      .then((res) => {
        if (active) setDetail(res.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [customerId]);

  if (!customerId) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]"
        onClick={onClose}
      >
        <div
          className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">
                {detail?.name || "Customer Profile"}
              </h2>
              <p className="font-mono text-xs text-slate-500">
                {detail?.phone ?? "Loading..."}
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="flex-1 space-y-6 overflow-y-auto p-6">
            {loading || !detail ? (
              <div className="space-y-3">
                <div className="h-20 animate-pulse rounded-xl bg-slate-100" />
                <div className="h-40 animate-pulse rounded-xl bg-slate-100" />
              </div>
            ) : (
              <>
                {/* Stage & Contact */}
                <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center justify-between">
                    <span
                      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${
                        STAGE_META[detail.lifecycleStage].pillClass
                      }`}
                    >
                      {STAGE_META[detail.lifecycleStage].label}
                    </span>
                    <span className="text-xs text-slate-500">
                      Joined {formatDate(detail.createdAt)}
                    </span>
                  </div>

                  <div className="grid gap-2 text-xs text-slate-700">
                    <div className="flex items-center gap-2">
                      <Phone className="h-3.5 w-3.5 text-slate-400" />
                      <span className="font-mono">{detail.phone}</span>
                    </div>
                    {detail.email && (
                      <div className="flex items-center gap-2">
                        <Mail className="h-3.5 w-3.5 text-slate-400" />
                        <span>{detail.email}</span>
                      </div>
                    )}
                    {detail.birthday && (
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 text-slate-400" />
                        <span>Birthday: {formatDate(detail.birthday)}</span>
                      </div>
                    )}
                  </div>

                  {detail.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {detail.tags.map((tag) => (
                        <span
                          key={tag}
                          className="rounded-md bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                {/* KPI Summary */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[11px] font-medium text-slate-500">
                      Total Spent
                    </p>
                    <p className="mt-1 text-base font-bold text-slate-900">
                      {formatMoney(detail.totalSpent, currency)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[11px] font-medium text-slate-500">
                      Visits
                    </p>
                    <p className="mt-1 text-base font-bold text-slate-900">
                      {detail.visitCount}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[11px] font-medium text-slate-500">
                      Points
                    </p>
                    <p className="mt-1 text-base font-bold text-teal-700">
                      {detail.pointsBalance}
                    </p>
                  </div>
                </div>

                {/* Order History */}
                <div>
                  <div className="mb-2.5 flex items-center gap-2">
                    <Receipt className="h-4 w-4 text-slate-500" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Order History ({detail.orders.length})
                    </h3>
                  </div>
                  {detail.orders.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                      No bills recorded yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {detail.orders.map((ord) => (
                        <div
                          key={ord.id}
                          className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-semibold text-slate-800">
                              {formatMoney(ord.amount, currency)}
                            </p>
                            <p className="text-slate-500">
                              {formatDate(ord.orderedAt)}
                              {ord.externalPosId
                                ? ` · #${ord.externalPosId}`
                                : ""}
                            </p>
                          </div>
                          <span className="rounded bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {ord.source}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Loyalty History */}
                <div>
                  <div className="mb-2.5 flex items-center gap-2">
                    <Gift className="h-4 w-4 text-teal-600" />
                    <h3 className="text-sm font-semibold text-slate-900">
                      Loyalty Ledger ({detail.loyaltyTransactions.length})
                    </h3>
                  </div>
                  {detail.loyaltyTransactions.length === 0 ? (
                    <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500">
                      No loyalty transactions yet.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {detail.loyaltyTransactions.map((tx) => (
                        <div
                          key={tx.id}
                          className="flex items-center justify-between px-3.5 py-2.5 text-xs"
                        >
                          <div>
                            <p className="font-medium text-slate-800">
                              {tx.note || tx.txType}
                            </p>
                            <p className="text-slate-500">
                              {formatDate(tx.createdAt)}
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
                              ? `${tx.cashbackDelta >= 0 ? "+" : "-"}${formatMoney(
                                  Math.abs(tx.cashbackDelta),
                                  currency
                                )}`
                              : `${tx.pointsDelta >= 0 ? "+" : ""}${
                                  tx.pointsDelta
                                } pts`}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex gap-2.5 border-t border-slate-200 bg-slate-50 px-6 py-3.5">
            <button
              type="button"
              disabled={!detail}
              onClick={() => setRedeemOpen(true)}
              className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-teal-600 bg-white px-4 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-50"
            >
              <Gift className="h-3.5 w-3.5" />
              Redeem Reward
            </button>
            <Link
              href="/add-customers"
              className="flex flex-1 items-center justify-center rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
            >
              Record New Bill
            </Link>
          </div>
        </div>
      </div>

      <RedeemRewardModal
        open={redeemOpen}
        onClose={() => setRedeemOpen(false)}
        initialCustomer={detail}
        currency={currency}
        onRedeemed={(updated) => {
          setDetail(updated);
          onCustomerUpdated?.(updated);
        }}
      />
    </>
  );
}
