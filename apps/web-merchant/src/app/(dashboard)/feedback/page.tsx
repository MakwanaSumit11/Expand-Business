"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  MessageSquare,
  RotateCcw,
  Star,
} from "lucide-react";
import type { FeedbackSummaryDto } from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiClient } from "@/lib/api-client";

type FeedbackFilter = "ALL" | "UNRESOLVED" | "GOOGLE" | "RESOLVED";

function StarRow({ rating }: { rating: number }) {
  return (
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`h-4 w-4 ${
            n <= rating
              ? "fill-amber-400 text-amber-400"
              : "fill-slate-100 text-slate-300"
          }`}
        />
      ))}
    </div>
  );
}

export default function FeedbackPage() {
  const { merchant } = useAuth();
  const [summary, setSummary] = useState<FeedbackSummaryDto | null>(null);
  const [filter, setFilter] = useState<FeedbackFilter>("ALL");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadFeedback = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.getFeedbackSummary();
      setSummary(res.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFeedback();
  }, [loadFeedback]);

  async function handleToggleResolve(id: string, nextResolved: boolean) {
    setBusyId(id);
    try {
      const res = await apiClient.resolveFeedback(id, nextResolved);
      setSummary((prev) => {
        if (!prev) return prev;
        const items = prev.items.map((item) =>
          item.id === id ? { ...item, isResolved: res.data.isResolved } : item
        );
        const unresolvedCount = items.filter(
          (i) => i.routedTo === "INTERNAL" && !i.isResolved
        ).length;
        return {
          ...prev,
          stats: { ...prev.stats, unresolvedCount },
          items,
        };
      });
    } finally {
      setBusyId(null);
    }
  }

  const stats = summary?.stats ?? {
    totalFeedbacks: 0,
    averageRating: 0,
    negativePercent: 0,
    unresolvedCount: 0,
  };

  const items = summary?.items ?? [];
  const filteredItems = items.filter((item) => {
    if (filter === "UNRESOLVED") {
      return item.routedTo === "INTERNAL" && !item.isResolved;
    }
    if (filter === "GOOGLE") return item.routedTo === "GOOGLE_REVIEW";
    if (filter === "RESOLVED") return item.isResolved;
    return true;
  });

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Feedback</h1>
          <p className="mt-1 text-sm text-slate-600">
            Smart routing sends 4–5★ ratings to Google Reviews and captures 1–3★
            feedback internally for fast resolution.
          </p>
        </div>

        <Link
          href="/settings?tab=store"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ExternalLink className="h-3.5 w-3.5" />
          {merchant?.googleReviewUrl
            ? "Edit Google Review URL"
            : "Set Google Review URL"}
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Total Feedbacks</p>
          <p className="mt-1 text-2xl font-bold text-slate-900">
            {stats.totalFeedbacks}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">Average Rating</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="text-2xl font-bold text-slate-900">
              {stats.averageRating ? stats.averageRating.toFixed(1) : "0.0"}
            </span>
            <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            Negative Feedback (≤3★)
          </p>
          <p className="mt-1 text-2xl font-bold text-rose-600">
            {stats.negativePercent}%
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-slate-500">
            Open Internal Alerts
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-600">
            {stats.unresolvedCount}
          </p>
        </div>
      </div>

      {/* Filter Pills */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            { key: "ALL", label: `All (${items.length})` },
            {
              key: "UNRESOLVED",
              label: `Open Alerts (${stats.unresolvedCount})`,
            },
            {
              key: "GOOGLE",
              label: `Google Routed (${
                items.filter((i) => i.routedTo === "GOOGLE_REVIEW").length
              })`,
            },
            {
              key: "RESOLVED",
              label: `Resolved (${items.filter((i) => i.isResolved).length})`,
            },
          ] as Array<{ key: FeedbackFilter; label: string }>
        ).map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilter(tab.key)}
            className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold transition-colors ${
              filter === tab.key
                ? "border-teal-600 bg-teal-50 text-teal-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Feedback List */}
      {loading ? (
        <div className="space-y-3">
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
          <div className="h-24 animate-pulse rounded-2xl bg-slate-200" />
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <MessageSquare className="mx-auto h-8 w-8 text-teal-600" />
          <p className="mt-3 text-sm font-semibold text-slate-800">
            No feedback entries match this filter
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Share a Feedback QR code from the QR Code module to start collecting
            visit ratings.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const isInternal = item.routedTo === "INTERNAL";
            return (
              <div
                key={item.id}
                className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StarRow rating={item.rating} />
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        isInternal
                          ? "border-amber-200 bg-amber-50 text-amber-800"
                          : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {isInternal ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {isInternal ? "Internal Alert" : "Routed to Google"}
                    </span>
                    {item.isResolved && isInternal && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        Resolved
                      </span>
                    )}
                  </div>

                  <p className="text-sm text-slate-800">
                    {item.comment || (
                      <span className="italic text-slate-400">
                        No written comment provided.
                      </span>
                    )}
                  </p>

                  <p className="text-xs text-slate-500">
                    <span className="font-semibold text-slate-700">
                      {item.customerName || "Walk-in Guest"}
                    </span>
                    {item.customerPhone ? ` · ${item.customerPhone}` : ""} ·{" "}
                    {new Date(item.createdAt).toLocaleDateString("en-IN", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                </div>

                {isInternal && (
                  <button
                    type="button"
                    disabled={busyId === item.id}
                    onClick={() =>
                      void handleToggleResolve(item.id, !item.isResolved)
                    }
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors disabled:opacity-50 ${
                      item.isResolved
                        ? "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                        : "bg-teal-600 text-white hover:bg-teal-700"
                    }`}
                  >
                    {item.isResolved ? (
                      <>
                        <RotateCcw className="h-3.5 w-3.5" />
                        Reopen
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Mark Resolved
                      </>
                    )}
                  </button>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
