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
} from "lucide-react";
import { SIDEBAR_MODULES } from "@business-expand/shared";
import { BrandLogo } from "./BrandLogo";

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
    <aside className="sticky top-0 flex h-screen w-[224px] shrink-0 flex-col bg-white px-3 pt-4 pb-4">
      <div className="mb-5 px-2">
        <Link href="/dashboard" className="inline-flex items-center">
          <BrandLogo />
        </Link>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto pr-0.5">
        {SIDEBAR_MODULES.map((item) => {
          const Icon = ICONS[item.key];
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          return (
            <Link
              key={item.key}
              href={item.href}
              className={`flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-colors ${
                isActive
                  ? "bg-[#E7F5F5] font-medium text-[#0F8B8D]"
                  : "font-normal text-[#475569] hover:bg-slate-50 hover:text-slate-900"
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive ? "text-[#0F8B8D]" : "text-[#64748B]"
                }`}
                strokeWidth={1.75}
              />
              <span className="truncate">{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
