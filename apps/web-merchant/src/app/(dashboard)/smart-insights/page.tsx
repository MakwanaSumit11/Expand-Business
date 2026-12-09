"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  EyeOff,
  Info,
  RefreshCw,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import type {
  SmartInsightCategoryDto,
  SmartInsightDto,
  SmartInsightSeverityDto,
} from "@business-expand/shared";
import { apiClient } from "@/lib/api-client";

type CategoryFilter = SmartInsightCategoryDto | "ALL";

const CATEGORY_TABS: Array<{ key: CategoryFilter; label: string }> = [
  { key: "ALL", label: "All Insights" },
  { key: "CAPTURE_RATE", label: "Capture Rate" },
  { key: "RETENTION", label: "Retention" },
  { key: "LOYALTY", label: "Loyalty" },
  { key: "CAMPAIGN", label: "Campaigns" },
];

const SEVERITY_STYLES: Record<
  SmartInsightSeverityDto,
  {
    badge: string;
    border: string;
    iconBg: string;
    Icon: React.ComponentType<{ className?: string }>;
  }
> = {
  WARNING: {
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    border: "border-amber-200/80",
    iconBg: "bg-amber-100 text-amber-700",
    Icon: AlertTriangle,
  },
  OPPORTUNITY: {
    badge: "bg-teal-50 text-teal-800 border-teal-200",
    border: "border-teal-200/80",
    iconBg: "bg-teal-100 text-teal-700",
    Icon: TrendingUp,
  },
  INFO: {
    badge: "bg-sky-50 text-sky-800 border-sky-200",
    border: "border-sky-200/80",
    iconBg: "bg-sky-100 text-sky-700",
    Icon: Info,
  },
};

export default function SmartInsightsPage() {
  const [insights, setInsights] = useState<SmartInsightDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<CategoryFilter>("ALL");
  const [showDismissed, setShowDismissed] = useState(false);
  const [dismissingId, setDismissingId] = useState<string | null>(null);

  const loadInsights = useCallback(async (refresh = false) => {
    setLoading(true);
    try {
      const res = await apiClient.listSmartInsights(refresh);
      setInsights(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInsights();
  }, [loadInsights]);

  async function handleDismiss(id: string) {
    setDismissingId(id);
    try {
      await apiClient.dismissSmartInsight(id);
      setInsights((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, isDismissed: true } : item
        )
      );
    } finally {
      setDismissingId(null);
    }
  }

  const activeCount = insights.filter((i) => !i.isDismissed).length;
  const dismissedCount = insights.length - activeCount;

  const visible = insights.filter((item) => {
    if (showDismissed ? !item.isDismissed : item.isDismissed) return false;
    if (category !== "ALL" && item.category !== category) return false;
    return true;
  });

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-teal-600" />
            <h1 className="text-2xl font-semibold text-slate-900">
              Smart Insights
            </h1>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Actionable growth recommendations based on your customer capture
            rate, repeat visits, and loyalty activity.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadInsights(true)}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </button>
      </div>

      {/* Filters Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex flex-wrap gap-2">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCategory(tab.key)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "border-teal-600 bg-teal-50 text-teal-700"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="inline-flex rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setShowDismissed(false)}
            className={`rounded-md px-3 py-1 text-xs font-semibold ${
              !showDismissed
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600"
            }`}
          >
            Active ({activeCount})
          </button>
          <button
            type="button"
            onClick={() => setShowDismissed(true)}
            className={`rounded-md px-3 py-1 text-xs font-semibold ${
              showDismissed
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600"
            }`}
          >
            Dismissed ({dismissedCount})
          </button>
        </div>
      </div>

      {/* Insights List */}
      {loading ? (
        <div className="space-y-3">
          <div className="h-28 animate-pulse rounded-2xl bg-slate-200" />
          <div className="h-28 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      ) : visible.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <CheckCircle2 className="mx-auto h-8 w-8 text-teal-600" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            {showDismissed
              ? "No dismissed insights."
              : "All caught up! No active insights in this category."}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            New recommendations appear automatically as customer and order
            patterns change.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visible.map((insight) => {
            const style = SEVERITY_STYLES[insight.severity];
            const Icon = style.Icon;
            return (
              <div
                key={insight.id}
                className={`rounded-2xl border bg-white p-5 shadow-xs ${style.border}`}
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-3.5">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${style.iconBg}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase ${style.badge}`}
                        >
                          {insight.severity}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">
                          {insight.category.replace("_", " ")} ·{" "}
                          {new Date(insight.createdAt).toLocaleDateString(
                            "en-IN",
                            {
                              day: "numeric",
                              month: "short",
                            }
                          )}
                        </span>
                      </div>
                      <h2 className="text-base font-semibold text-slate-900">
                        {insight.title}
                      </h2>
                      <p className="max-w-2xl text-sm text-slate-600">
                        {insight.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    {insight.ctaRoute && insight.ctaLabel && (
                      <Link
                        href={insight.ctaRoute}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                      >
                        {insight.ctaLabel}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    )}

                    {!insight.isDismissed && (
                      <button
                        type="button"
                        disabled={dismissingId === insight.id}
                        onClick={() => void handleDismiss(insight.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
                      >
                        <EyeOff className="h-3.5 w-3.5" />
                        {dismissingId === insight.id
                          ? "Dismissing..."
                          : "Dismiss"}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
