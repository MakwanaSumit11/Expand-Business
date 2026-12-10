"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Save,
  Share2,
  Trophy,
  UserPlus,
} from "lucide-react";
import {
  UpdateReferralRulesSchema,
  type ReferralSummaryDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiClient } from "@/lib/api-client";

const CUSTOMER_APP_URL =
  process.env.NEXT_PUBLIC_CUSTOMER_APP_URL?.replace(/\/$/, "") ||
  "http://localhost:3001";

export default function ReferralsPage() {
  const { merchant } = useAuth();
  const storeSlug = merchant?.slug ?? "my-store";
  const currency = merchant?.currency ?? "INR";

  const [summary, setSummary] = useState<ReferralSummaryDto | null>(null);
  const [loading, setLoading] = useState(true);

  const [isActive, setIsActive] = useState(true);
  const [referrerPoints, setReferrerPoints] = useState("150");
  const [refereePoints, setRefereePoints] = useState("100");
  const [minOrderAmount, setMinOrderAmount] = useState("0");

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  const sharePageUrl = `${CUSTOMER_APP_URL}/${storeSlug}/refer`;

  const loadReferrals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getReferralsSummary();
      setSummary(res.data);
      setIsActive(res.data.rules.isActive);
      setReferrerPoints(String(res.data.rules.referrerPoints));
      setRefereePoints(String(res.data.rules.refereePoints));
      setMinOrderAmount(String(res.data.rules.minOrderAmount ?? 0));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadReferrals();
  }, [loadReferrals]);

  async function handleSaveRules(e: React.FormEvent) {
    e.preventDefault();
    setFeedback(null);

    const parsed = UpdateReferralRulesSchema.safeParse({
      isActive,
      referrerPoints: Number(referrerPoints) || 0,
      refereePoints: Number(refereePoints) || 0,
      minOrderAmount: Number(minOrderAmount) || 0,
    });
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check referral reward rules.",
      });
      return;
    }

    setSaving(true);
    try {
      const res = await apiClient.updateReferralRules(parsed.data);
      setSummary((prev) => (prev ? { ...prev, rules: res.data } : prev));
      setFeedback({
        type: "success",
        text: "Dual-sided referral rewards saved.",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not save rules.",
      });
    } finally {
      setSaving(false);
    }
  }

  async function copyShareUrl() {
    try {
      await navigator.clipboard.writeText(sharePageUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  const stats = summary?.stats ?? {
    totalReferrals: 0,
    completedReferrals: 0,
    pendingReferrals: 0,
    totalPointsAwarded: 0,
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Referrals</h1>
          <p className="mt-1 text-sm text-slate-600">
            Reward loyal customers and their friends with automatic points when
            a referral code is claimed.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void copyShareUrl()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            {copied ? "Copied Link" : "Copy Share Page"}
          </button>
          <a
            href={sharePageUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            Open Microsite
          </a>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            Total Invites / Codes
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {stats.totalReferrals}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            Completed Referrals
          </p>
          <p className="mt-1 text-2xl font-bold text-teal-700">
            {stats.completedReferrals}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            Pending / Potential
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-600">
            {stats.pendingReferrals}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            Total Points Awarded
          </p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {stats.totalPointsAwarded} pts
          </p>
        </div>
      </div>

      {/* Rules Configurator */}
      <form
        onSubmit={handleSaveRules}
        className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
              <Share2 className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Dual-Sided Referral Reward Rules
              </h2>
              <p className="text-xs text-slate-500">
                Both the referring customer and their new friend receive points.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-600"
              />
              <span>{isActive ? "Active" : "Paused"}</span>
            </label>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? "Saving..." : "Save Rules"}
            </button>
          </div>
        </div>

        {feedback && (
          <div
            className={`flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-xs font-medium ${
              feedback.type === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-rose-200 bg-rose-50 text-rose-700"
            }`}
          >
            {feedback.type === "success" && (
              <CheckCircle2 className="h-4 w-4 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Referrer Reward (Points)
            </label>
            <input
              type="number"
              min="0"
              value={referrerPoints}
              onChange={(e) => setReferrerPoints(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Friend Welcome (Points)
            </label>
            <input
              type="number"
              min="0"
              value={refereePoints}
              onChange={(e) => setRefereePoints(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
              Min. Qualifying Bill ({currency})
            </label>
            <input
              type="number"
              min="0"
              value={minOrderAmount}
              onChange={(e) => setMinOrderAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
            />
          </div>
        </div>
      </form>

      {/* Leaderboard & Recent Activity */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <div className="mb-4 flex items-center gap-2">
            <Trophy className="h-4 w-4 text-amber-500" />
            <h3 className="text-sm font-semibold text-slate-900">
              Top Referrers Leaderboard
            </h3>
          </div>

          {loading ? (
            <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
          ) : (summary?.leaderboard.length ?? 0) === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              No completed referrals yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary?.leaderboard.map((row, idx) => (
                <div
                  key={row.customerId}
                  className="flex items-center justify-between py-3 text-xs"
                >
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-50 font-bold text-amber-700">
                      {idx + 1}
                    </span>
                    <div>
                      <p className="font-semibold text-slate-900">
                        {row.name || row.phone}
                      </p>
                      <p className="font-mono text-[11px] text-slate-400">
                        {row.referralCode || row.phone}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="font-bold text-teal-700">
                      {row.completedCount} friends
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {row.pointsEarned} pts
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center gap-2">
            <UserPlus className="h-4 w-4 text-teal-600" />
            <h3 className="text-sm font-semibold text-slate-900">
              Recent Referral Activity
            </h3>
          </div>

          {loading ? (
            <div className="h-32 animate-pulse rounded-xl bg-slate-100" />
          ) : (summary?.recentReferrals.length ?? 0) === 0 ? (
            <p className="rounded-xl border border-dashed border-slate-200 p-6 text-center text-xs text-slate-500">
              Share your referral microsite link to track incoming claims.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {summary?.recentReferrals.map((ref) => (
                <div
                  key={ref.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs"
                >
                  <div>
                    <p className="font-semibold text-slate-900">
                      {ref.referrerName || ref.referrerPhone}
                      {ref.refereeName || ref.refereePhone
                        ? ` → ${ref.refereeName || ref.refereePhone}`
                        : ""}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      Code: {ref.code} ·{" "}
                      {new Date(ref.createdAt).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                      })}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-700">
                      <Award className="h-3.5 w-3.5 text-teal-600" />
                      {ref.rewardPoints} pts
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        ref.status === "COMPLETED"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-amber-50 text-amber-800"
                      }`}
                    >
                      {ref.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
