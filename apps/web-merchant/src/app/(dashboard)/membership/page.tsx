"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  CreditCard,
  Crown,
  Plus,
  RefreshCw,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import {
  CreateMembershipPlanSchema,
  EnrollMembershipSchema,
  type CustomerMembershipDto,
  type MembershipOverviewDto,
  type MembershipPlanDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiClient } from "@/lib/api-client";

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

export default function MembershipPage() {
  const { merchant } = useAuth();
  const currency = merchant?.currency ?? "INR";

  const [overview, setOverview] = useState<MembershipOverviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [feedback, setFeedback] = useState<string | null>(null);

  // Create Plan Modal
  const [planModalOpen, setPlanModalOpen] = useState(false);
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

  async function handleCreatePlan(e: React.FormEvent) {
    e.preventDefault();
    setPlanError(null);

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
      setPlanName("");
      setPlanPrice("999");
      setPlanDuration("90");
      setPlanPerks("");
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
  const activeSubs = subscriptions.filter((s) => s.status === "ACTIVE").length;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Membership</h1>
          <p className="mt-1 text-sm text-slate-600">
            Create paid VIP membership tiers, enroll regulars, and manage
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
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-white px-3.5 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-50"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Enroll Subscriber
          </button>
          <button
            type="button"
            onClick={() => {
              setPlanError(null);
              setPlanModalOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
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

      {/* Plans Grid */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900">
            <Crown className="h-4 w-4 text-amber-500" />
            VIP Membership Plans ({plans.length})
          </h2>
          <span className="text-xs text-slate-500">
            {activeSubs} active subscriber{activeSubs === 1 ? "" : "s"}
          </span>
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <div className="h-40 animate-pulse rounded-2xl bg-slate-200" />
            <div className="h-40 animate-pulse rounded-2xl bg-slate-200" />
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
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {plans.map((plan) => (
              <div
                key={plan.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs ${
                  plan.isActive ? "border-slate-200" : "border-slate-200 opacity-65"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900">
                        {plan.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {plan.durationDays} days validity
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        plan.isActive
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {plan.isActive ? "Active" : "Paused"}
                    </span>
                  </div>

                  <p className="mt-4 text-2xl font-bold text-slate-900">
                    {formatMoney(plan.price, currency)}
                  </p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">
                    {plan.perksSummary}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-3.5 text-xs">
                  <span className="inline-flex items-center gap-1 font-medium text-slate-600">
                    <Users className="h-3.5 w-3.5 text-teal-600" />
                    {plan.activeSubscribersCount ?? 0} active
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleTogglePlan(plan)}
                      className="rounded-lg border border-slate-200 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-50"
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
            ))}
          </div>
        )}
      </section>

      {/* Subscribers Table */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h2 className="text-sm font-semibold text-slate-900">
            Subscribers ({subscriptions.length})
          </h2>
        </div>

        {subscriptions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-500">
            No customers enrolled yet. Click &ldquo;Enroll Subscriber&rdquo; to
            assign a VIP pass.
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
                {subscriptions.map((sub) => (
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
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          sub.status === "ACTIVE"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {sub.status}
                      </span>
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Create VIP Plan Modal */}
      {planModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-6 py-4">
              <h2 className="text-base font-semibold text-slate-900">
                Create VIP Membership Plan
              </h2>
              <button
                type="button"
                onClick={() => setPlanModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <form onSubmit={handleCreatePlan} className="space-y-4 p-6">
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
                  Perks Summary *
                </label>
                <textarea
                  rows={3}
                  value={planPerks}
                  onChange={(e) => setPlanPerks(e.target.value)}
                  placeholder="15% off every bill + free dessert on birthdays"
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
                  {planSaving ? "Creating..." : "Create Plan"}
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
