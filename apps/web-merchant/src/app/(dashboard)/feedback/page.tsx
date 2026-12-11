"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  MessageCircle,
  MessageSquare,
  Phone,
  RotateCcw,
  Search,
  Send,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import {
  ReplyFeedbackSchema,
  type FeedbackItemDto,
  type FeedbackSummaryDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiClient } from "@/lib/api-client";

type FeedbackFilter = "ALL" | "URGENT" | "UNRESOLVED" | "GOOGLE" | "RESOLVED";

const RECOVERY_PRESETS = [
  {
    label: "Apology + Treat",
    build: (name: string, store: string) =>
      `Hi ${name}, we're truly sorry your recent visit to ${store} didn't meet expectations. Please show this message on your next visit for a complimentary treat on us!`,
  },
  {
    label: "Manager Follow-up",
    build: (name: string, store: string) =>
      `Hi ${name}, thank you for sharing your honest feedback with ${store}. Our store manager has reviewed this with the team so we can make your next experience 5-star.`,
  },
  {
    label: "Quick Check-in",
    build: (name: string, store: string) =>
      `Hi ${name}, thanks for letting ${store} know about your experience. Could you share a little more detail so we can fix it right away?`,
  },
];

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
  const storeName = merchant?.name ?? "our store";

  const [summary, setSummary] = useState<FeedbackSummaryDto | null>(null);
  const [filter, setFilter] = useState<FeedbackFilter>("ALL");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  // Resolution / Reply Modal state
  const [activeItem, setActiveItem] = useState<FeedbackItemDto | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replyChannel, setReplyChannel] = useState<
    "WHATSAPP_UTILITY" | "WHATSAPP_MARKETING"
  >("WHATSAPP_UTILITY");
  const [markResolved, setMarkResolved] = useState(true);
  const [sendingReply, setSendingReply] = useState(false);
  const [replyError, setReplyError] = useState<string | null>(null);
  const [copiedPhone, setCopiedPhone] = useState(false);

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
          item.id === id
            ? { ...item, isResolved: res.data.isResolved }
            : item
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

  function openResolutionModal(item: FeedbackItemDto) {
    setActiveItem(item);
    const guestName = item.customerName?.trim() || "there";
    setReplyText(
      item.resolutionNote?.trim() ||
        RECOVERY_PRESETS[0].build(guestName, storeName)
    );
    setMarkResolved(true);
    setReplyError(null);
    setCopiedPhone(false);
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault();
    if (!activeItem) return;
    setReplyError(null);

    const parsed = ReplyFeedbackSchema.safeParse({
      message: replyText,
      markResolved,
      channel: replyChannel,
    });
    if (!parsed.success) {
      setReplyError(
        parsed.error.issues[0]?.message ?? "Enter a reply message."
      );
      return;
    }

    setSendingReply(true);
    try {
      const res = await apiClient.replyFeedback(activeItem.id, parsed.data);
      const updated = res.data.feedback;
      setSummary((prev) => {
        if (!prev) return prev;
        const items = prev.items.map((it) =>
          it.id === updated.id ? updated : it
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
      setToast(
        res.data.whatsappSent
          ? `WhatsApp reply sent to ${
              updated.customerName || updated.customerPhone
            } and saved to WhatsApp Chat.`
          : "Resolution note saved to this feedback."
      );
      setActiveItem(null);
    } catch (err) {
      setReplyError(
        err instanceof Error ? err.message : "Could not send reply."
      );
    } finally {
      setSendingReply(false);
    }
  }

  async function copyPhone(phone: string) {
    try {
      await navigator.clipboard.writeText(phone);
      setCopiedPhone(true);
      setTimeout(() => setCopiedPhone(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  }

  const stats = summary?.stats ?? {
    totalFeedbacks: 0,
    averageRating: 0,
    negativePercent: 0,
    unresolvedCount: 0,
  };

  const items = summary?.items ?? [];
  const urgentCount = items.filter(
    (i) => i.rating < 3 && !i.isResolved
  ).length;

  const filteredItems = items.filter((item) => {
    if (filter === "URGENT" && item.rating >= 3) return false;
    if (
      filter === "UNRESOLVED" &&
      !(item.routedTo === "INTERNAL" && !item.isResolved)
    ) {
      return false;
    }
    if (filter === "GOOGLE" && item.routedTo !== "GOOGLE_REVIEW") return false;
    if (filter === "RESOLVED" && !item.isResolved) return false;

    const q = search.trim().toLowerCase();
    if (q) {
      return (
        (item.customerName?.toLowerCase().includes(q) ?? false) ||
        (item.customerPhone?.toLowerCase().includes(q) ?? false) ||
        (item.comment?.toLowerCase().includes(q) ?? false)
      );
    }
    return true;
  });

  const ratingCounts = [5, 4, 3, 2, 1].map((stars) => ({
    stars,
    count: items.filter((i) => i.rating === stars).length,
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Feedback</h1>
          <p className="mt-1 text-sm text-slate-600">
            Smart routing sends 4–5★ ratings to Google Reviews and captures 1–3★
            feedback internally. Click any low-star review to reply directly.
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

      {toast && (
        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-900">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
            <span>{toast}</span>
          </div>
          <Link
            href="/whatsapp-chat"
            className="font-semibold text-emerald-800 underline underline-offset-2"
          >
            View in WhatsApp Chat →
          </Link>
        </div>
      )}

      {/* KPI Strip + Rating Distribution */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="grid gap-4 sm:grid-cols-2 lg:col-span-8">
          <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
            <p className="text-xs font-medium text-slate-500">Total Reviews</p>
            <p className="mt-1.5 text-2xl font-bold text-slate-900">
              {stats.totalFeedbacks}
            </p>
            <p className="mt-1 text-[11px] text-slate-400">
              Collected via QR &amp; feedback links
            </p>
          </div>
          <div className="rounded-2xl border border-amber-200/80 bg-gradient-to-br from-white to-amber-50/40 p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
            <p className="text-xs font-medium text-slate-500">Average Rating</p>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-2xl font-bold text-slate-900">
                {stats.averageRating ? stats.averageRating.toFixed(1) : "0.0"}
              </span>
              <Star className="h-5 w-5 fill-amber-400 text-amber-400" />
            </div>
            <p className="mt-1 text-[11px] text-slate-500">Out of 5.0 stars</p>
          </div>
          <div className="rounded-2xl border border-rose-200/80 bg-gradient-to-br from-white to-rose-50/40 p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
            <p className="text-xs font-medium text-slate-500">
              Low Ratings (&le;3★)
            </p>
            <p className="mt-1.5 text-2xl font-bold text-rose-600">
              {stats.negativePercent}%
            </p>
            <p className="mt-1 text-[11px] text-rose-700/80">
              {urgentCount} urgent (&lt;3★) waiting for reply
            </p>
          </div>
          <div className="rounded-2xl border border-teal-200/80 bg-gradient-to-br from-white to-teal-50/40 p-4 shadow-xs transition hover:-translate-y-0.5 hover:shadow-md">
            <p className="text-xs font-medium text-slate-500">
              Open Internal Alerts
            </p>
            <p className="mt-1.5 text-2xl font-bold text-amber-600">
              {stats.unresolvedCount}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              Click any alert below to resolve
            </p>
          </div>
        </div>

        {/* Rating Breakdown Bars */}
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs lg:col-span-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Rating Distribution
          </p>
          <div className="space-y-2">
            {ratingCounts.map((row) => {
              const pct =
                items.length > 0
                  ? Math.round((row.count / items.length) * 100)
                  : 0;
              return (
                <div key={row.stars} className="flex items-center gap-2 text-xs">
                  <span className="w-7 font-semibold text-slate-700">
                    {row.stars}★
                  </span>
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full transition-all ${
                        row.stars >= 4
                          ? "bg-emerald-500"
                          : row.stars === 3
                            ? "bg-amber-400"
                            : "bg-rose-500"
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="w-8 text-right font-mono text-[11px] text-slate-500">
                    {row.count}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Filter Pills + Search */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { key: "ALL", label: `All (${items.length})` },
              {
                key: "URGENT",
                label: `Urgent <3★ (${items.filter((i) => i.rating < 3).length})`,
              },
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

        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search customer or comment..."
            className="w-56 rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-800 outline-none focus:border-teal-600"
          />
        </div>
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
            const isLowStar = item.rating < 3;
            const clickable = isInternal || item.rating <= 3;

            return (
              <div
                key={item.id}
                role={clickable ? "button" : undefined}
                tabIndex={clickable ? 0 : undefined}
                onClick={() => {
                  if (clickable) openResolutionModal(item);
                }}
                onKeyDown={(e) => {
                  if (clickable && (e.key === "Enter" || e.key === " ")) {
                    e.preventDefault();
                    openResolutionModal(item);
                  }
                }}
                className={`flex flex-wrap items-start justify-between gap-4 rounded-2xl border bg-white p-5 shadow-xs transition-all ${
                  clickable
                    ? isLowStar && !item.isResolved
                      ? "cursor-pointer border-rose-200 bg-rose-50/20 hover:-translate-y-0.5 hover:border-rose-300 hover:shadow-md"
                      : "cursor-pointer border-slate-200 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
                    : "border-slate-200"
                }`}
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StarRow rating={item.rating} />
                    <span
                      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                        isLowStar && !item.isResolved
                          ? "border-rose-200 bg-rose-50 text-rose-700"
                          : isInternal
                            ? "border-amber-200 bg-amber-50 text-amber-800"
                            : "border-emerald-200 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {isInternal ? (
                        <AlertTriangle className="h-3 w-3" />
                      ) : (
                        <CheckCircle2 className="h-3 w-3" />
                      )}
                      {isLowStar && !item.isResolved
                        ? "Urgent Alert (<3★)"
                        : isInternal
                          ? "Internal Alert"
                          : "Routed to Google"}
                    </span>
                    {item.isResolved && isInternal && (
                      <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-semibold text-emerald-700">
                        Resolved
                      </span>
                    )}
                    {clickable && (
                      <span className="text-[11px] font-medium text-teal-700">
                        Click to reply &amp; resolve →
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

                  {item.resolutionNote && (
                    <div className="rounded-lg border border-teal-100 bg-teal-50/60 px-3 py-2 text-xs text-teal-900">
                      <span className="font-semibold">Reply / Note: </span>
                      {item.resolutionNote}
                    </div>
                  )}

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
                  <div
                    className="flex items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      type="button"
                      onClick={() => openResolutionModal(item)}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-white px-3 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-50"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      Reply
                    </button>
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
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Low-Rating Resolution & Direct WhatsApp Reply Modal */}
      {activeItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4 backdrop-blur-[2px]">
          <div className="w-full max-w-xl overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between border-b border-slate-100 bg-slate-50/80 px-6 py-4">
              <div>
                <div className="flex items-center gap-2">
                  <StarRow rating={activeItem.rating} />
                  <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                    {activeItem.rating}★ Customer Alert
                  </span>
                </div>
                <h2 className="mt-1.5 text-base font-semibold text-slate-900">
                  Connect &amp; Resolve with{" "}
                  {activeItem.customerName || "Customer"}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setActiveItem(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-200/70"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSendReply} className="space-y-4 p-6">
              {/* Customer Comment & Contact */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-2">
                <p className="text-xs font-medium text-slate-800">
                  &ldquo;
                  {activeItem.comment || "No written comment provided."}
                  &rdquo;
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                  <span>
                    {activeItem.customerPhone ? (
                      <span className="inline-flex items-center gap-1 font-mono font-medium text-slate-700">
                        <Phone className="h-3 w-3 text-teal-600" />
                        {activeItem.customerPhone}
                      </span>
                    ) : (
                      "Anonymous review (no phone number captured)"
                    )}
                  </span>
                  {activeItem.customerPhone && (
                    <button
                      type="button"
                      onClick={() => void copyPhone(activeItem.customerPhone!)}
                      className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      {copiedPhone ? (
                        <Check className="h-3 w-3 text-emerald-600" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                      {copiedPhone ? "Copied" : "Copy Phone"}
                    </button>
                  )}
                </div>
              </div>

              {replyError && (
                <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
                  {replyError}
                </div>
              )}

              {/* Quick Recovery Presets */}
              <div className="space-y-1.5">
                <span className="flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <Sparkles className="h-3 w-3 text-teal-600" />
                  Quick Recovery Templates
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {RECOVERY_PRESETS.map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() =>
                        setReplyText(
                          preset.build(
                            activeItem.customerName?.trim() || "there",
                            storeName
                          )
                        )
                      }
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    {activeItem.customerPhone
                      ? "Direct WhatsApp Reply"
                      : "Internal Resolution Note"}
                  </label>
                  {activeItem.customerPhone && (
                    <select
                      value={replyChannel}
                      onChange={(e) =>
                        setReplyChannel(
                          e.target.value as
                            | "WHATSAPP_UTILITY"
                            | "WHATSAPP_MARKETING"
                        )
                      }
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700"
                    >
                      <option value="WHATSAPP_UTILITY">
                        WhatsApp Utility (1 credit)
                      </option>
                      <option value="WHATSAPP_MARKETING">
                        WhatsApp Marketing (1 credit)
                      </option>
                    </select>
                  )}
                </div>
                <textarea
                  rows={4}
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder="Write your apology or resolution message..."
                  className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 outline-none focus:border-teal-600"
                />
              </div>

              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={markResolved}
                  onChange={(e) => setMarkResolved(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 text-teal-600"
                />
                <span>Mark this feedback as Resolved after sending</span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4">
                <Link
                  href="/whatsapp-chat"
                  className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline"
                >
                  <MessageCircle className="h-3.5 w-3.5" />
                  Open WhatsApp Inbox
                </Link>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setActiveItem(null)}
                    className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingReply}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sendingReply
                      ? "Sending..."
                      : activeItem.customerPhone
                        ? "Send WhatsApp Reply"
                        : "Save Resolution Note"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
