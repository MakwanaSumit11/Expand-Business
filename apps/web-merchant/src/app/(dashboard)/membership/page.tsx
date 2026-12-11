"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Crown,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  CreateMembershipPlanSchema,
  EnrollMembershipSchema,
  UpdateMembershipPlanSchema,
  type CustomerMembershipDto,
  type MembershipOverviewDto,
  type MembershipPlanDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiClient } from "@/lib/api-client";

type SubFilter = "ALL" | "ACTIVE" | "EXPIRING" | "EXPIRED";

const PASS_THEMES = [
  {
    header: "bg-gradient-to-br from-[#0F766E] via-[#0D9488] to-[#14B8A6] text-white",
    border: "border-teal-200/80",
    pill: "bg-white/20 text-white",
    accent: "text-teal-700",
  },
  {
    header: "bg-gradient-to-br from-[#92400E] via-[#B45309] to-[#D97706] text-white",
    border: "border-amber-200/80",
    pill: "bg-white/20 text-white",
    accent: "text-amber-700",
  },
  {
    header: "bg-gradient-to-br from-slate-900 via-slate-800 to-slate-700 text-white",
    border: "border-slate-300",
    pill: "bg-white/15 text-amber-200",
    accent: "text-slate-800",
  },
];

function formatMoney(amount: number, currency: string): string {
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

function parsePerkBullets(summary: string): string[] {
  return summary
    .split(/[\n,+•]+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function daysUntil(iso: string): number {
  const diff = new Date(iso).getTime() - Date.now();
  return Math.ceil(diff / (1000 * 60 * 60 * 24));
}

export default function MembershipPage() {
  const { merchant } = useAuth();
  const currency = merchant?.currency ?? "INR";

  const [overview, setOverview] = useState<MembershipOverviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create / Edit Plan Modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [planName, setPlanName] = useState("");
  const [planPrice, setPlanPrice] = useState("999");
  const [planDuration, setPlanDuration] = useState("90");
  const [planPerks, setPlanPerks] = useState("");
  const [planSaving, setPlanSaving] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  // Enroll Modal
  const [enrollModalOpen, setEnrollModalOpen] = useState(false);
  const [enrollPlanId, setEnrollPlanId] = useState("");
  const [enrollPhone, setEnrollPhone] = useState("");
  const [enrollName, setEnrollName] = useState("");
  const [enrolling, setEnrolling] = useState(false);
  const [enrollError, setEnrollError] = useState<string | null>(null);

  // Subscribers Filter
  const [subSearch, setSubSearch] = useState("");
  const [subFilter, setSubFilter] = useState<SubFilter>("ALL");
  const [renewingId, setRenewingId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getMembershipOverview();
      setOverview(res.data);
      setEnrollPlanId((prev) => prev || res.data.plans[0]?.id || "");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  function openCreatePlanModal() {
    setEditingPlanId(null);
    setPlanName("");
    setPlanPrice("999");
    setPlanDuration("90");
    setPlanPerks("");
    setPlanError(null);
    setPlanModalOpen(true);
  }

  function openEditPlanModal(plan: MembershipPlanDto) {
    setEditingPlanId(plan.id);
    setPlanName(plan.name);
    setPlanPrice(String(plan.price));
    setPlanDuration(String(plan.durationDays));
    setPlanPerks(plan.perksSummary);
    setPlanError(null);
    setPlanModalOpen(true);
  }

  async function handleSavePlan(e: React.FormEvent) {
    e.preventDefault();
    setPlanError(null);

    if (editingPlanId) {
      const parsed = UpdateMembershipPlanSchema.safeParse({
        id: editingPlanId,
        name: planName,
        price: Number(planPrice) || 0,
        durationDays: Number(planDuration) || 30,
        perksSummary: planPerks,
      });
      if (!parsed.success) {
        setPlanError(parsed.error.issues[0]?.message ?? "Check plan fields.");
        return;
      }

      setPlanSaving(true);
      try {
        await apiClient.updateMembershipPlan(parsed.data);
        setPlanModalOpen(false);
        setFeedback(`Updated VIP plan "${parsed.data.name}".`);
        await loadOverview();
      } catch (err) {
        setPlanError(
          err instanceof Error ? err.message : "Could not update plan."
        );
      } finally {
        setPlanSaving(false);
      }
      return;
    }

    const parsed = CreateMembershipPlanSchema.safeParse({
      name: planName,
      price: Number(planPrice) || 0,
      durationDays: Number(planDuration) || 30,
      perksSummary: planPerks,
      isActive: true,
    });
    if (!parsed.success) {
      setPlanError(parsed.error.issues[0]?.message ?? "Check plan fields.");
      return;
    }

    setPlanSaving(true);
    try {
      await apiClient.createMembershipPlan(parsed.data);
      setPlanModalOpen(false);
      setFeedback(`Created VIP plan "${parsed.data.name}".`);
      await loadOverview();
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : "Could not create plan."
      );
    } finally {
      setPlanSaving(false);
    }
  }

  async function handleTogglePlan(plan: MembershipPlanDto) {
    await apiClient.updateMembershipPlan({
      id: plan.id,
      isActive: !plan.isActive,
    });
    await loadOverview();
  }

  async function handleEnroll(e: React.FormEvent) {
    e.preventDefault();
    setEnrollError(null);

    const parsed = EnrollMembershipSchema.safeParse({
      planId: enrollPlanId,
      phone: enrollPhone,
      customerName: enrollName.trim() || undefined,
    });
    if (!parsed.success) {
      setEnrollError(
        parsed.error.issues[0]?.message ?? "Check customer phone and plan."
      );
      return;
    }

    setEnrolling(true);
    try {
      const res = await apiClient.enrollMembership(parsed.data);
      setEnrollModalOpen(false);
      setEnrollPhone("");
      setEnrollName("");
      setFeedback(
        `Enrolled ${
          res.data.customerName || res.data.customerPhone
        } in ${res.data.planName}!`
      );
      await loadOverview();
    } catch (err) {
      setEnrollError(
        err instanceof Error ? err.message : "Could not enroll subscriber."
      );
    } finally {
      setEnrolling(false);
    }
  }

  async function handleRenew(sub: CustomerMembershipDto) {
    setRenewingId(sub.id);
    setFeedback(null);
    try {
      await apiClient.enrollMembership({
        planId: sub.planId,
        customerId: sub.customerId,
      });
      setFeedback(
        `Renewed ${sub.planName} for ${sub.customerName || sub.customerPhone}.`
      );
      await loadOverview();
    } finally {
      setRenewingId(null);
    }
  }

  const plans = overview?.plans ?? [];
  const subscriptions = overview?.subscriptions ?? [];
  const activeSubsList = subscriptions.filter((s) => s.status === "ACTIVE");
  const expiringSoonCount = activeSubsList.filter((s) => {
    const d = daysUntil(s.expiresAt);
    return d >= 0 && d <= 7;
  }).length;
  const activePassValue = activeSubsList.reduce(
    (sum, s) => sum + s.planPrice,
    0
  );

  const filteredSubscriptions = subscriptions.filter((sub) => {
    const d = daysUntil(sub.expiresAt);
    if (subFilter === "ACTIVE" && sub.status !== "ACTIVE") return false;
    if (
      subFilter === "EXPIRING" &&
      !(sub.status === "ACTIVE" && d >= 0 && d <= 7)
    ) {
      return false;
    }
    if (subFilter === "EXPIRED" && sub.status !== "EXPIRED") return false;

    const q = subSearch.trim().toLowerCase();
    if (q) {
      return (
        (sub.customerName?.toLowerCase().includes(q) ?? false) ||
        sub.customerPhone.toLowerCase().includes(q) ||
        sub.planName.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Membership</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create designer VIP pass tiers, enroll regulars, and track
            subscription renewals.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            disabled={plans.length === 0}
            onClick={() => {
              setEnrollError(null);
              setEnrollModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-white px-3.5 py-2 text-xs font-semibold text-teal-700 transition hover:bg-teal-50 disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Enroll Subscriber
          </button>
          <button
            type="button"
            onClick={openCreatePlanModal}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Create VIP Plan
          </button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{feedback}</span>
        </div>
      )}

      {/* KPI Summary Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">VIP Pass Tiers</p>
            <Crown className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {plans.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {plans.filter((p) => p.isActive).length} currently active
          </p>
        </div>
        <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-white to-teal-50/40 p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">
              Active Subscribers
            </p>
            <Users className="h-4 w-4 text-teal-600" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-teal-700">
            {activeSubsList.length}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Enrolled VIP members
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-200/80 bg-gradient-to-br from-white to-emerald-50/40 p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">
              Active Pass Value
            </p>
            <Sparkles className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatMoney(activePassValue, currency)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Upfront subscription revenue
          </p>
        </div>
        <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-white to-amber-50/40 p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">
              Expiring in 7 Days
            </p>
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-amber-600">
            {expiringSoonCount}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Ready for quick renewal
          </p>
        </div>
      </div>

      {/* Designer VIP Pass Cards Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Crown className="h-4 w-4 text-amber-500" />
            VIP Membership Passes ({plans.length})
          </h2>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="h-56 animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-56 animate-pulse rounded-2xl bg-slate-200" />
          </div>
        ) : plans.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <CreditCard className="mx-auto h-8 w-8 text-teal-600" />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              No membership plans yet
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Launch a 90-day or annual VIP pass to unlock recurring upfront
              revenue.
            </p>
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan, idx) => {
              const theme = PASS_THEMES[idx % PASS_THEMES.length];
              const perks = parsePerkBullets(plan.perksSummary);
              return (
                <div
                  key={plan.id}
                  className={`group flex flex-col justify-between overflow-hidden rounded-2xl border bg-white shadow-xs transition-all duration-200 hover:-translate-y-1 hover:shadow-lg ${
                    theme.border
                  } ${plan.isActive ? "" : "opacity-65"}`}
                >
                  <div>
                    {/* Metallic Pass Header */}
                    <div className={`relative overflow-hidden p-5 ${theme.header}`}>
                      <Crown className="pointer-events-none absolute -right-3 -bottom-3 h-20 w-20 opacity-15 transition-transform duration-300 group-hover:scale-110 group-hover:rotate-6" />
                      <div className="relative flex items-start justify-between gap-2">
                        <div>
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${theme.pill}`}
                          >
                            {plan.durationDays} Days Pass
                          </span>
                          <h3 className="mt-2 text-lg font-bold leading-snug">
                            {plan.name}
                          </h3>
                        </div>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                            plan.isActive
                              ? "bg-emerald-400/25 text-white"
                              : "bg-black/25 text-white/80"
                          }`}
                        >
                          {plan.isActive ? "Active" : "Paused"}
                        </span>
                      </div>

                      <div className="relative mt-4 flex items-baseline gap-1">
                        <span className="text-2xl font-extrabold tracking-tight">
                          {formatMoney(plan.price, currency)}
                        </span>
                        <span className="text-xs opacity-75">
                          / {plan.durationDays}d
                        </span>
                      </div>
                    </div>

                    {/* Bulleted Perks */}
                    <div className="p-5 space-y-2">
                      <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                        Member Benefits
                      </p>
                      <ul className="space-y-1.5">
                        {perks.map((perk, pIdx) => (
                          <li
                            key={pIdx}
                            className="flex items-start gap-2 text-xs text-slate-700"
                          >
                            <Check
                              className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${theme.accent}`}
                            />
                            <span>{perk}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 text-xs">
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                      <Users className={`h-3.5 w-3.5 ${theme.accent}`} />
                      {plan.activeSubscribersCount ?? 0} active
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditPlanModal(plan)}
                        title="Edit plan"
                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleTogglePlan(plan)}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {plan.isActive ? "Pause" : "Activate"}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEnrollPlanId(plan.id);
                          setEnrollError(null);
                          setEnrollModalOpen(true);
                        }}
                        className="rounded-lg bg-teal-600 px-2.5 py-1 font-semibold text-white hover:bg-teal-700"
                      >
                        Enroll
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Subscribers Table with Search & Status Filter */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Subscribers ({filteredSubscriptions.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={subSearch}
                onChange={(e) => setSubSearch(e.target.value)}
                placeholder="Search member or plan..."
                className="w-48 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-800 outline-none focus:border-teal-600 focus:bg-white"
              />
            </div>
            <select
              value={subFilter}
              onChange={(e) => setSubFilter(e.target.value as SubFilter)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="EXPIRING">Expiring Soon (&le;7d)</option>
              <option value="EXPIRED">Expired</option>
            </select>
          </div>
        </div>

        {filteredSubscriptions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            {subscriptions.length === 0
              ? 'No customers enrolled yet. Click "Enroll Subscriber" to assign a VIP pass.'
              : "No subscribers match your search or status filter."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Plan</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Expires On</th>
                  <th className="px-4 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSubscriptions.map((sub) => {
                  const daysLeft = daysUntil(sub.expiresAt);
                  const expiringSoon =
                    sub.status === "ACTIVE" && daysLeft >= 0 && daysLeft <= 7;
                  return (
                    <tr key={sub.id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {sub.customerName || "Unnamed Customer"}
                        </p>
                        <p className="font-mono text-xs text-slate-500">
                          {sub.customerPhone}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <span className="font-semibold text-slate-800">
                          {sub.planName}
                        </span>
                        <span className="ml-1.5 text-slate-400">
                          ({formatMoney(sub.planPrice, currency)})
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-1.5">
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                              sub.status === "ACTIVE"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {sub.status}
                          </span>
                          {expiringSoon && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-semibold text-amber-800">
                              {daysLeft === 0
                                ? "Today"
                                : `${daysLeft}d left`}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-slate-600">
                        {new Date(sub.expiresAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric",
                        })}
                      </td>
                      <td className="px-4 py-3.5 text-right">
                        <button
                          type="button"
                          disabled={renewingId === sub.id}
                          onClick={() => void handleRenew(sub)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                        >
                          <RefreshCw className="h-3 w-3" />
                          {renewingId === sub.id ? "Renewing..." : "Renew"}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create / Edit VIP Plan Modal */}
      {planModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                {editingPlanId
                  ? "Edit VIP Membership Plan"
                  : "Create VIP Membership Plan"}
              </h2>
              <button
                type="button"
                onClick={() => setPlanModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleSavePlan} className="space-y-4 p-6">
              {planError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {planError}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Plan Name *
                </label>
                <input
                  type="text"
                  value={planName}
                  onChange={(e) => setPlanName(e.target.value)}
                  placeholder="e.g. Gold Brew Pass"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Price ({currency})
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={planPrice}
                    onChange={(e) => setPlanPrice(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Duration (Days)
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={planDuration}
                    onChange={(e) => setPlanDuration(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Perks Summary (separate perks with + or comma) *
                </label>
                <textarea
                  rows={3}
                  value={planPerks}
                  onChange={(e) => setPlanPerks(e.target.value)}
                  placeholder="15% off every bill + Free dessert on birthdays + Priority seating"
                  className="w-full rounded-lg border border-slate-300 p-3 text-sm text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPlanModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={planSaving}
                  className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {planSaving
                    ? "Saving..."
                    : editingPlanId
                      ? "Save Changes"
                      : "Create Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Enroll Customer Modal */}
      {enrollModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Enroll VIP Subscriber
              </h2>
              <button
                type="button"
                onClick={() => setEnrollModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleEnroll} className="space-y-4 p-6">
              {enrollError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                  {enrollError}
                </div>
              )}
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Select Plan
                </label>
                <select
                  value={enrollPlanId}
                  onChange={(e) => setEnrollPlanId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  {plans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({formatMoney(p.price, currency)} ·{" "}
                      {p.durationDays}d)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Customer Mobile Number *
                </label>
                <input
                  type="tel"
                  value={enrollPhone}
                  onChange={(e) => setEnrollPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Customer Name (Optional)
                </label>
                <input
                  type="text"
                  value={enrollName}
                  onChange={(e) => setEnrollName(e.target.value)}
                  placeholder="Priya Sharma"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEnrollModalOpen(false)}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={enrolling}
                  className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {enrolling ? "Enrolling..." : "Confirm Enrollment"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
