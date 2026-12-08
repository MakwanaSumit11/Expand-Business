"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Bell,
  Building2,
  CheckCircle2,
  ClipboardList,
  GitBranch,
  LogOut,
  PlayCircle,
  Settings,
  User,
  UserCheck,
  X,
} from "lucide-react";
import { useAuth } from "@/components/auth/AuthProvider";

const PROFILE_MENU_ITEMS = [
  {
    label: "Your Account",
    href: "/settings?tab=account",
    icon: User,
  },
  {
    label: "Store Details",
    href: "/settings?tab=store",
    icon: Building2,
  },
  {
    label: "My Plans",
    href: "/settings?tab=plans",
    icon: ClipboardList,
  },
  {
    label: "Invite Team",
    href: "/settings?tab=team",
    icon: UserCheck,
  },
  {
    label: "Channels",
    href: "/settings?tab=channels",
    icon: Settings,
  },
  {
    label: "Video Academy",
    href: "/settings?tab=academy",
    icon: PlayCircle,
  },
] as const;

export function TopHeader() {
  const { user, merchant, isDemoMode, logout } = useAuth();
  const [showNotifs, setShowNotifs] = useState(false);
  const [showProfile, setShowProfile] = useState(false);
  const [showDemoModal, setShowDemoModal] = useState(false);
  const [demoBooked, setDemoBooked] = useState(false);

  const headerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (headerRef.current && !headerRef.current.contains(e.target as Node)) {
        setShowNotifs(false);
        setShowProfile(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  const displayName = user?.name || "Store Owner";
  const displayRole = user?.roleTitle || "Store Owner";

  return (
    <>
      <header
        ref={headerRef}
        className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-slate-100 bg-white/95 px-6 backdrop-blur-sm"
      >
        <div className="flex items-center gap-2.5">
          {merchant?.name && (
            <span className="hidden text-xs font-semibold text-slate-700 sm:inline">
              {merchant.name}
            </span>
          )}
          {isDemoMode && (
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-500">
              Local Demo Mode
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <Link
            href="/customer-insights"
            className="mr-1 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[13px] font-medium text-[#0891B2] transition hover:bg-cyan-50"
          >
            <GitBranch className="h-3.5 w-3.5" strokeWidth={2} />
            <span>Customer life cycle</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setDemoBooked(false);
              setShowDemoModal(true);
            }}
            className="rounded-lg border border-slate-200 bg-white px-3.5 py-1.5 text-[13px] font-medium text-slate-800 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:bg-slate-50"
          >
            Book a Demo
          </button>

          <div className="relative">
            <button
              type="button"
              aria-label="Notifications"
              onClick={() => {
                setShowNotifs((v) => !v);
                setShowProfile(false);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:bg-slate-50"
            >
              <Bell className="h-4 w-4" strokeWidth={1.75} />
            </button>

            {showNotifs && (
              <div className="absolute right-0 mt-2 w-72 rounded-xl border border-slate-200 bg-white p-3.5 shadow-lg">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-900">
                    Notifications
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowNotifs(false)}
                    className="text-slate-400 hover:text-slate-600"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <p className="rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                  You&apos;re all caught up. Configure your Business Hours to
                  track daily highlights accurately.
                </p>
              </div>
            )}
          </div>

          <div className="relative">
            <button
              type="button"
              aria-label="Account"
              onClick={() => {
                setShowProfile((v) => !v);
                setShowNotifs(false);
              }}
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition hover:bg-slate-50"
            >
              <User className="h-4 w-4" strokeWidth={1.75} />
            </button>

            {showProfile && (
              <div className="absolute right-0 mt-2 w-64 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl">
                <div className="border-b border-slate-100 px-4 py-3.5">
                  <p className="truncate text-sm font-semibold text-slate-900">
                    {displayName}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-slate-500">
                    {displayRole}
                  </p>
                </div>

                <div className="divide-y divide-slate-100">
                  {PROFILE_MENU_ITEMS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <Link
                        key={item.label}
                        href={item.href}
                        onClick={() => setShowProfile(false)}
                        className="flex items-center gap-3 px-4 py-3 text-sm font-normal text-slate-800 transition-colors hover:bg-slate-50"
                      >
                        <Icon
                          className="h-4 w-4 shrink-0 text-slate-700"
                          strokeWidth={1.75}
                        />
                        <span>{item.label}</span>
                      </Link>
                    );
                  })}

                  <button
                    type="button"
                    onClick={() => {
                      setShowProfile(false);
                      logout();
                    }}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium text-rose-500 transition-colors hover:bg-rose-50"
                  >
                    <LogOut className="h-4 w-4 shrink-0" strokeWidth={1.75} />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {showDemoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/35 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900">
                  Book a Product Walkthrough
                </h3>
                <p className="mt-1 text-xs text-slate-500">
                  Schedule a 15-minute session to set up Loyalty, QR Codes, and
                  WhatsApp Campaigns.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDemoModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {demoBooked ? (
              <div className="mt-5 flex items-center gap-2.5 rounded-xl bg-teal-50 p-4 text-sm text-teal-800">
                <CheckCircle2 className="h-5 w-5 shrink-0 text-teal-600" />
                <span>
                  Demo request noted! Our onboarding specialist will reach out
                  shortly.
                </span>
              </div>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setDemoBooked(true);
                }}
                className="mt-4 space-y-3"
              >
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    Preferred Date &amp; Time
                  </label>
                  <input
                    type="text"
                    defaultValue="Tomorrow, 3:00 PM IST"
                    className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-800 focus:border-teal-500 focus:outline-none"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setShowDemoModal(false)}
                    className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-[#0F8B8D] px-4 py-2 text-xs font-medium text-white hover:bg-[#0D787A]"
                  >
                    Confirm Slot
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
