"use client";

import { useState } from "react";
import { FileDown, CheckCircle2 } from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";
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

type HighlightDay = "YESTERDAY" | "TODAY";

const HIGHLIGHTS_BY_DAY: Record<
  HighlightDay,
  {
    key: string;
    label: string;
    value: string;
    labelColor: string;
    cardStyle: string;
    Illustration: React.ComponentType;
  }[]
> = {
  YESTERDAY: [
    {
      key: "sales",
      label: "Sales",
      value: "₹0",
      labelColor: "text-[#C2591B]",
      cardStyle:
        "bg-gradient-to-br from-[#FFF7F0] via-[#FFF1E6] to-[#FDE4D0] border-[#F9DFC8]",
      Illustration: SalesCoinIllustration,
    },
    {
      key: "orders",
      label: "Orders",
      value: "0",
      labelColor: "text-[#C82373]",
      cardStyle:
        "bg-gradient-to-br from-[#FDF4F9] via-[#FCEAF4] to-[#FADCEE] border-[#F6D3E7]",
      Illustration: OrdersBagIllustration,
    },
    {
      key: "customers",
      label: "Customers",
      value: "0",
      labelColor: "text-[#1488CC]",
      cardStyle:
        "bg-gradient-to-br from-[#F2F8FF] via-[#EBF4FF] to-[#DFEEFF] border-[#D6E8FD]",
      Illustration: CustomersAvatarIllustration,
    },
    {
      key: "rewards",
      label: "Rewards Redeemed",
      value: "0",
      labelColor: "text-[#7E22CE]",
      cardStyle:
        "bg-gradient-to-br from-[#F7F3FF] via-[#F2EAFF] to-[#E9DCFF] border-[#E4D4FE]",
      Illustration: RewardsGiftIllustration,
    },
  ],
  TODAY: [
    {
      key: "sales",
      label: "Sales",
      value: "₹0",
      labelColor: "text-[#C2591B]",
      cardStyle:
        "bg-gradient-to-br from-[#FFF7F0] via-[#FFF1E6] to-[#FDE4D0] border-[#F9DFC8]",
      Illustration: SalesCoinIllustration,
    },
    {
      key: "orders",
      label: "Orders",
      value: "0",
      labelColor: "text-[#C82373]",
      cardStyle:
        "bg-gradient-to-br from-[#FDF4F9] via-[#FCEAF4] to-[#FADCEE] border-[#F6D3E7]",
      Illustration: OrdersBagIllustration,
    },
    {
      key: "customers",
      label: "Customers",
      value: "0",
      labelColor: "text-[#1488CC]",
      cardStyle:
        "bg-gradient-to-br from-[#F2F8FF] via-[#EBF4FF] to-[#DFEEFF] border-[#D6E8FD]",
      Illustration: CustomersAvatarIllustration,
    },
    {
      key: "rewards",
      label: "Rewards Redeemed",
      value: "0",
      labelColor: "text-[#7E22CE]",
      cardStyle:
        "bg-gradient-to-br from-[#F7F3FF] via-[#F2EAFF] to-[#E9DCFF] border-[#E4D4FE]",
      Illustration: RewardsGiftIllustration,
    },
  ],
};

export default function DashboardPage() {
  const { user } = useAuth();
  const [selectedDay, setSelectedDay] = useState<HighlightDay>("YESTERDAY");
  const [reportToast, setReportToast] = useState(false);

  const firstName = user?.name?.trim().split(/\s+/)[0] || "there";
  const cards = HIGHLIGHTS_BY_DAY[selectedDay];

  function handleGetEmailReport() {
    setReportToast(true);
    setTimeout(() => setReportToast(false), 3000);
  }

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
            onClick={handleGetEmailReport}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:bg-slate-50"
          >
            <FileDown className="h-3.5 w-3.5 text-[#A855F7]" strokeWidth={2} />
            <span>Get email report</span>
          </button>

          {reportToast && (
            <div className="absolute right-0 z-20 mt-2 flex w-64 items-center gap-2 rounded-xl border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-medium text-teal-800 shadow-md">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-teal-600" />
              <span>Summary report queued for your email.</span>
            </div>
          )}
        </div>
      </div>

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
              onClick={() => setSelectedDay("YESTERDAY")}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition ${
                selectedDay === "YESTERDAY"
                  ? "bg-[#18181B] text-white"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Yesterday
            </button>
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
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {cards.map((card) => {
            const Illustration = card.Illustration;
            return (
              <div
                key={card.key}
                className={`relative flex h-[96px] flex-col justify-between overflow-hidden rounded-2xl border px-4 py-3.5 ${card.cardStyle}`}
              >
                <span className={`text-[13px] font-medium ${card.labelColor}`}>
                  {card.label}
                </span>
                <span className="text-[22px] leading-none font-bold text-slate-900">
                  {card.value}
                </span>
                <div className="absolute -right-1 -bottom-1">
                  <Illustration />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Business Highlights 12-week Chart */}
      <BusinessHighlightsChart />

      {/* 3 Benchmark Cards */}
      <BenchmarkCards />

      {/* Credits Balance */}
      <CreditsBalanceSection />

      {/* 6 Program Performance Cards */}
      <ProgramPerformanceGrid />
    </div>
  );
}
