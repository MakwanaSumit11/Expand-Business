"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { FileDown, CheckCircle2, Clock, ArrowRight } from "lucide-react";
import type {
  AnalyticsDayDto,
  DashboardBenchmarksDto,
  DashboardHighlightsDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiClient } from "@/lib/api-client";
import {
  SalesCoinIllustration,
  OrdersBagIllustration,
  CustomersAvatarIllustration,
  RewardsGiftIllustration,
} from "@/components/dashboard/HighlightIllustrations";
import { BusinessHighlightsChart } from "@/components/dashboard/BusinessHighlightsChart";
import { BenchmarkCards } from "@/components/dashboard/BenchmarkCards";
import { CreditsBalanceSection } from "@/components/dashboard/CreditsBalanceSection";
import { ProgramPerformanceGrid } from "@/components/dashboard/ProgramPerformanceGrid";

function formatCurrency(amount: number, currency: string): string {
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

function formatDelta(
  current: number,
  previous: number | undefined,
  day: AnalyticsDayDto
): { label: string; tone: "up" | "down" | "neutral" } | null {
  if (previous === undefined) return null;
  const compareLabel = day === "TODAY" ? "vs yesterday" : "vs prev day";
  if (previous === 0) {
    if (current === 0) return { label: `No change ${compareLabel}`, tone: "neutral" };
    return { label: `New activity ${compareLabel}`, tone: "up" };
  }
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return { label: `Same ${compareLabel}`, tone: "neutral" };
  if (pct > 0) return { label: `▲ +${pct}% ${compareLabel}`, tone: "up" };
  return { label: `▼ ${pct}% ${compareLabel}`, tone: "down" };
}

export default function DashboardPage() {
  const { user, merchant } = useAuth();
  const currency = merchant?.currency ?? "INR";

  const [selectedDay, setSelectedDay] = useState<AnalyticsDayDto>("TODAY");
  const [highlights, setHighlights] = useState<DashboardHighlightsDto | null>(
    null
  );
  const [benchmarks, setBenchmarks] = useState<DashboardBenchmarksDto | null>(
    null
  );
  const [sendingReport, setSendingReport] = useState(false);
  const [reportMessage, setReportMessage] = useState<string | null>(null);

  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";

  useEffect(() => {
    let active = true;
    void apiClient.getAnalyticsHighlights(selectedDay).then((res) => {
      if (active) setHighlights(res.data);
    });
    return () => {
      active = false;
    };
  }, [selectedDay]);

  useEffect(() => {
    let active = true;
    void apiClient.getAnalyticsBenchmarks().then((res) => {
      if (active) setBenchmarks(res.data);
    });
    return () => {
      active = false;
    };
  }, []);

  async function handleGetEmailReport() {
    setSendingReport(true);
    try {
      const res = await apiClient.sendEmailReport();
      setReportMessage(
        res.data.message || "Summary report queued for your email."
      );
    } catch {
      setReportMessage("Could not queue report right now.");
    } finally {
      setSendingReport(false);
      setTimeout(() => setReportMessage(null), 3500);
    }
  }

  const showBusinessHoursAlert =
    highlights !== null
      ? !highlights.hasBusinessHours
      : (merchant?.businessHours?.length ?? 0) < 7;

  const prev = highlights?.previous;
  const cards = [
    {
      key: "sales",
      label: "Sales",
      value: formatCurrency(highlights?.sales ?? 0, currency),
      delta: formatDelta(highlights?.sales ?? 0, prev?.sales, selectedDay),
      href: "#business-highlights",
      labelColor: "text-[#C2591B]",
      cardStyle:
        "bg-gradient-to-br from-[#FFF8F2] via-[#FFF1E6] to-[#FDE2CC] border-[#F9D9BD]",
      Illustration: SalesCoinIllustration,
    },
    {
      key: "orders",
      label: "Orders",
      value: String(highlights?.orders ?? 0),
      delta: formatDelta(highlights?.orders ?? 0, prev?.orders, selectedDay),
      href: "#business-highlights",
      labelColor: "text-[#C82373]",
      cardStyle:
        "bg-gradient-to-br from-[#FDF5F9] via-[#FCEAF4] to-[#FAD8EC] border-[#F5CBE4]",
      Illustration: OrdersBagIllustration,
    },
    {
      key: "customers",
      label: "Customers",
      value: String(highlights?.customers ?? 0),
      delta: formatDelta(highlights?.customers ?? 0, prev?.customers, selectedDay),
      href: "/customer-insights",
      labelColor: "text-[#0E74B8]",
      cardStyle:
        "bg-gradient-to-br from-[#F3F9FF] via-[#EBF5FF] to-[#DCEEFF] border-[#CCE3FD]",
      Illustration: CustomersAvatarIllustration,
    },
    {
      key: "rewards",
      label: "Rewards Redeemed",
      value: String(highlights?.rewardsRedeemed ?? 0),
      delta: formatDelta(
        highlights?.rewardsRedeemed ?? 0,
        prev?.rewardsRedeemed,
        selectedDay
      ),
      href: "/loyalty",
      labelColor: "text-[#7E22CE]",
      cardStyle:
        "bg-gradient-to-br from-[#F8F5FF] via-[#F2EBFF] to-[#E6D7FF] border-[#DEC9FE]",
      Illustration: RewardsGiftIllustration,
    },
  ];

  return (
    <div className="mx-auto max-w-[1140px] space-y-6">
      {/* Greeting + Email Report */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-greeting text-[28px] leading-tight font-medium tracking-tight text-slate-900">
          Hi {firstName} <span className="not-italic">👋</span>
        </h1>

        <div className="relative">
          <button
            type="button"
            disabled={sendingReport}
            onClick={() => void handleGetEmailReport()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:bg-slate-50 disabled:opacity-60"
          >
            <FileDown className="h-3.5 w-3.5 text-[#A855F7]" strokeWidth={2} />
            <span>{sendingReport ? "Sending..." : "Get email report"}</span>
          </button>

          {reportMessage && (
            <div className="absolute right-0 z-20 mt-2 flex w-68 items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800 shadow-md">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
              <span>{reportMessage}</span>
            </div>
          )}
        </div>
      </div>

      {/* Business Hours Alert Strip */}
      {showBusinessHoursAlert && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/80 px-4 py-3 text-xs text-amber-950">
          <div className="flex items-center gap-2.5">
            <Clock className="h-4 w-4 shrink-0 text-amber-600" />
            <span>
              <strong>Set your Business Hours</strong> so late-night bills are
              attributed to the right business day in Yesterday &amp; Today
              highlights.
            </span>
          </div>
          <Link
            href="/settings?tab=store"
            className="inline-flex items-center gap-1 font-semibold text-amber-900 underline underline-offset-2 hover:text-amber-950"
          >
            Configure Hours
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* Yesterday's / Today's Highlights */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-slate-900">
            {selectedDay === "YESTERDAY"
              ? "Yesterday's Highlights"
              : "Today's Highlights"}
          </h2>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedDay("TODAY")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedDay === "TODAY"
                  ? "bg-[#18181B] text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => setSelectedDay("YESTERDAY")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedDay === "YESTERDAY"
                  ? "bg-[#18181B] text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Yesterday
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => {
            const Illustration = card.Illustration;
            const deltaColor =
              card.delta?.tone === "up"
                ? "bg-emerald-500/12 text-emerald-800"
                : card.delta?.tone === "down"
                  ? "bg-rose-500/12 text-rose-800"
                  : "bg-slate-900/6 text-slate-600";
            return (
              <Link
                key={card.key}
                href={card.href}
                className={`group relative flex min-h-[112px] flex-col justify-between overflow-hidden rounded-2xl border px-4 py-3.5 transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${card.cardStyle}`}
              >
                <div className="relative z-10 flex items-center justify-between gap-2">
                  <span className={`text-[13px] font-semibold ${card.labelColor}`}>
                    {card.label}
                  </span>
                </div>
                <div className="relative z-10 space-y-1.5 pr-14">
                  <div className="text-[24px] leading-none font-bold tracking-tight text-slate-900">
                    {card.value}
                  </div>
                  {card.delta && (
                    <span
                      className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold ${deltaColor}`}
                    >
                      {card.delta.label}
                    </span>
                  )}
                </div>
                <div className="absolute -right-1 -bottom-1">
                  <Illustration />
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Business Highlights 12-week Chart */}
      <BusinessHighlightsChart currency={currency} />

      {/* 3 Benchmark Cards */}
      <BenchmarkCards benchmarks={benchmarks} currency={currency} />

      {/* Credits Balance */}
      <CreditsBalanceSection />

      {/* 6 Program Performance Cards */}
      <ProgramPerformanceGrid
        programs={benchmarks?.programs ?? null}
        currency={currency}
      />
    </div>
  );
}
