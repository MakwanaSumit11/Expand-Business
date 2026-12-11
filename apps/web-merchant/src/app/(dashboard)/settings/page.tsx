"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Building2,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Globe,
  Mail,
  MessageSquare,
  Palette,
  PlayCircle,
  Save,
  Settings,
  Smartphone,
  Star,
  Store,
  User,
  UserCheck,
} from "lucide-react";
import {
  UpdateBusinessHoursSchema,
  UpdateMerchantSchema,
  UpdateProfileSchema,
  type BusinessHoursItemDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiClient } from "@/lib/api-client";

type SettingsTab =
  | "store"
  | "account"
  | "plans"
  | "team"
  | "channels"
  | "academy";

const TABS: Array<{ key: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
  { key: "store", label: "Store Details", icon: Building2 },
  { key: "account", label: "Your Account", icon: User },
  { key: "plans", label: "My Plans", icon: ClipboardList },
  { key: "team", label: "Invite Team", icon: UserCheck },
  { key: "channels", label: "Channels", icon: Settings },
  { key: "academy", label: "Video Academy", icon: PlayCircle },
];

const DAY_LABELS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
] as const;

const TIMEZONE_OPTIONS = [
  "Asia/Kolkata",
  "Asia/Dubai",
  "Asia/Singapore",
  "Europe/London",
  "America/New_York",
  "America/Los_Angeles",
] as const;

const CURRENCY_OPTIONS = ["INR", "USD", "AED", "GBP", "EUR", "SGD"] as const;

function buildDefaultHours(): BusinessHoursItemDto[] {
  return DAY_LABELS.map((_, dayOfWeek) => ({
    dayOfWeek,
    openTime: "10:00",
    closeTime: "22:30",
    isClosed: false,
  }));
}

function SettingsContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, merchant, setMerchant, setUser } = useAuth();

  const rawTab = searchParams.get("tab") as SettingsTab | null;
  const activeTab: SettingsTab =
    rawTab && TABS.some((t) => t.key === rawTab) ? rawTab : "store";

  // Account profile state
  const [accountName, setAccountName] = useState(user?.name ?? "");
  const [accountEmail, setAccountEmail] = useState(user?.email ?? "");
  const [accountRole, setAccountRole] = useState(
    user?.roleTitle ?? "Store Owner"
  );
  const [savingAccount, setSavingAccount] = useState(false);
  const [accountFeedback, setAccountFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Store branding & hours state
  const [name, setName] = useState("");
  const [logoUrl, setLogoUrl] = useState("");
  const [bannerUrl, setBannerUrl] = useState("");
  const [primaryColor, setPrimaryColor] = useState("#0D9488");
  const [currency, setCurrency] = useState("INR");
  const [timezone, setTimezone] = useState("Asia/Kolkata");
  const [googleReviewUrl, setGoogleReviewUrl] = useState("");
  const [address, setAddress] = useState("");
  const [hours, setHours] = useState<BusinessHoursItemDto[]>(buildDefaultHours);

  const [loading, setLoading] = useState(true);
  const [savingBrand, setSavingBrand] = useState(false);
  const [savingHours, setSavingHours] = useState(false);
  const [brandFeedback, setBrandFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [hoursFeedback, setHoursFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Team invite local state
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("Store Manager");
  const [teamMembers, setTeamMembers] = useState<
    Array<{ email: string; role: string; status: string }>
  >([]);

  useEffect(() => {
    if (user) {
      setAccountName(user.name);
      setAccountEmail(user.email);
      setAccountRole(user.roleTitle ?? "Store Owner");
    }
  }, [user]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const res = await apiClient.getMerchant();
        if (!active) return;
        const m = res.data;
        setName(m.name);
        setLogoUrl(m.logoUrl ?? "");
        setBannerUrl(m.bannerUrl ?? "");
        setPrimaryColor(m.primaryColor || "#0D9488");
        setCurrency(m.currency || "INR");
        setTimezone(m.timezone || "Asia/Kolkata");
        setGoogleReviewUrl(m.googleReviewUrl ?? "");
        setAddress(m.address ?? "");
        if (m.businessHours?.length === 7) {
          setHours([...m.businessHours].sort((a, b) => a.dayOfWeek - b.dayOfWeek));
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, []);

  function switchTab(tab: SettingsTab) {
    router.replace(`/settings?tab=${tab}`, { scroll: false });
  }

  async function handleSaveAccount(e: React.FormEvent) {
    e.preventDefault();
    setAccountFeedback(null);

    const parsed = UpdateProfileSchema.safeParse({
      name: accountName,
      email: accountEmail,
      roleTitle: accountRole,
    });
    if (!parsed.success) {
      setAccountFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check your profile details.",
      });
      return;
    }

    setSavingAccount(true);
    try {
      const res = await apiClient.updateProfile(parsed.data);
      setUser(res.data);
      setAccountFeedback({
        type: "success",
        text: "Account profile updated.",
      });
    } catch (err) {
      setAccountFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not update profile.",
      });
    } finally {
      setSavingAccount(false);
    }
  }

  async function handleSaveBranding(e: React.FormEvent) {
    e.preventDefault();
    setBrandFeedback(null);

    const parsed = UpdateMerchantSchema.safeParse({
      name,
      logoUrl,
      bannerUrl,
      primaryColor,
      currency,
      timezone,
      googleReviewUrl,
      address: address.trim() || null,
    });
    if (!parsed.success) {
      setBrandFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Please fix invalid fields.",
      });
      return;
    }

    setSavingBrand(true);
    try {
      const res = await apiClient.updateMerchant(parsed.data);
      setMerchant(res.data);
      setBrandFeedback({
        type: "success",
        text: "Store branding and preferences saved.",
      });
    } catch (err) {
      setBrandFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to save store settings.",
      });
    } finally {
      setSavingBrand(false);
    }
  }

  function updateDayRow(
    dayOfWeek: number,
    patch: Partial<BusinessHoursItemDto>
  ) {
    setHours((prev) =>
      prev.map((row) =>
        row.dayOfWeek === dayOfWeek ? { ...row, ...patch } : row
      )
    );
  }

  function copyMondayToAll() {
    const monday = hours.find((h) => h.dayOfWeek === 1);
    if (!monday) return;
    setHours((prev) =>
      prev.map((row) => ({
        ...row,
        openTime: monday.openTime,
        closeTime: monday.closeTime,
        isClosed: monday.isClosed,
      }))
    );
  }

  async function handleSaveHours(e: React.FormEvent) {
    e.preventDefault();
    setHoursFeedback(null);

    const parsed = UpdateBusinessHoursSchema.safeParse({ hours });
    if (!parsed.success) {
      setHoursFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check your business hours.",
      });
      return;
    }

    setSavingHours(true);
    try {
      const res = await apiClient.updateBusinessHours(parsed.data);
      if (merchant) {
        setMerchant({ ...merchant, businessHours: res.data });
      }
      setHoursFeedback({
        type: "success",
        text: "7-day business hours updated.",
      });
    } catch (err) {
      setHoursFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to update hours.",
      });
    } finally {
      setSavingHours(false);
    }
  }

  function handleAddInvite(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setTeamMembers((prev) => [
      { email: inviteEmail.trim(), role: inviteRole, status: "Pending Invite" },
      ...prev,
    ]);
    setInviteEmail("");
  }

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        <div className="h-8 w-48 animate-pulse rounded bg-slate-200" />
        <div className="h-64 animate-pulse rounded-xl bg-slate-200" />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Settings &amp; Account
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Manage your profile, store details, business hours, team access, and
          messaging channels.
        </p>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => switchTab(tab.key)}
              className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                isActive
                  ? "bg-teal-600 text-white"
                  : "bg-white text-slate-600 hover:bg-slate-100"
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Tab: Your Account */}
      {activeTab === "account" && (
        <form
          onSubmit={handleSaveAccount}
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
        >
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                <User className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Your Account
                </h2>
                <p className="text-xs text-slate-500">
                  Update your display name, login email, and role shown in the
                  top menu and dashboard greeting.
                </p>
              </div>
            </div>
            <button
              type="submit"
              disabled={savingAccount}
              className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              <Save className="h-4 w-4" />
              {savingAccount ? "Saving..." : "Save account"}
            </button>
          </div>

          {accountFeedback && (
            <div
              className={`mb-5 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${
                accountFeedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              {accountFeedback.type === "success" && (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              )}
              <span>{accountFeedback.text}</span>
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Full Name
              </label>
              <input
                type="text"
                value={accountName}
                onChange={(e) => setAccountName(e.target.value)}
                placeholder="Enter your name"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Role Title
              </label>
              <input
                type="text"
                value={accountRole}
                onChange={(e) => setAccountRole(e.target.value)}
                placeholder="Store Owner"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                Email Address
              </label>
              <input
                type="email"
                value={accountEmail}
                onChange={(e) => setAccountEmail(e.target.value)}
                placeholder="owner@yourstore.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
              />
            </div>
          </div>
        </form>
      )}

      {/* Tab: Store Details */}
      {activeTab === "store" && (
        <div className="space-y-8">
          <form
            onSubmit={handleSaveBranding}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                  <Store className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Store Branding &amp; Preferences
                  </h2>
                  <p className="text-xs text-slate-500">
                    Shown on your customer QR check-in microsite and loyalty
                    wallet.
                  </p>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingBrand}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                <Save className="h-4 w-4" />
                {savingBrand ? "Saving..." : "Save branding"}
              </button>
            </div>

            {brandFeedback && (
              <div
                className={`mb-5 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${
                  brandFeedback.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {brandFeedback.type === "success" && (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>{brandFeedback.text}</span>
              </div>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
              <div className="space-y-4 lg:col-span-2">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Store Name
                    </label>
                    <input
                      type="text"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Your Store Name"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Brand Primary Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={primaryColor}
                        onChange={(e) => setPrimaryColor(e.target.value)}
                        className="h-9 w-11 cursor-pointer rounded border border-slate-300 bg-white p-0.5"
                      />
                      <div className="relative flex-1">
                        <Palette className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                        <input
                          type="text"
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 font-mono text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Logo URL
                    </label>
                    <input
                      type="url"
                      value={logoUrl}
                      onChange={(e) => setLogoUrl(e.target.value)}
                      placeholder="https://cdn.yourstore.com/logo.png"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Banner Image URL
                    </label>
                    <input
                      type="url"
                      value={bannerUrl}
                      onChange={(e) => setBannerUrl(e.target.value)}
                      placeholder="https://cdn.yourstore.com/banner.jpg"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Store Address (shown on QR Standees)
                  </label>
                  <input
                    type="text"
                    maxLength={240}
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    placeholder="e.g. 42 MG Road, Indiranagar, Bengaluru"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <Star className="h-3.5 w-3.5 text-amber-500" />
                    Google Review URL
                  </label>
                  <input
                    type="url"
                    value={googleReviewUrl}
                    onChange={(e) => setGoogleReviewUrl(e.target.value)}
                    placeholder="https://g.page/r/your-store/review"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    Customers giving 4 or 5 stars in feedback are redirected here.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                      <Globe className="h-3.5 w-3.5 text-slate-400" />
                      Timezone
                    </label>
                    <select
                      value={timezone}
                      onChange={(e) => setTimezone(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    >
                      {TIMEZONE_OPTIONS.map((tz) => (
                        <option key={tz} value={tz}>
                          {tz}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Currency
                    </label>
                    <select
                      value={currency}
                      onChange={(e) => setCurrency(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                    >
                      {CURRENCY_OPTIONS.map((cur) => (
                        <option key={cur} value={cur}>
                          {cur}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Live Microsite Card Preview */}
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Customer Card Preview
                </p>
                <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
                  <div
                    className="h-20 w-full bg-cover bg-center"
                    style={{
                      backgroundColor: primaryColor,
                      backgroundImage: bannerUrl ? `url(${bannerUrl})` : undefined,
                    }}
                  />
                  <div className="-mt-7 px-4 pb-4">
                    <div className="flex items-end gap-3">
                      <div
                        className="flex h-12 w-12 items-center justify-center overflow-hidden rounded-xl border-2 border-white text-sm font-bold text-white shadow-xs"
                        style={{ backgroundColor: primaryColor }}
                      >
                        {logoUrl ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={logoUrl}
                            alt={name || "Logo"}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          (name || "S").slice(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="pb-0.5">
                        <p className="text-sm font-semibold text-slate-900">
                          {name || "Your Store Name"}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          /{merchant?.slug ?? "your-store"}
                        </p>
                      </div>
                    </div>
                    <div className="mt-4 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-600">
                      Currency: <span className="font-semibold">{currency}</span>{" "}
                      · {timezone}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </form>

          {/* 7-Day Business Hours */}
          <form
            onSubmit={handleSaveHours}
            className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs"
          >
            <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                  <Clock className="h-5 w-5" />
                </div>
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Business Hours (7-Day Schedule)
                  </h2>
                  <p className="text-xs text-slate-500">
                    Supports late-night closing (e.g. 02:00) so post-midnight
                    bills count toward the current business day.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={copyMondayToAll}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Copy Monday to all
                </button>
                <button
                  type="submit"
                  disabled={savingHours}
                  className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  <Save className="h-4 w-4" />
                  {savingHours ? "Saving..." : "Save hours"}
                </button>
              </div>
            </div>

            {hoursFeedback && (
              <div
                className={`mb-5 flex items-center gap-2 rounded-lg border px-3.5 py-2.5 text-sm ${
                  hoursFeedback.type === "success"
                    ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border-rose-200 bg-rose-50 text-rose-700"
                }`}
              >
                {hoursFeedback.type === "success" && (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                )}
                <span>{hoursFeedback.text}</span>
              </div>
            )}

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {hours.map((row) => (
                <div
                  key={row.dayOfWeek}
                  className="flex flex-wrap items-center justify-between gap-4 px-4 py-3"
                >
                  <div className="flex w-36 items-center gap-3">
                    <span className="text-sm font-medium text-slate-800">
                      {DAY_LABELS[row.dayOfWeek]}
                    </span>
                  </div>

                  <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600">
                    <input
                      type="checkbox"
                      checked={!row.isClosed}
                      onChange={(e) =>
                        updateDayRow(row.dayOfWeek, {
                          isClosed: !e.target.checked,
                        })
                      }
                      className="h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                    />
                    <span>{row.isClosed ? "Closed" : "Open"}</span>
                  </label>

                  <div className="flex items-center gap-2">
                    <input
                      type="time"
                      disabled={row.isClosed}
                      value={row.openTime}
                      onChange={(e) =>
                        updateDayRow(row.dayOfWeek, {
                          openTime: e.target.value,
                        })
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
                    />
                    <span className="text-xs text-slate-400">to</span>
                    <input
                      type="time"
                      disabled={row.isClosed}
                      value={row.closeTime}
                      onChange={(e) =>
                        updateDayRow(row.dayOfWeek, {
                          closeTime: e.target.value,
                        })
                      }
                      className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm text-slate-800 disabled:bg-slate-100 disabled:text-slate-400"
                    />
                  </div>
                </div>
              ))}
            </div>
          </form>
        </div>
      )}

      {/* Tab: My Plans */}
      {activeTab === "plans" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                My Plans
              </h2>
              <p className="text-xs text-slate-500">
                Active Expand Business subscription and included trial message
                credits.
              </p>
            </div>
            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
              Trial Plan Active
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Current Tier
              </p>
              <p className="mt-1 text-lg font-bold text-slate-900">
                Expand Business Starter
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Includes Loyalty, QR Check-in, POS Webhook Integration, and 100
                credits per messaging channel.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Credit Wallets
              </p>
              <p className="mt-1 text-sm text-slate-700">
                SMS: <strong>100</strong> · Email: <strong>100</strong> ·
                WhatsApp Utility: <strong>100</strong> · WhatsApp Marketing:{" "}
                <strong>100</strong>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Invite Team */}
      {activeTab === "team" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Invite Team
            </h2>
            <p className="text-xs text-slate-500">
              Add store managers or cashiers to record bills and redeem rewards.
            </p>
          </div>

          <form onSubmit={handleAddInvite} className="flex flex-wrap gap-3">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="teammate@yourstore.com"
              className="min-w-[220px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800"
            >
              <option value="Store Manager">Store Manager</option>
              <option value="Cashier">Cashier</option>
              <option value="Marketing Lead">Marketing Lead</option>
            </select>
            <button
              type="submit"
              className="rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
            >
              Send Invite
            </button>
          </form>

          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between px-4 py-3 text-sm">
              <div>
                <p className="font-semibold text-slate-900">
                  {user?.name || "Store Owner"}
                </p>
                <p className="text-xs text-slate-500">{user?.email}</p>
              </div>
              <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
                {user?.roleTitle || "Store Owner"}
              </span>
            </div>
            {teamMembers.map((m, idx) => (
              <div
                key={`${m.email}-${idx}`}
                className="flex items-center justify-between px-4 py-3 text-sm"
              >
                <div>
                  <p className="font-medium text-slate-800">{m.email}</p>
                  <p className="text-xs text-slate-500">{m.role}</p>
                </div>
                <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-800">
                  {m.status}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Tab: Channels */}
      {activeTab === "channels" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Channels</h2>
            <p className="text-xs text-slate-500">
              Messaging channel integrations used by Campaigns, Auto Campaigns,
              and WhatsApp Chat.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 p-4">
              <MessageSquare className="h-5 w-5 text-emerald-600" />
              <p className="mt-2 text-sm font-semibold text-slate-900">
                WhatsApp Cloud API
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Sandbox ready · Meta Business credentials configured in Sprint 4.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <Smartphone className="h-5 w-5 text-sky-600" />
              <p className="mt-2 text-sm font-semibold text-slate-900">SMS</p>
              <p className="mt-1 text-xs text-slate-500">
                100 trial credits available for transactional and promo alerts.
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 p-4">
              <Mail className="h-5 w-5 text-violet-600" />
              <p className="mt-2 text-sm font-semibold text-slate-900">Email</p>
              <p className="mt-1 text-xs text-slate-500">
                100 trial credits available for receipts and weekly digests.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Tab: Video Academy */}
      {activeTab === "academy" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Video Academy
            </h2>
            <p className="text-xs text-slate-500">
              Quick walkthroughs for launching Expand Business in your store.
            </p>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                title: "1. Connect Your POS & Capture Customers",
                duration: "3 min",
                desc: "Use your POS API key or CSV upload to build your customer directory.",
              },
              {
                title: "2. Launch Loyalty & QR Check-in",
                duration: "4 min",
                desc: "Choose Cashback, Amount Spent, or Visit Made rewards for walk-in guests.",
              },
              {
                title: "3. Automate Win-Back & Birthday Campaigns",
                duration: "5 min",
                desc: "Turn on lifecycle triggers to bring lapsed guests back automatically.",
              },
              {
                title: "4. Route 4-5★ Feedback to Google Reviews",
                duration: "2 min",
                desc: "Set your Google Review URL in Store Details to boost local ratings.",
              },
            ].map((guide) => (
              <div
                key={guide.title}
                className="flex items-start gap-3 rounded-xl border border-slate-200 p-4"
              >
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                  <PlayCircle className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-900">
                    {guide.title}
                  </p>
                  <p className="mt-1 text-xs text-slate-600">{guide.desc}</p>
                  <span className="mt-2 inline-block text-[11px] font-medium text-teal-700">
                    {guide.duration} guide
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-5xl h-64 animate-pulse rounded-xl bg-slate-200" />}>
      <SettingsContent />
    </Suspense>
  );
}
