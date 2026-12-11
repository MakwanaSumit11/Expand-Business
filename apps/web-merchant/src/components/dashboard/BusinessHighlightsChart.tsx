"use client";

import { useEffect, useState } from "react";
import { Zap, ChevronDown, Maximize2, X } from "lucide-react";
import type { DashboardTrendsDto, TrendBucketDto } from "@business-expand/shared";
import { apiClient } from "@/lib/api-client";

type MetricTab = "sales" | "orders" | "customers" | "rewards";

const RANGES = [
  { label: "Last 12 Weeks", weeks: 12 },
  { label: "Last 4 Weeks", weeks: 4 },
  { label: "Last 6 Months", weeks: 24 },
] as const;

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

function getBucketValue(bucket: TrendBucketDto, tab: MetricTab): number {
  if (tab === "sales") return bucket.sales;
  if (tab === "orders") return bucket.orders;
  if (tab === "customers") return bucket.customers;
  return bucket.rewardsRedeemed;
}

function formatDateRange(series: TrendBucketDto[]): string {
  if (!series.length) return "Last 12 Weeks";
  const fmt = (iso: string) =>
    new Date(iso).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "2-digit",
    });
  return `${fmt(series[0].startDate)} - ${fmt(series[series.length - 1].endDate)}`;
}

function formatAxisTick(value: number, activeTab: MetricTab, currency: string): string {
  if (activeTab === "sales") {
    if (value >= 100000) return `${currency === "INR" ? "₹" : ""}${(value / 100000).toFixed(1)}L`;
    if (value >= 1000) return `${currency === "INR" ? "₹" : ""}${Math.round(value / 1000)}k`;
    return formatCurrency(value, currency);
  }
  return value.toLocaleString("en-IN");
}

function buildSmoothPath(pts: Array<{ x: number; y: number }>): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  let d = `M ${pts[0].x.toFixed(2)} ${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    const midX = ((p0.x + p1.x) / 2).toFixed(2);
    d += ` C ${midX} ${p0.y.toFixed(2)}, ${midX} ${p1.y.toFixed(2)}, ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`;
  }
  return d;
}

function TrendSvgChart({
  series,
  activeTab,
  currency,
  heightClass,
}: {
  series: TrendBucketDto[];
  activeTab: MetricTab;
  currency: string;
  heightClass: string;
}) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  const values = series.map((b) => getBucketValue(b, activeTab));
  const rawMax = Math.max(0, ...values);

  if (series.length === 0 || rawMax === 0) {
    return (
      <div
        className={`relative flex ${heightClass} w-full items-center justify-center`}
      >
        <div className="rounded-lg border border-slate-100 bg-white px-4 py-2 text-xs font-semibold text-slate-900 shadow-[0_2px_12px_rgba(15,23,42,0.06)]">
          No Data Available
        </div>
      </div>
    );
  }

  const maxAxis = Math.ceil(rawMax * 1.15);
  const svgW = 800;
  const svgH = 200;

  const points = series.map((bucket, idx) => {
    const val = getBucketValue(bucket, activeTab);
    const xPct =
      series.length === 1 ? 50 : (idx / (series.length - 1)) * 100;
    const ratio = maxAxis > 0 ? val / maxAxis : 0;
    const yPct = 100 - ratio * 100;
    return {
      x: (xPct / 100) * svgW,
      y: (yPct / 100) * svgH,
      xPct,
      yPct,
      val,
      label: bucket.label,
    };
  });

  const linePath = buildSmoothPath(points);
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(2)} ${svgH} L ${points[0].x.toFixed(2)} ${svgH} Z`;

  const strokeColor =
    activeTab === "sales"
      ? "#0F8B8D"
      : activeTab === "orders"
        ? "#EC4899"
        : activeTab === "customers"
          ? "#0EA5E9"
          : "#8B5CF6";

  const labelStep = Math.max(1, Math.ceil(series.length / 7));
  const hovered = hoveredIdx !== null ? points[hoveredIdx] : null;
  const prevVal =
    hoveredIdx !== null && hoveredIdx > 0 ? points[hoveredIdx - 1].val : null;
  const wowPct =
    hovered && prevVal && prevVal > 0
      ? Math.round(((hovered.val - prevVal) / prevVal) * 100)
      : null;

  return (
    <div className="pt-4">
      <div className="flex gap-3">
        {/* Y-Axis ticks (crisp HTML, never stretched) */}
        <div
          className={`flex ${heightClass} w-12 shrink-0 flex-col justify-between text-right text-[11px] font-medium text-slate-400 select-none`}
        >
          <span>{formatAxisTick(maxAxis, activeTab, currency)}</span>
          <span>{formatAxisTick(Math.round(maxAxis / 2), activeTab, currency)}</span>
          <span>0</span>
        </div>

        {/* Plot Canvas */}
        <div className={`relative flex-1 ${heightClass}`}>
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="h-full w-full overflow-visible"
            preserveAspectRatio="none"
          >
            <defs>
              <linearGradient id={`grad-${activeTab}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={strokeColor} stopOpacity="0.22" />
                <stop offset="100%" stopColor={strokeColor} stopOpacity="0.01" />
              </linearGradient>
            </defs>

            {[0, 0.5, 1].map((frac) => {
              const y = svgH * (1 - frac);
              return (
                <line
                  key={frac}
                  x1={0}
                  y1={y}
                  x2={svgW}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeDasharray={frac === 0 ? undefined : "4 4"}
                  strokeWidth="1"
                  vectorEffect="non-scaling-stroke"
                />
              );
            })}

            <path d={areaPath} fill={`url(#grad-${activeTab})`} />
            <path
              d={linePath}
              fill="none"
              stroke={strokeColor}
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>

          {/* Vertical Hover Crosshair */}
          {hovered && (
            <div
              className="pointer-events-none absolute top-0 bottom-0 w-px border-l border-dashed border-slate-300"
              style={{ left: `${hovered.xPct}%` }}
            />
          )}

          {/* Crisp Circular HTML Markers & Hover Hit Targets */}
          {points.map((pt, idx) => {
            const isHovered = hoveredIdx === idx;
            return (
              <div
                key={pt.label + idx}
                className="absolute inset-y-0"
                style={{
                  left: `${pt.xPct}%`,
                  width: `${100 / Math.max(points.length, 1)}%`,
                  transform: "translateX(-50%)",
                }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onMouseLeave={() => setHoveredIdx(null)}
              >
                <div
                  className={`pointer-events-none absolute left-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white transition-transform duration-150 ${
                    isHovered ? "h-3.5 w-3.5 scale-110 shadow-sm" : "h-2.5 w-2.5"
                  }`}
                  style={{
                    top: `${pt.yPct}%`,
                    border: `2.5px solid ${strokeColor}`,
                  }}
                />
              </div>
            );
          })}

          {/* Tooltip */}
          {hovered && (
            <div
              className="pointer-events-none absolute -top-2 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-[11px] font-medium text-white shadow-lg"
              style={{
                left: `${Math.min(92, Math.max(8, hovered.xPct))}%`,
              }}
            >
              <span className="text-slate-300">{hovered.label}: </span>
              <span className="font-bold">
                {activeTab === "sales"
                  ? formatCurrency(hovered.val, currency)
                  : hovered.val.toLocaleString("en-IN")}
              </span>
              {wowPct !== null && (
                <span
                  className={`ml-1.5 font-semibold ${
                    wowPct >= 0 ? "text-emerald-300" : "text-rose-300"
                  }`}
                >
                  ({wowPct >= 0 ? `+${wowPct}%` : `${wowPct}%`})
                </span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* X-Axis Labels (crisp HTML, never stretched) */}
      <div className="mt-2.5 flex justify-between pl-15 text-[11px] font-medium text-slate-400">
        {points.map((pt, idx) => (
          <span
            key={pt.label + idx}
            className={
              idx % labelStep === 0 || idx === points.length - 1
                ? "inline-block"
                : "hidden sm:inline-block sm:opacity-0"
            }
          >
            {pt.label}
          </span>
        ))}
      </div>
    </div>
  );
}

export function BusinessHighlightsChart({
  currency = "INR",
}: {
  currency?: string;
}) {
  const [activeTab, setActiveTab] = useState<MetricTab>("sales");
  const [selectedRangeIdx, setSelectedRangeIdx] = useState(0);
  const [rangeOpen, setRangeOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [trends, setTrends] = useState<DashboardTrendsDto | null>(null);
  const [loading, setLoading] = useState(true);

  const selectedRange = RANGES[selectedRangeIdx];

  useEffect(() => {
    let active = true;
    setLoading(true);
    void apiClient
      .getAnalyticsTrends(selectedRange.weeks)
      .then((res) => {
        if (active) setTrends(res.data);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedRange.weeks]);

  const tabs: { key: MetricTab; label: string; value: string }[] = [
    {
      key: "sales",
      label: "Total Sales",
      value: formatCurrency(trends?.totals.sales ?? 0, currency),
    },
    {
      key: "orders",
      label: "Total Orders",
      value: String(trends?.totals.orders ?? 0),
    },
    {
      key: "customers",
      label: "Total Customers",
      value: String(trends?.totals.customers ?? 0),
    },
    {
      key: "rewards",
      label: "Rewards Redeemed",
      value: String(trends?.totals.rewardsRedeemed ?? 0),
    },
  ];

  const dateRangeLabel = trends
    ? formatDateRange(trends.series)
    : `${selectedRange.weeks} weeks`;

  return (
    <section id="business-highlights" className="space-y-3 scroll-mt-6">
      <div className="flex items-center gap-2">
        <Zap className="h-4 w-4 text-slate-700" strokeWidth={1.75} />
        <h2 className="text-[15px] font-semibold text-slate-900">
          Business Highlights
        </h2>
      </div>

      <div className="rounded-2xl border border-slate-200/90 bg-white px-6 pt-5 pb-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100">
          <div className="flex flex-wrap items-center gap-9">
            {tabs.map((tab) => {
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
                      isActive
                        ? "font-semibold text-slate-900"
                        : "font-normal text-slate-500"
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
                <span className="hidden text-slate-400 sm:inline">
                  {dateRangeLabel}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
              </button>

              {rangeOpen && (
                <div className="absolute right-0 z-10 mt-1.5 w-48 rounded-xl border border-slate-200 bg-white p-1.5 shadow-lg">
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

        {loading && !trends ? (
          <div className="mt-4 h-[195px] animate-pulse rounded-xl bg-slate-50" />
        ) : (
          <TrendSvgChart
            series={trends?.series ?? []}
            activeTab={activeTab}
            currency={currency}
            heightClass="h-[195px]"
          />
        )}
      </div>

      {expanded && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Business Highlights —{" "}
                  {tabs.find((t) => t.key === activeTab)?.label}
                </h3>
                <p className="mt-0.5 text-xs text-slate-500">
                  {selectedRange.label} ({dateRangeLabel})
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
            <TrendSvgChart
              series={trends?.series ?? []}
              activeTab={activeTab}
              currency={currency}
              heightClass="h-72"
            />
          </div>
        </div>
      )}
    </section>
  );
}
