"use client";

import { useState } from "react";
import { Zap, ChevronDown, Maximize2, X } from "lucide-react";

type MetricTab = "sales" | "orders" | "customers" | "rewards";

const TABS: { key: MetricTab; label: string; value: string }[] = [
  { key: "sales", label: "Total Sales", value: "₹0" },
  { key: "orders", label: "Total Orders", value: "0" },
  { key: "customers", label: "Total Customers", value: "0" },
  { key: "rewards", label: "Rewards Redeemed", value: "0" },
];

const RANGES = [
  { label: "Last 12 Weeks", dates: "14,Sep 26 - 07,Dec 26" },
  { label: "Last 4 Weeks", dates: "10,Nov 26 - 07,Dec 26" },
  { label: "Last 6 Months", dates: "08,Jun 26 - 07,Dec 26" },
];

export function BusinessHighlightsChart() {
  const [activeTab, setActiveTab] = useState<MetricTab>("sales");
  const [selectedRangeIdx, setSelectedRangeIdx] = useState(0);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);

  const selectedRange = RANGES[selectedRangeIdx];

  const chartBody = (heightClass: string) => (
    <div
      className={`relative flex ${heightClass} w-full items-center justify-center`}
    >
      <div className="rounded-lg border border-slate-100 bg-white px-4 py-2 text-xs font-semibold text-slate-900 shadow-[0_2px_12px_rgba(15,23,42,0.06)]">
        No Data Available
      </div>
    </div>
  );

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <Zap className="h-4 w-4 text-slate-700" strokeWidth={1.75} />
        <h2 className="text-[15px] font-semibold text-slate-900">
          Business Highlights
        </h2>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white px-6 pt-5 pb-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-9">
            {TABS.map((tab) => {
              const isActive = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`pb-3.5 text-left transition-colors ${
                    isActive
                      ? "border-b-2 border-slate-900 text-slate-900"
                      : "border-b-2 border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <div
                    className={`text-[18px] leading-tight font-bold ${
                      isActive ? "text-slate-900" : "text-slate-600"
                    }`}
                  >
                    {tab.value}
                  </div>
                  <div
                    className={`mt-1 text-[13px] ${
                      isActive ? "font-semibold text-slate-900" : "font-normal text-slate-500"
                    }`}
                  >
                    {tab.label}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2 pb-3">
            <div className="relative">
              <button
                type="button"
                onClick={() => setRangeOpen((v) => !v)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs shadow-[0_1px_2px_rgba(0,0,0,0.02)] transition hover:bg-slate-50"
              >
                <span className="font-semibold text-slate-900">
                  {selectedRange.label}
                </span>
                <span className="text-slate-400">{selectedRange.dates}</span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
              </button>

              {rangeOpen && (
                <div className="absolute right-0 z-10 mt-1.5 w-60 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
                  {RANGES.map((r, idx) => (
                    <button
                      key={r.label}
                      type="button"
                      onClick={() => {
                        setSelectedRangeIdx(idx);
                        setRangeOpen(false);
                      }}
                      className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-xs ${
                        idx === selectedRangeIdx
                          ? "bg-teal-50 font-semibold text-teal-800"
                          : "text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      <span>{r.label}</span>
                      <span className="text-[11px] text-slate-400">
                        {r.dates}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              aria-label="Expand Business Highlights chart"
              onClick={() => setExpanded(true)}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
            >
              <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
            </button>
          </div>
        </div>

        {chartBody("h-[195px]")}
      </div>

      {expanded && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Business Highlights —{" "}
                  {TABS.find((t) => t.key === activeTab)?.label}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedRange.label} ({selectedRange.dates})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setExpanded(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {chartBody("h-72")}
          </div>
        </div>
      )}
    </section>
  );
}
