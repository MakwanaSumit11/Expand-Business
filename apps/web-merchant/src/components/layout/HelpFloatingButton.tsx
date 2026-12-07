"use client";

import { useState } from "react";
import { HelpCircle, X } from "lucide-react";

export function HelpFloatingButton() {
  const [open, setOpen] = useState(false);

  return (
    <div className="fixed right-5 bottom-5 z-40">
      {open && (
        <div className="mb-2.5 w-64 rounded-2xl border border-slate-200 bg-white p-4 shadow-xl">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-900">
              Need help getting started?
            </span>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <ul className="mt-2.5 space-y-1.5 text-xs text-slate-600">
            <li className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              1. Configure your Business Hours
            </li>
            <li className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              2. Launch a Loyalty or QR program
            </li>
            <li className="rounded-lg bg-slate-50 px-2.5 py-1.5">
              3. Add or import customer contacts
            </li>
          </ul>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-[0_4px_14px_rgba(15,23,42,0.1)] transition hover:bg-slate-50"
      >
        <HelpCircle className="h-4 w-4 text-slate-700" strokeWidth={1.75} />
        <span>Help</span>
      </button>
    </div>
  );
}
