"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Gift,
  Mail,
  Phone,
  Receipt,
  Search,
  UserPlus,
  X,
} from "lucide-react";
import type {
  CustomerDetailDto,
  LifecycleStageDto,
  PaginatedCustomersDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { RedeemRewardModal } from "@/components/loyalty/RedeemRewardModal";
import { apiClient } from "@/lib/api-client";

type FilterStage = LifecycleStageDto | "ALL";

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

const FILTER_TABS: Array<{ key: FilterStage; label: string }> = [
  { key: "ALL", label: "All Customers" },
  { key: "NEW", label: "New" },
  { key: "ACTIVE", label: "Active" },
  { key: "AT_RISK", label: "At Risk" },
  { key: "LAPSED", label: "Lapsed" },
];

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

export default function CustomerInsightsPage() {
  const { merchant } = useAuth();
  const currency = merchant?.currency ?? "INR";

  const [search, setSearch] = useState("");
  const [stage, setStage] = useState<FilterStage>("ALL");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedCustomersDto | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<CustomerDetailDto | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [redeemOpen, setRedeemOpen] = useState(false);

  const loadCustomers = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.listCustomers({
        search: search.trim() || undefined,
        lifecycleStage: stage === "ALL" ? undefined : stage,
        page,
        limit: 15,
      });
      setData(res.data);
    } finally {
      setLoading(false);
    }
  }, [page, search, stage]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadCustomers();
    }, 150);
    return () => clearTimeout(timer);
  }, [loadCustomers]);

  async function openDrawer(customerId: string) {
    setSelectedId(customerId);
    setDetailLoading(true);
    try {
      const res = await apiClient.getCustomer(customerId);
      setDetail(res.data);
    } finally {
      setDetailLoading(false);
    }
  }

  function closeDrawer() {
    setSelectedId(null);
    setDetail(null);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Customer insights
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Segment customers by lifecycle stage, track spend, and inspect
            individual visit &amp; loyalty histories.
          </p>
        </div>

        <Link
          href="/add-customers"
          className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
        >
          <UserPlus className="h-4 w-4" />
          Add Customer / Bill
        </Link>
      </div>

      {/* Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap gap-2">
          {FILTER_TABS.map((tab) => {
            const count = data?.stageCounts?.[tab.key] ?? 0;
            const active = stage === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => {
                  setStage(tab.key);
                  setPage(1);
                }}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-teal-600 bg-teal-50 text-teal-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                    active
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, phone, email..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
          />
        </div>
      </div>

      {/* Customer Directory Table */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Stage</th>
                <th className="px-4 py-3 text-right">Visits</th>
                <th className="px-4 py-3 text-right">Total Spent</th>
                <th className="px-4 py-3 text-right">Loyalty Balance</th>
                <th className="px-4 py-3 text-right">Last Visit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading && !data ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-sm text-slate-500"
                  >
                    Loading customers...
                  </td>
                </tr>
              ) : !data || data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-12 text-center">
                    <p className="text-sm font-medium text-slate-700">
                      No matching customers found.
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Try clearing filters or add a customer from the Add
                      customers page.
                    </p>
                  </td>
                </tr>
              ) : (
                data.items.map((customer) => {
                  const stageInfo = STAGE_META[customer.lifecycleStage];
                  return (
                    <tr
                      key={customer.id}
                      onClick={() => void openDrawer(customer.id)}
                      className="cursor-pointer transition-colors hover:bg-teal-50/40"
                    >
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {customer.name || "Unnamed Customer"}
                        </p>
                        <p className="font-mono text-xs text-slate-500">
                          {customer.phone}
                        </p>
                      </td>
                      <td className="px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold ${stageInfo.pillClass}`}
                        >
                          {stageInfo.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-medium text-slate-700">
                        {customer.visitCount}
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-slate-900">
                        {formatMoney(customer.totalSpent, currency)}
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs text-slate-600">
                        <span className="font-semibold text-teal-700">
                          {customer.pointsBalance} pts
                        </span>
                        {customer.cashbackBalance > 0 && (
                          <span className="ml-1.5 text-slate-400">
                            · {formatMoney(customer.cashbackBalance, currency)}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs text-slate-500">
                        {formatDate(customer.lastVisitAt)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {data && data.total > 0 && (
          <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
            <span>
              Showing page <strong>{data.page}</strong> of{" "}
              <strong>{data.totalPages}</strong> ({data.total} customers)
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </button>
              <button
                type="button"
                disabled={page >= data.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50"
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Slide-Over Customer Profile Drawer */}
      {selectedId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/35 backdrop-blur-[1px]">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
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
                onClick={closeDrawer}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 space-y-6 overflow-y-auto p-6">
              {detailLoading || !detail ? (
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
      )}

      <RedeemRewardModal
        open={redeemOpen}
        onClose={() => setRedeemOpen(false)}
        initialCustomer={detail}
        currency={currency}
        onRedeemed={(updated) => {
          setDetail(updated);
          void loadCustomers();
        }}
      />
    </div>
  );
}
