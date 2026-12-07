import Link from "next/link";

const HIGHLIGHTS = [
  { label: "Sales", value: "₹0" },
  { label: "Orders", value: "0" },
  { label: "Customers", value: "0" },
  { label: "Rewards Redeemed", value: "0" },
];

const CREDITS = [
  { label: "SMS", balance: 100 },
  { label: "Email", balance: 100 },
  { label: "Whatsapp Utility", balance: 100 },
  { label: "Whatsapp Marketing", balance: 100 },
];

export default function DashboardPage() {
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold text-slate-900">Dashboard</h1>
        <div className="flex items-center gap-2">
          <button className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-medium text-white">
            Yesterday
          </button>
          <button className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700">
            Today
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {HIGHLIGHTS.map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-slate-200 bg-white p-5"
          >
            <p className="text-sm font-medium text-slate-500">{card.label}</p>
            <p className="mt-2 text-2xl font-bold text-slate-900">{card.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-amber-300 bg-amber-50 px-5 py-3.5">
        <p className="text-sm text-amber-950">
          <span className="font-semibold">Seeing the wrong data?</span> Your
          Business Hours might not be configured correctly.
        </p>
        <Link
          href="/settings"
          className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-medium text-white"
        >
          Set Business Hours →
        </Link>
      </div>

      <section className="rounded-xl border border-slate-200 bg-white p-5">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900">
            Your Credits Balance
          </h2>
          <Link
            href="/settings"
            className="rounded-lg bg-teal-600 px-3.5 py-1.5 text-xs font-medium text-white"
          >
            Refill Credits
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CREDITS.map((credit) => (
            <div
              key={credit.label}
              className="rounded-lg border border-slate-100 bg-slate-50 p-4"
            >
              <p className="text-xl font-bold text-slate-900">{credit.balance}</p>
              <p className="mt-1 text-xs font-medium text-slate-600">
                {credit.label}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
