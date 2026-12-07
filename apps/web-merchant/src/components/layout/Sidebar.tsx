"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Sparkles,
  Megaphone,
  Users,
  HeartHandshake,
  RefreshCw,
  Smile,
  QrCode,
  UserPlus,
  CreditCard,
  MessageCircle,
  UserRoundPlus,
  Settings,
} from "lucide-react";
import { SIDEBAR_MODULES } from "@reelo/shared";

const ICONS = {
  dashboard: BarChart3,
  "smart-insights": Sparkles,
  campaigns: Megaphone,
  "customer-insights": Users,
  loyalty: HeartHandshake,
  "auto-campaigns": RefreshCw,
  feedback: Smile,
  "qr-code": QrCode,
  referrals: UserPlus,
  membership: CreditCard,
  "whatsapp-chat": MessageCircle,
  "add-customers": UserRoundPlus,
} as const;

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="flex w-60 shrink-0 flex-col border-r border-slate-200 bg-white px-3 py-5">
      <div className="mb-6 flex items-center gap-2 px-3">
        <div className="h-7 w-7 rounded-lg bg-teal-600" />
        <span className="text-xl font-bold tracking-tight text-slate-800">
          reelo
        </span>
      </div>

      <nav className="flex-1 space-y-1">
        {SIDEBAR_MODULES.map((item) => {
          const Icon = ICONS[item.key];
          const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isActive
                  ? "bg-teal-50 text-teal-700"
                  : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-4 border-t border-slate-200 pt-3">
        <Link
          href="/settings"
          className={`flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
            pathname.startsWith("/settings")
              ? "bg-teal-50 text-teal-700"
              : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
          }`}
        >
          <Settings className="h-4 w-4 shrink-0" />
          <span>Settings &amp; Credits</span>
        </Link>
      </div>
    </aside>
  );
}
