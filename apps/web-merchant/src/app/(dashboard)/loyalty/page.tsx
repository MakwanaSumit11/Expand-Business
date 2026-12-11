"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Coins,
  Footprints,
  Gift,
  Pencil,
  Percent,
  Plus,
  Power,
  Save,
  Smartphone,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  UpsertLoyaltyProgramSchema,
  type CashbackModeDto,
  type CashbackTierDto,
  type LoyaltyProgramDto,
  type LoyaltyRewardTierDto,
  type LoyaltyTypeDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiClient } from "@/lib/api-client";

const LOYALTY_MODES: Array<{
  type: LoyaltyTypeDto;
  title: string;
  subtitle: string;
  badge: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    type: "CASHBACK",
    title: "Cashback",
    subtitle: "Reward a percentage of every bill directly as store wallet credit.",
    badge: "Instant value",
    icon: Percent,
  },
  {
    type: "AMOUNT_SPENT",
    title: "Amount Spent",
    subtitle: "Award points proportional to bill value and unlock tiered rewards.",
    badge: "Most popular",
    icon: Coins,
  },
  {
    type: "VISIT_MADE",
    title: "Visit Made",
    subtitle: "Award fixed points on every visit regardless of order size.",
    badge: "Great for cafes",
    icon: Footprints,
  },
];

export default function LoyaltyPage() {
  const { merchant } = useAuth();
  const currency = merchant?.currency ?? "INR";
  const primaryColor = merchant?.primaryColor || "#0D9488";

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [togglingType, setTogglingType] = useState<LoyaltyTypeDto | null>(null);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const [programsByType, setProgramsByType] = useState<
    Partial<Record<LoyaltyTypeDto, LoyaltyProgramDto>>
  >({});
  const [type, setType] = useState<LoyaltyTypeDto>("AMOUNT_SPENT");
  const [isActive, setIsActive] = useState(false);
  const [cashbackMode, setCashbackMode] = useState<CashbackModeDto>("BASIC");
  const [percent, setPercent] = useState("10");
  const [tiers, setTiers] = useState<CashbackTierDto[]>([
    { minLifetimeSpend: 0, percent: 5 },
    { minLifetimeSpend: 5000, percent: 8 },
    { minLifetimeSpend: 15000, percent: 12 },
  ]);
  const [spendUnit, setSpendUnit] = useState("100");
  const [pointsPerUnit, setPointsPerUnit] = useState("10");
  const [pointsPerVisit, setPointsPerVisit] = useState("25");
  const [rewards, setRewards] = useState<LoyaltyRewardTierDto[]>([]);

  // Quick add / edit reward state
  const [newRewardTitle, setNewRewardTitle] = useState("");
  const [newRewardPoints, setNewRewardPoints] = useState("150");
  const [newRewardDesc, setNewRewardDesc] = useState("");
  const [editingRewardId, setEditingRewardId] = useState<string | null>(null);

  const applyProgramToEditor = useCallback((p: LoyaltyProgramDto) => {
    setType(p.type);
    setIsActive(p.isActive);
    setCashbackMode(p.cashbackMode ?? "BASIC");
    if (p.rulesConfig?.percent !== undefined) {
      setPercent(String(p.rulesConfig.percent));
    }
    if (p.rulesConfig?.tiers?.length) {
      setTiers(p.rulesConfig.tiers);
    }
    if (p.rulesConfig?.spendUnit !== undefined) {
      setSpendUnit(String(p.rulesConfig.spendUnit));
    }
    if (p.rulesConfig?.pointsPerUnit !== undefined) {
      setPointsPerUnit(String(p.rulesConfig.pointsPerUnit));
    }
    if (p.rulesConfig?.pointsPerVisit !== undefined) {
      setPointsPerVisit(String(p.rulesConfig.pointsPerVisit));
    }
    setRewards(p.rewardsCatalog ?? []);
  }, []);

  const loadPrograms = useCallback(
    async (preferredType?: LoyaltyTypeDto) => {
      try {
        const res = await apiClient.getLoyaltyPrograms();
        const map: Partial<Record<LoyaltyTypeDto, LoyaltyProgramDto>> = {};
        for (const prog of res.data.programs) {
          if (!map[prog.type]) {
            map[prog.type] = prog;
          }
        }
        setProgramsByType(map);

        const target =
          (preferredType ? map[preferredType] : undefined) ??
          res.data.program ??
          res.data.programs[0] ??
          null;

        if (target) {
          applyProgramToEditor(target);
        } else {
          setIsActive(false);
        }
      } finally {
        setLoading(false);
      }
    },
    [applyProgramToEditor]
  );

  useEffect(() => {
    void loadPrograms();
  }, [loadPrograms]);

  function handleSelectType(nextType: LoyaltyTypeDto) {
    setType(nextType);
    setFeedback(null);
    const saved = programsByType[nextType];
    if (saved) {
      applyProgramToEditor(saved);
    } else {
      setIsActive(false);
    }
  }

  function buildPayloadForType(
    targetType: LoyaltyTypeDto,
    targetActive: boolean
  ) {
    const existing = programsByType[targetType];
    const useCurrentEditor = targetType === type;

    const rulesConfig = useCurrentEditor
      ? {
          percent: Number(percent) || 10,
          tiers,
          spendUnit: Number(spendUnit) || 100,
          pointsPerUnit: Number(pointsPerUnit) || 10,
          pointsPerVisit: Number(pointsPerVisit) || 25,
        }
      : {
          percent: existing?.rulesConfig?.percent ?? (Number(percent) || 10),
          tiers: existing?.rulesConfig?.tiers ?? tiers,
          spendUnit:
            existing?.rulesConfig?.spendUnit ?? (Number(spendUnit) || 100),
          pointsPerUnit:
            existing?.rulesConfig?.pointsPerUnit ??
            (Number(pointsPerUnit) || 10),
          pointsPerVisit:
            existing?.rulesConfig?.pointsPerVisit ??
            (Number(pointsPerVisit) || 25),
        };

    return {
      type: targetType,
      cashbackMode:
        targetType === "CASHBACK"
          ? useCurrentEditor
            ? cashbackMode
            : (existing?.cashbackMode ?? cashbackMode)
          : null,
      isActive: targetActive,
      rulesConfig,
      rewardsCatalog: useCurrentEditor
        ? rewards
        : (existing?.rewardsCatalog ?? []),
    };
  }

  async function handleToggleProgram(
    targetType: LoyaltyTypeDto,
    nextActive: boolean
  ) {
    setFeedback(null);
    const payload = buildPayloadForType(targetType, nextActive);
    const parsed = UpsertLoyaltyProgramSchema.safeParse(payload);
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check loyalty settings.",
      });
      return;
    }

    setTogglingType(targetType);
    try {
      await apiClient.saveLoyaltyProgram(parsed.data);
      await loadPrograms(targetType);
      const label =
        LOYALTY_MODES.find((m) => m.type === targetType)?.title ?? targetType;
      setFeedback({
        type: "success",
        text: nextActive
          ? `${label} activated. Only ${label} is now active.`
          : `${label} deactivated.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text:
          err instanceof Error ? err.message : "Failed to update program status.",
      });
    } finally {
      setTogglingType(null);
    }
  }

  function handleAddOrSaveReward() {
    if (!newRewardTitle.trim()) return;
    const cost = Math.max(1, Number(newRewardPoints) || 100);
    if (editingRewardId) {
      setRewards((prev) =>
        prev.map((r) =>
          r.id === editingRewardId
            ? {
                ...r,
                title: newRewardTitle.trim(),
                pointsCost: cost,
                description: newRewardDesc.trim() || undefined,
              }
            : r
        )
      );
      setEditingRewardId(null);
    } else {
      setRewards((prev) => [
        ...prev,
        {
          id: `rew_${Date.now()}`,
          title: newRewardTitle.trim(),
          pointsCost: cost,
          description: newRewardDesc.trim() || undefined,
        },
      ]);
    }
    setNewRewardTitle("");
    setNewRewardPoints("150");
    setNewRewardDesc("");
  }

  function startEditReward(reward: LoyaltyRewardTierDto) {
    setEditingRewardId(reward.id);
    setNewRewardTitle(reward.title);
    setNewRewardPoints(String(reward.pointsCost));
    setNewRewardDesc(reward.description ?? "");
  }

  function applyRewardPreset(title: string, pointsCost: number, description: string) {
    setRewards((prev) => {
      if (prev.some((r) => r.title.toLowerCase() === title.toLowerCase())) {
        return prev;
      }
      return [
        ...prev,
        {
          id: `rew_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          title,
          pointsCost,
          description,
        },
      ];
    });
  }

  function removeReward(id: string) {
    setRewards((prev) => prev.filter((r) => r.id !== id));
    if (editingRewardId === id) {
      setEditingRewardId(null);
      setNewRewardTitle("");
      setNewRewardPoints("150");
      setNewRewardDesc("");
    }
  }

  function handleBasicPercentChange(raw: string) {
    if (raw === "") {
      setPercent("");
      return;
    }
    const num = Number(raw);
    if (Number.isFinite(num) && num > 100) {
      setPercent("100");
      setFeedback({
        type: "error",
        text: "Cashback percentage cannot exceed 100%.",
      });
      return;
    }
    setPercent(raw);
  }

  function updateTier(index: number, patch: Partial<CashbackTierDto>) {
    if (patch.percent !== undefined && patch.percent > 100) {
      patch = { ...patch, percent: 100 };
      setFeedback({
        type: "error",
        text: "Cashback percentage cannot exceed 100%.",
      });
    }
    setTiers((prev) =>
      prev.map((tier, idx) => (idx === index ? { ...tier, ...patch } : tier))
    );
  }

  function addTier() {
    const lastMin = tiers[tiers.length - 1]?.minLifetimeSpend ?? 0;
    const lastPct = tiers[tiers.length - 1]?.percent ?? 5;
    setTiers((prev) => [
      ...prev,
      { minLifetimeSpend: lastMin + 5000, percent: Math.min(100, lastPct + 3) },
    ]);
  }

  function removeTier(index: number) {
    if (tiers.length <= 1) return;
    setTiers((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSave() {
    setFeedback(null);

    const payload = {
      type,
      cashbackMode: type === "CASHBACK" ? cashbackMode : null,
      isActive,
      rulesConfig: {
        percent: Number(percent) || 10,
        tiers,
        spendUnit: Number(spendUnit) || 100,
        pointsPerUnit: Number(pointsPerUnit) || 10,
        pointsPerVisit: Number(pointsPerVisit) || 25,
      },
      rewardsCatalog: rewards,
    };

    const parsed = UpsertLoyaltyProgramSchema.safeParse(payload);
    if (!parsed.success) {
      setFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check your loyalty settings.",
      });
      return;
    }

    setSaving(true);
    try {
      await apiClient.saveLoyaltyProgram(parsed.data);
      await loadPrograms(type);
      setFeedback({
        type: "success",
        text: isActive
          ? "Loyalty program saved and activated."
          : "Loyalty program saved (currently paused).",
      });
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save loyalty.",
      });
    } finally {
      setSaving(false);
    }
  }

  function getPreviewHeadline(): string {
    if (type === "CASHBACK") {
      if (cashbackMode === "BASIC") {
        return `Earn ${percent || 10}% instant cashback on every bill`;
      }
      const topPct = Math.max(...tiers.map((t) => t.percent));
      return `Unlock up to ${topPct}% cashback as your lifetime spend grows`;
    }
    if (type === "VISIT_MADE") {
      return `Earn ${pointsPerVisit || 25} points on every store visit`;
    }
    return `Earn ${pointsPerUnit || 10} points per ${currency} ${spendUnit || 100} spent`;
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        <div className="h-8 w-56 animate-pulse rounded bg-slate-200" />
        <div className="h-72 animate-pulse rounded-xl bg-slate-200" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Activate Loyalty
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Pick how customers earn rewards at billing and preview their live
            mobile loyalty pass.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsActive((v) => !v)}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-all ${
              isActive
                ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                : "border-slate-200 bg-white text-slate-600"
            }`}
          >
            <span
              className={`h-2 w-2 rounded-full ${
                isActive ? "bg-emerald-500 animate-pulse" : "bg-slate-400"
              }`}
            />
            <span>{isActive ? "Program Active" : "Program Paused"}</span>
          </button>

          <button
            type="button"
            disabled={saving}
            onClick={() => void handleSave()}
            className="inline-flex items-center gap-2 rounded-xl bg-teal-600 px-4 py-2 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-700 disabled:opacity-60"
          >
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save Loyalty Program"}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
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

      {/* 3-Column Mode Selector with Individual Activate/Deactivate Controls */}
      <div className="grid gap-4 md:grid-cols-3">
        {LOYALTY_MODES.map((mode) => {
          const Icon = mode.icon;
          const selected = type === mode.type;
          const savedProgram = programsByType[mode.type];
          const modeActive = Boolean(savedProgram?.isActive);
          const isToggling = togglingType === mode.type;
          return (
            <div
              key={mode.type}
              role="button"
              tabIndex={0}
              onClick={() => handleSelectType(mode.type)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  handleSelectType(mode.type);
                }
              }}
              className={`group flex cursor-pointer flex-col items-start rounded-2xl border p-5 text-left transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${
                selected
                  ? "border-teal-600 bg-gradient-to-br from-white via-teal-50/40 to-cyan-50/60 ring-2 ring-teal-100 shadow-sm"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <div
                  className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                    selected
                      ? "bg-teal-600 text-white"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                </div>
                <div className="flex items-center gap-1.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                      modeActive
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {modeActive ? "Active" : "Inactive"}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                      selected
                        ? "bg-teal-600 text-white"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {mode.badge}
                  </span>
                </div>
              </div>
              <h2 className="mt-4 text-base font-semibold text-slate-900">
                {mode.title}
              </h2>
              <p className="mt-1 flex-1 text-xs leading-relaxed text-slate-600">
                {mode.subtitle}
              </p>

              <div
                className="mt-4 flex w-full items-center justify-between border-t border-slate-100 pt-3"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="text-[11px] font-medium text-slate-500">
                  {savedProgram ? "Configured" : "Default rules"}
                </span>
                <button
                  type="button"
                  disabled={isToggling || saving}
                  onClick={() =>
                    void handleToggleProgram(mode.type, !modeActive)
                  }
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    modeActive
                      ? "border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
                      : "bg-teal-600 text-white hover:bg-teal-700"
                  }`}
                >
                  <Power className="h-3 w-3" />
                  {isToggling
                    ? "Updating..."
                    : modeActive
                      ? "Deactivate"
                      : "Activate"}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Configurator + Live Mobile Preview */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          {/* Earning Rules Card */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-slate-900">
                Earning Rules
              </h3>
              <span className="rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-700">
                {type === "CASHBACK"
                  ? cashbackMode === "BASIC"
                    ? `${Math.min(100, Number(percent) || 0)}% Cashback Rate`
                    : `Up to ${Math.min(100, Math.max(...tiers.map((t) => t.percent)))}% Tiered Cashback`
                  : type === "VISIT_MADE"
                    ? `${pointsPerVisit || 25} pts / visit`
                    : `${pointsPerUnit || 10} pts / ${currency} ${spendUnit || 100}`}
              </span>
            </div>

            {type === "CASHBACK" && (
              <div className="mt-4 space-y-5">
                <div className="inline-flex rounded-lg bg-slate-100 p-1">
                  <button
                    type="button"
                    onClick={() => setCashbackMode("BASIC")}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      cashbackMode === "BASIC"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Basic (Flat %)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCashbackMode("LIFETIME_SPENT")}
                    className={`rounded-md px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                      cashbackMode === "LIFETIME_SPENT"
                        ? "bg-white text-slate-900 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Lifetime Spent Tiers
                  </button>
                </div>

                {cashbackMode === "BASIC" ? (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Cashback Percentage (% · Max 100%)
                    </label>
                    <input
                      type="number"
                      min="0.5"
                      max="100"
                      step="0.5"
                      value={percent}
                      onChange={(e) => handleBasicPercentChange(e.target.value)}
                      className="w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                    <p className="mt-1.5 text-xs text-slate-500">
                      Example: On a {currency} 1,000 bill, customer gets{" "}
                      <strong>
                        {currency}{" "}
                        {((1000 * Math.min(100, Number(percent) || 0)) / 100).toFixed(0)}
                      </strong>{" "}
                      in cashback (capped at 100%).
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                        Lifetime Spend Cashback Tiers
                      </span>
                      <button
                        type="button"
                        onClick={addTier}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Plus className="h-3.5 w-3.5" />
                        Add Tier
                      </button>
                    </div>
                    <div className="space-y-2">
                      {tiers.map((tier, idx) => (
                        <div
                          key={idx}
                          className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3"
                        >
                          <div className="flex items-center gap-2 text-xs text-slate-600">
                            <span>Min Spend ({currency})</span>
                            <input
                              type="number"
                              min="0"
                              value={tier.minLifetimeSpend}
                              onChange={(e) =>
                                updateTier(idx, {
                                  minLifetimeSpend: Number(e.target.value) || 0,
                                })
                              }
                              className="w-28 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
                            />
                          </div>
                          <div className="flex items-center gap-2 text-xs text-slate-600">
                            <span>Cashback % (max 100)</span>
                            <input
                              type="number"
                              min="0.5"
                              max="100"
                              step="0.5"
                              value={tier.percent}
                              onChange={(e) =>
                                updateTier(idx, {
                                  percent: Math.min(
                                    100,
                                    Number(e.target.value) || 1
                                  ),
                                })
                              }
                              className="w-20 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm text-slate-900"
                            />
                          </div>
                          {tiers.length > 1 && (
                            <button
                              type="button"
                              onClick={() => removeTier(idx)}
                              className="ml-auto rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {type === "AMOUNT_SPENT" && (
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Every Spend Amount ({currency})
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={spendUnit}
                    onChange={(e) => setSpendUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Points Awarded
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={pointsPerUnit}
                    onChange={(e) => setPointsPerUnit(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
                  />
                </div>
                <p className="text-xs text-slate-500 sm:col-span-2">
                  Example: A {currency} 500 bill earns{" "}
                  <strong>
                    {Math.floor(500 / (Number(spendUnit) || 100)) *
                      (Number(pointsPerUnit) || 10)}{" "}
                    points
                  </strong>
                  .
                </p>
              </div>
            )}

            {type === "VISIT_MADE" && (
              <div className="mt-4">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Points Per Visit
                </label>
                <input
                  type="number"
                  min="1"
                  value={pointsPerVisit}
                  onChange={(e) => setPointsPerVisit(e.target.value)}
                  className="w-40 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
                />
                <p className="mt-1.5 text-xs text-slate-500">
                  Every completed order or QR check-in grants{" "}
                  <strong>{pointsPerVisit || 0} points</strong>.
                </p>
              </div>
            )}
          </div>

          {/* Rewards Catalog (for Points modes, or bonus perks) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Rewards Catalog
                </h3>
                <p className="text-xs text-slate-500">
                  {type === "CASHBACK"
                    ? "Optional milestone perks visible alongside cashback balance."
                    : "Customers can redeem these rewards in-store or via QR wallet."}
                </p>
              </div>
              <Gift className="h-5 w-5 text-teal-600" />
            </div>

            <div className="mt-3 flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] font-medium text-slate-500">
                Quick presets:
              </span>
              {[
                { title: "Free Coffee / Drink", pts: 100, desc: "Complimentary beverage" },
                { title: "Free Dessert", pts: 150, desc: "Any dessert on the house" },
                { title: `${currency} 100 Off`, pts: 200, desc: "Valid on orders above 499" },
                { title: "10% VIP Discount", pts: 120, desc: "Applicable on total bill" },
              ].map((preset) => (
                <button
                  key={preset.title}
                  type="button"
                  onClick={() =>
                    applyRewardPreset(preset.title, preset.pts, preset.desc)
                  }
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                >
                  + {preset.title} ({preset.pts} pts)
                </button>
              ))}
            </div>

            <div className="mt-4 space-y-2.5">
              {rewards.map((reward) => (
                <div
                  key={reward.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 transition hover:border-teal-200 hover:bg-white"
                >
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
                  <div className="flex items-center gap-2">
                    <span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700">
                      {reward.pointsCost} pts
                    </span>
                    <button
                      type="button"
                      onClick={() => startEditReward(reward)}
                      className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                      title="Edit reward"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeReward(reward.id)}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      title="Remove reward"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-4 grid gap-2.5 rounded-xl border border-dashed border-slate-300 p-3.5 sm:grid-cols-12">
              <input
                type="text"
                value={newRewardTitle}
                onChange={(e) => setNewRewardTitle(e.target.value)}
                placeholder="Reward title (e.g. Free Dessert)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 sm:col-span-5"
              />
              <input
                type="number"
                min="1"
                value={newRewardPoints}
                onChange={(e) => setNewRewardPoints(e.target.value)}
                placeholder="Pts"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 sm:col-span-2"
              />
              <input
                type="text"
                value={newRewardDesc}
                onChange={(e) => setNewRewardDesc(e.target.value)}
                placeholder="Short note (optional)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 sm:col-span-3"
              />
              <button
                type="button"
                onClick={handleAddOrSaveReward}
                className="inline-flex items-center justify-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 sm:col-span-2"
              >
                <Plus className="h-3.5 w-3.5" />
                {editingRewardId ? "Update" : "Add"}
              </button>
            </div>
          </div>
        </div>

        {/* Real-Time Branded Mobile Card Preview */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
                <Smartphone className="h-4 w-4 text-teal-600" />
                Live Customer Card Preview
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                  isActive
                    ? "bg-emerald-50 text-emerald-700"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {isActive ? "Live" : "Paused"}
              </span>
            </div>

            <div className="mx-auto max-w-[300px] overflow-hidden rounded-[28px] border-[6px] border-slate-900 bg-slate-50 shadow-xl">
              {/* Top Store Header */}
              <div
                className="px-5 pt-6 pb-8 text-white"
                style={{ backgroundColor: primaryColor }}
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-9 w-9 items-center justify-center overflow-hidden rounded-xl bg-white/20 text-xs font-bold">
                    {merchant?.logoUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={merchant.logoUrl}
                        alt={merchant.name}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      (merchant?.name || "EB").slice(0, 2).toUpperCase()
                    )}
                  </div>
                  <div>
                    <p className="text-sm font-bold leading-tight">
                      {merchant?.name || "Your Store"}
                    </p>
                    <p className="text-[11px] text-white/80">
                      Loyalty Member Pass
                    </p>
                  </div>
                </div>

                <div className="mt-5">
                  <p className="text-[11px] uppercase tracking-wider text-white/75">
                    {type === "CASHBACK"
                      ? "Available Cashback"
                      : "Available Balance"}
                  </p>
                  <p className="mt-0.5 text-2xl font-bold">
                    {type === "CASHBACK" ? `${currency} 165` : "420 PTS"}
                  </p>
                </div>
              </div>

              {/* Rule Callout */}
              <div className="-mt-4 px-4 pb-5 space-y-3">
                <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-xs">
                  <div className="flex items-start gap-2">
                    <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-teal-600" />
                    <p className="text-xs font-medium text-slate-800">
                      {getPreviewHeadline()}
                    </p>
                  </div>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Unlockable Rewards
                  </p>
                  {rewards.length === 0 ? (
                    <p className="rounded-xl bg-white p-3 text-center text-xs text-slate-400">
                      Add rewards to preview them here.
                    </p>
                  ) : (
                    rewards.slice(0, 3).map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-xl border border-slate-200 bg-white px-3 py-2.5"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {r.title}
                          </p>
                          <p className="text-[10px] text-slate-500">
                            {r.pointsCost} pts
                          </p>
                        </div>
                        <span
                          className="shrink-0 rounded-lg px-2 py-1 text-[10px] font-semibold text-white"
                          style={{ backgroundColor: primaryColor }}
                        >
                          Redeem
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
