"use client";

import { Suspense, use, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  Copy,
  Gift,
  MessageCircle,
  Phone,
  Share2,
  User,
} from "lucide-react";
import {
  ClaimReferralSchema,
  type ClaimReferralResponseDto,
  type PublicReferralInfoDto,
} from "@business-expand/shared";
import { publicApi } from "@/lib/public-api";

function ReferContent({ storeSlug }: { storeSlug: string }) {
  const searchParams = useSearchParams();
  const codeFromUrl = searchParams.get("code") || "";
  const phoneFromUrl = searchParams.get("phone") || "";

  const [tab, setTab] = useState<"share" | "claim">(
    codeFromUrl ? "claim" : "share"
  );
  const [info, setInfo] = useState<PublicReferralInfoDto | null>(null);
  const [lookupPhone, setLookupPhone] = useState(phoneFromUrl);
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<"code" | "link" | null>(null);

  // Claim state
  const [referralCode, setReferralCode] = useState(codeFromUrl);
  const [refereePhone, setRefereePhone] = useState("");
  const [refereeName, setRefereeName] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [claimResult, setClaimResult] =
    useState<ClaimReferralResponseDto | null>(null);

  useEffect(() => {
    void publicApi
      .getReferralInfo(storeSlug, phoneFromUrl || undefined)
      .then((res) => setInfo(res.data))
      .catch(() => {
        // Fallback when offline
      });
  }, [storeSlug, phoneFromUrl]);

  const primaryColor = info?.store.primaryColor || "#0D9488";
  const storeName = info?.store.name || storeSlug.replace(/-/g, " ");
  const rules = info?.rules;

  async function handleLookupCode(e: React.FormEvent) {
    e.preventDefault();
    if (!lookupPhone.trim()) return;
    setLoadingInfo(true);
    try {
      const res = await publicApi.getReferralInfo(storeSlug, lookupPhone.trim());
      setInfo(res.data);
    } finally {
      setLoadingInfo(false);
    }
  }

  const customerCode = info?.customer?.referralCode;
  const inviteLink =
    typeof window !== "undefined" && customerCode
      ? `${window.location.origin}/${encodeURIComponent(
          storeSlug
        )}/refer?code=${encodeURIComponent(customerCode)}`
      : "";

  const whatsappShareUrl = customerCode
    ? `https://wa.me/?text=${encodeURIComponent(
        `Hey! Join me at ${storeName} and get ${
          rules?.refereePoints ?? 100
        } bonus loyalty points using my referral code ${customerCode}: ${inviteLink}`
      )}`
    : "#";

  async function copyToClipboard(target: "code" | "link", value: string) {
    if (!value) return;
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(value);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok && typeof document !== "undefined") {
      try {
        const el = document.createElement("textarea");
        el.value = value;
        el.setAttribute("readonly", "");
        el.style.position = "fixed";
        el.style.left = "-9999px";
        document.body.appendChild(el);
        el.select();
        ok = document.execCommand("copy");
        document.body.removeChild(el);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopiedTarget(target);
      setTimeout(() => setCopiedTarget(null), 1800);
    }
  }

  async function handleClaim(e: React.FormEvent) {
    e.preventDefault();
    setClaimError(null);

    const parsed = ClaimReferralSchema.safeParse({
      referralCode: referralCode.trim().toUpperCase(),
      refereePhone,
      refereeName: refereeName.trim() || undefined,
    });
    if (!parsed.success) {
      setClaimError(
        parsed.error.issues[0]?.message ?? "Check referral code and phone."
      );
      return;
    }

    setClaiming(true);
    try {
      const res = await publicApi.claimReferral(storeSlug, parsed.data);
      setClaimResult(res.data);
    } catch (err) {
      setClaimError(
        err instanceof Error ? err.message : "Could not claim referral."
      );
    } finally {
      setClaiming(false);
    }
  }

  return (
    <main className="flex min-h-screen flex-col justify-between px-4 py-6">
      <div className="space-y-4">
        <Link
          href={`/${encodeURIComponent(storeSlug)}`}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-slate-900"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Check-in
        </Link>

        <div className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-slate-200">
          <div
            className="px-6 py-7 text-white"
            style={{ backgroundColor: primaryColor }}
          >
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/80">
              Refer &amp; Earn
            </p>
            <h1 className="mt-1 text-xl font-bold">{storeName}</h1>
            <p className="mt-1.5 text-xs text-white/90">
              Give{" "}
              <strong>{rules?.refereePoints ?? 100} points</strong> to a friend
              and get <strong>{rules?.referrerPoints ?? 150} points</strong>{" "}
              when they join!
            </p>
          </div>

          <div className="p-6 space-y-5">
            <div className="grid grid-cols-2 rounded-xl bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setTab("share")}
                className={`rounded-lg py-2 text-xs font-semibold ${
                  tab === "share"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                Share My Code
              </button>
              <button
                type="button"
                onClick={() => setTab("claim")}
                className={`rounded-lg py-2 text-xs font-semibold ${
                  tab === "claim"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600"
                }`}
              >
                Claim Friend&apos;s Code
              </button>
            </div>

            {tab === "share" ? (
              <div className="space-y-4">
                <form onSubmit={handleLookupCode} className="space-y-3">
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Your Mobile Number
                  </label>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <Phone className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="tel"
                        value={lookupPhone}
                        onChange={(e) => setLookupPhone(e.target.value)}
                        placeholder="+91 98765 43210"
                        className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={loadingInfo}
                      className="rounded-xl px-4 py-2 text-xs font-semibold text-white"
                      style={{ backgroundColor: primaryColor }}
                    >
                      {loadingInfo ? "..." : "Get Code"}
                    </button>
                  </div>
                </form>

                {customerCode ? (
                  <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-center">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Your Referral Code
                    </p>
                    <p className="font-mono text-2xl font-bold tracking-widest text-slate-900">
                      {customerCode}
                    </p>

                    <div className="grid grid-cols-3 gap-2 pt-2">
                      <button
                        type="button"
                        onClick={() =>
                          void copyToClipboard("code", customerCode)
                        }
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-xs font-semibold text-slate-700"
                      >
                        {copiedTarget === "code" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedTarget === "code" ? "Copied!" : "Copy Code"}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void copyToClipboard(
                            "link",
                            inviteLink || customerCode
                          )
                        }
                        className="inline-flex items-center justify-center gap-1 rounded-xl border border-slate-300 bg-white px-2.5 py-2.5 text-xs font-semibold text-slate-700"
                      >
                        {copiedTarget === "link" ? (
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        {copiedTarget === "link" ? "Copied!" : "Copy Link"}
                      </button>

                      <a
                        href={whatsappShareUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#25D366] px-2.5 py-2.5 text-xs font-semibold text-white"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-200 p-5 text-center text-xs text-slate-500">
                    <Share2 className="mx-auto mb-2 h-6 w-6 text-slate-400" />
                    Enter your registered mobile number above to generate your
                    personal WhatsApp invite link.
                  </div>
                )}
              </div>
            ) : claimResult ? (
              <div className="space-y-3 py-4 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h2 className="text-lg font-bold text-slate-900">
                  Referral Bonus Unlocked!
                </h2>
                <p className="text-xs text-slate-600">{claimResult.message}</p>
                <Link
                  href={`/${encodeURIComponent(
                    storeSlug
                  )}/wallet?phone=${encodeURIComponent(refereePhone)}`}
                  className="inline-flex w-full items-center justify-center rounded-xl px-4 py-3 text-xs font-semibold text-white"
                  style={{ backgroundColor: primaryColor }}
                >
                  Open My Loyalty Wallet
                </Link>
              </div>
            ) : (
              <form onSubmit={handleClaim} className="space-y-3.5">
                {claimError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
                    {claimError}
                  </div>
                )}

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Friend&apos;s Referral Code *
                  </label>
                  <input
                    type="text"
                    value={referralCode}
                    onChange={(e) =>
                      setReferralCode(e.target.value.toUpperCase())
                    }
                    placeholder="e.g. PRIY8841"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 font-mono text-sm uppercase text-slate-900"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Your Mobile Number *
                  </label>
                  <div className="relative">
                    <Phone className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="tel"
                      value={refereePhone}
                      onChange={(e) => setRefereePhone(e.target.value)}
                      placeholder="+91 98765 43210"
                      className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Your Name (Optional)
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                    <input
                      type="text"
                      value={refereeName}
                      onChange={(e) => setRefereeName(e.target.value)}
                      placeholder="Your name"
                      className="w-full rounded-xl border border-slate-300 py-2.5 pl-9 pr-3 text-sm text-slate-900"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={claiming}
                  className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
                  style={{ backgroundColor: primaryColor }}
                >
                  <Gift className="h-4 w-4" />
                  {claiming ? "Claiming..." : "Claim Referral Bonus"}
                </button>
              </form>
            )}
          </div>
        </div>
      </div>

      <p className="pt-8 text-center text-[11px] text-slate-400">
        Powered by{" "}
        <span className="font-semibold text-slate-500">Expand Business</span>
      </p>
    </main>
  );
}

export default function CustomerReferPage({
  params,
}: {
  params: Promise<{ storeSlug: string }>;
}) {
  const { storeSlug } = use(params);
  return (
    <Suspense
      fallback={
        <div className="p-6 text-xs text-slate-500">
          Loading referral page...
        </div>
      }
    >
      <ReferContent storeSlug={storeSlug} />
    </Suspense>
  );
}
