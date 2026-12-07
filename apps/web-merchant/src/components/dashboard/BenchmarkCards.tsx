"use client";

import { useState } from "react";
import { Maximize2, AlertTriangle, X } from "lucide-react";

type ModalKey = "capture" | "visits" | "aov" | null;

const VISIT_STEPS = ["1st visit", "2nd visit", "3rd visit", "4th visit", "5th visit"];

export function BenchmarkCards() {
  const [openModal, setOpenModal] = useState<ModalKey>(null);

  return (
    <>
      <section className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Card 1: Mobile numbers captured */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div>
            <div className="flex items-start justify-between">
              <span className="text-[38px] leading-none font-bold tracking-tight text-[#5A6577]">
                0%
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
                0 valid mobile numbers captured
              </span>{" "}
              in the last 30 days
            </p>
          </div>

          <div className="mt-6 flex items-center gap-3 rounded-xl bg-[#FDF0F0] p-3.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#FAD9D9] text-[#DC2626]">
              <AlertTriangle className="h-4 w-4" strokeWidth={2.2} />
            </div>
            <div>
              <p className="text-[10.5px] font-semibold tracking-wide text-[#E11D48] uppercase">
                Below Industry Average
              </p>
              <p className="mt-0.5 text-[13px] font-semibold text-slate-900">
                Industry average is over 80%
              </p>
            </div>
          </div>
        </div>

        {/* Card 2: 5th visit funnel */}
        <div className="flex flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-6 shadow-[0_1px_2px_rgba(15,23,42,0.02)]">
          <div>
            <div className="flex items-start justify-between">
              <span className="text-[38px] leading-none font-bold tracking-tight text-[#5A6577]">
                0%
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
              {VISIT_STEPS.map((label, idx) => (
                <div
                  key={label}
                  className="relative z-10 flex flex-col items-center"
                >
                  {idx > 0 && (
                    <span className="absolute -top-2.5 rounded bg-slate-900/80 px-1 py-0.2 text-[9px] font-semibold text-white">
                      0%
                    </span>
                  )}
                  <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-[#EC4899] shadow-xs" />
                  <span className="mt-2.5 text-[9.5px] whitespace-nowrap text-slate-500">
                    {label}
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
                ₹0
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
            <div className="h-14 w-full border-t-[2px] border-[#A855F7] bg-gradient-to-b from-[#A855F7]/35 via-[#C084FC]/15 to-transparent" />
          </div>
        </div>
      </section>

      {openModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  {openModal === "capture" && "Mobile Number Capture Rate (30d)"}
                  {openModal === "visits" && "5-Visit Retention Funnel (6m)"}
                  {openModal === "aov" && "Average Order Value (12m)"}
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  {openModal === "capture" &&
                    "Add customers via POS integration, QR check-in, or CSV import to raise capture above 80%."}
                  {openModal === "visits" &&
                    "Shows the percentage of customers who return for 2nd, 3rd, 4th, and 5th visits."}
                  {openModal === "aov" &&
                    "Tracks monthly average bill size once orders start flowing in."}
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
            <div className="mt-5 flex h-36 items-center justify-center rounded-xl bg-slate-50 text-xs font-medium text-slate-500">
              No transaction data recorded yet.
            </div>
          </div>
        </div>
      )}
    </>
  );
}
