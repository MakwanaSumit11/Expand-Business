"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Maximize2,
  AlertTriangle,
  CheckCircle2,
  X,
} from "lucide-react";
import type { DashboardBenchmarksDto } from "@business-expand/shared";

type ModalKey = "capture" | "visits" | "aov" | null;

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

function AovSparkline({
  values,
  height = 56,
}: {
  values: number[];
  height?: number;
}) {
  const max = Math.max(0, ...values);
  if (values.length < 2 || max === 0) {
    return (
      <div className="h-14 w-full border-t-[2px] border-[#A855F7] bg-gradient-to-b from-[#A855F7]/35 via-[#C084FC]/15 to-transparent" />
    );
  }

  const width = 280;
  const padY = 6;
  const usableH = height - padY * 2;
  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * width;
    const y = padY + usableH - (v / (max * 1.1)) * usableH;
    return { x, y };
  });

  const line = pts
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const area = `${line} L ${width} ${height} L 0 ${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="h-14 w-full overflow-visible"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="aov-grad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#A855F7" stopOpacity="0.35" />
          <stop offset="100%" stopColor="#C084FC" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      <path d={area} fill="url(#aov-grad)" />
      <path
        d={line}
        fill="none"
        stroke="#A855F7"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function BenchmarkCards({
  benchmarks,
  currency = "INR",
}: {
  benchmarks: DashboardBenchmarksDto | null;
  currency?: string;
}) {
  const [openModal, setOpenModal] = useState<ModalKey>(null);

  const capture = benchmarks?.captureRate30d ?? {
    validCapturedCount: 0,
    totalOrdersCount: 0,
    capturePercent: 0,
    industryBenchmarkPercent: 80,
  };
  const meetsBenchmark =
    capture.capturePercent >= capture.industryBenchmarkPercent;

  const funnel = benchmarks?.visitFunnel6m ?? {
    fifthVisitPercent: 0,
    steps: [
      { visitNumber: 1, label: "1st visit", count: 0, conversionPercent: 0 },
      { visitNumber: 2, label: "2nd visit", count: 0, conversionPercent: 0 },
      { visitNumber: 3, label: "3rd visit", count: 0, conversionPercent: 0 },
      { visitNumber: 4, label: "4th visit", count: 0, conversionPercent: 0 },
      { visitNumber: 5, label: "5th visit", count: 0, conversionPercent: 0 },
    ],
  };

  const aov = benchmarks?.aov12m ?? {
    overallAov: 0,
    series: [],
  };

  return (
    <>
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Card 1: Mobile numbers captured */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div>
            <div className="flex items-start justify-between">
              <span className="text-[38px] leading-none font-bold tracking-tight text-[#5A6577]">
                {capture.capturePercent}%
              </span>
              <button
                type="button"
                aria-label="Expand mobile capture metric"
                onClick={() => setOpenModal("capture")}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
              >
                <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
            <p className="mt-3 text-[14px] leading-snug text-[#64748B]">
              <span className="font-semibold text-[#475569]">
                {capture.validCapturedCount} valid mobile numbers captured
              </span>{" "}
              in the last 30 days
            </p>
          </div>

          <div
            className={`mt-6 flex items-center gap-3 rounded-xl p-3.5 ${
              meetsBenchmark ? "bg-emerald-50" : "bg-[#FDF0F0]"
            }`}
          >
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${
                meetsBenchmark
                  ? "bg-emerald-100 text-emerald-700"
                  : "bg-[#FAD9D9] text-[#DC2626]"
              }`}
            >
              {meetsBenchmark ? (
                <CheckCircle2 className="h-4 w-4" strokeWidth={2.2} />
              ) : (
                <AlertTriangle className="h-4 w-4" strokeWidth={2.2} />
              )}
            </div>
            <div>
              <p
                className={`text-[10.5px] font-semibold tracking-wide uppercase ${
                  meetsBenchmark ? "text-emerald-700" : "text-[#E11D48]"
                }`}
              >
                {meetsBenchmark
                  ? "Above Industry Average"
                  : "Below Industry Average"}
              </p>
              <p className="mt-0.5 text-[13px] font-semibold text-slate-900">
                Industry average is over {capture.industryBenchmarkPercent}%
              </p>
            </div>
          </div>
        </div>

        {/* Card 2: 5th visit funnel */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div>
            <div className="flex items-start justify-between">
              <span className="text-[38px] leading-none font-bold tracking-tight text-[#5A6577]">
                {funnel.fifthVisitPercent}%
              </span>
              <button
                type="button"
                aria-label="Expand 5th visit funnel"
                onClick={() => setOpenModal("visits")}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
              >
                <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
            <p className="mt-3 text-[14px] leading-snug text-[#64748B]">
              customers make it till the 5th visit in last 6 months
            </p>
          </div>

          <div className="mt-8 pt-4">
            <div className="relative flex items-center justify-between px-2">
              <div className="absolute right-4 left-4 top-[7px] h-[1.5px] bg-[#F472B6]" />
              {funnel.steps.map((step, idx) => (
                <div
                  key={step.label}
                  className="relative z-10 flex flex-col items-center"
                >
                  {idx > 0 && (
                    <span className="absolute -top-4 rounded bg-slate-900/85 px-1.5 py-0.5 text-[9px] font-semibold text-white">
                      {step.conversionPercent}%
                    </span>
                  )}
                  <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-[#EC4899] shadow-xs" />
                  <span className="mt-2.5 text-[9.5px] whitespace-nowrap text-slate-500">
                    {step.label}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Card 3: Average Order Value */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div>
            <div className="flex items-start justify-between">
              <span className="text-[38px] leading-none font-bold tracking-tight text-[#5A6577]">
                {formatCurrency(aov.overallAov, currency)}
              </span>
              <button
                type="button"
                aria-label="Expand Average Order Value chart"
                onClick={() => setOpenModal("aov")}
                className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50"
              >
                <Maximize2 className="h-3.5 w-3.5" strokeWidth={1.75} />
              </button>
            </div>
            <p className="mt-3 text-[14px] leading-snug text-[#64748B]">
              Average Order Value of last 12 months.
            </p>
          </div>

          <div className="mt-8 pt-2">
            <AovSparkline
              values={aov.series.map((s) => s.averageOrderValue)}
            />
          </div>
        </div>
      </section>

      {openModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {openModal === "capture" &&
                    "Mobile Number Capture Rate (30d)"}
                  {openModal === "visits" && "5-Visit Retention Funnel (6m)"}
                  {openModal === "aov" && "Average Order Value (12m)"}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {openModal === "capture" &&
                    "Add customers via POS integration, QR check-in, or CSV import to raise capture above 80%."}
                  {openModal === "visits" &&
                    "Shows how many customers return for their 2nd, 3rd, 4th, and 5th visits."}
                  {openModal === "aov" &&
                    "Monthly average bill size across the last 12 months."}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpenModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {openModal === "capture" && (
              <div className="mt-5 space-y-4">
                <div className="rounded-xl bg-slate-50 p-4">
                  <div className="flex justify-between text-xs font-medium text-slate-600">
                    <span>
                      Valid mobile numbers: {capture.validCapturedCount}
                    </span>
                    <span>Total 30d orders: {capture.totalOrdersCount}</span>
                  </div>
                  <div className="mt-2.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-200">
                    <div
                      className={`h-full rounded-full ${
                        meetsBenchmark ? "bg-emerald-500" : "bg-rose-500"
                      }`}
                      style={{
                        width: `${Math.min(100, capture.capturePercent)}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <Link
                    href="/qr-code"
                    className="rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                  >
                    Create Counter QR
                  </Link>
                  <Link
                    href="/add-customers"
                    className="rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Connect POS
                  </Link>
                </div>
              </div>
            )}

            {openModal === "visits" && (
              <div className="mt-5 space-y-2.5">
                {funnel.steps.map((step) => (
                  <div key={step.visitNumber} className="space-y-1">
                    <div className="flex justify-between text-xs">
                      <span className="font-medium text-slate-700">
                        {step.label}
                      </span>
                      <span className="font-semibold text-slate-900">
                        {step.count} customers ({step.conversionPercent}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-[#EC4899]"
                        style={{
                          width: `${Math.min(100, step.conversionPercent)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {openModal === "aov" && (
              <div className="mt-5 space-y-3">
                {aov.series.length === 0 ? (
                  <div className="flex h-36 items-center justify-center rounded-xl bg-slate-50 text-xs font-medium text-slate-500">
                    No transaction data recorded yet.
                  </div>
                ) : (
                  <div className="grid max-h-60 grid-cols-3 gap-2 overflow-y-auto">
                    {aov.series.map((pt) => (
                      <div
                        key={pt.month}
                        className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
                      >
                        <p className="text-slate-500">{pt.month}</p>
                        <p className="mt-1 text-sm font-bold text-slate-900">
                          {formatCurrency(pt.averageOrderValue, currency)}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {pt.orderCount} orders
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
