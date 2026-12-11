"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Coins,
  Image as ImageIcon,
  Mail,
  Megaphone,
  MessageCircle,
  MousePointerClick,
  Plus,
  Search,
  Send,
  Smartphone,
  Sparkles,
  Users,
} from "lucide-react";
import {
  CreateCampaignSchema,
  renderCampaignTemplate,
  type AudiencePreviewDto,
  type CampaignButtonInput,
  type CampaignDto,
  type CampaignStatusDto,
  type CreditChannelDto,
  type CreditWalletDto,
  type LifecycleStageDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  TemplateMediaButtonsEditor,
  TemplateVariablesPicker,
  WhatsappPreviewCard,
} from "@/components/campaigns/TemplateMediaButtonsEditor";
import { apiClient } from "@/lib/api-client";

const CHANNELS: Array<{
  key: CreditChannelDto;
  label: string;
  desc: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    key: "WHATSAPP_MARKETING",
    label: "WhatsApp Marketing",
    desc: "Promos, offers & win-back broadcasts",
    icon: MessageCircle,
  },
  {
    key: "WHATSAPP_UTILITY",
    label: "WhatsApp Utility",
    desc: "Order & loyalty balance updates",
    icon: MessageCircle,
  },
  {
    key: "SMS",
    label: "SMS",
    desc: "High-reach instant text alerts",
    icon: Smartphone,
  },
  {
    key: "EMAIL",
    label: "Email",
    desc: "Rich newsletters & seasonal promos",
    icon: Mail,
  },
];

const STAGES: Array<{ key: LifecycleStageDto; label: string }> = [
  { key: "NEW", label: "New" },
  { key: "ACTIVE", label: "Active" },
  { key: "AT_RISK", label: "At Risk" },
  { key: "LAPSED", label: "Lapsed" },
];

const STARTER_TEMPLATES = [
  {
    label: "Win-Back 20% Off",
    body: "We miss you at {{store}}, {{name}}! Visit us this week and enjoy 20% off your next order.",
  },
  {
    label: "Double Points Weekend",
    body: "Hey {{name}}, earn 2X loyalty points all weekend at {{store}}! You currently have {{points}} pts.",
  },
  {
    label: "VIP Appreciation",
    body: "Thank you for being a valued regular at {{store}}, {{name}}! Show this message for a complimentary treat.",
  },
];

function formatMoney(amount: number, currency: string): string {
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

const CAMPAIGNS_PER_PAGE = 6;

export default function CampaignsPage() {
  const { merchant } = useAuth();
  const currency = merchant?.currency ?? "INR";
  const storeName = merchant?.name ?? "Your Store";

  const [campaigns, setCampaigns] = useState<CampaignDto[]>([]);
  const [wallets, setWallets] = useState<CreditWalletDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [creatingMode, setCreatingMode] = useState(false);

  // Campaign history search, filter & pagination
  const [historySearch, setHistorySearch] = useState("");
  const [historyStatus, setHistoryStatus] = useState<CampaignStatusDto | "ALL">(
    "ALL"
  );
  const [historyPage, setHistoryPage] = useState(1);

  // Multi-step creator state
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [name, setName] = useState("");
  const [channel, setChannel] =
    useState<CreditChannelDto>("WHATSAPP_MARKETING");
  const [selectedStages, setSelectedStages] = useState<LifecycleStageDto[]>([]);
  const [minVisits, setMinVisits] = useState("");
  const [minSpent, setMinSpent] = useState("");
  const [tagsInput, setTagsInput] = useState("");
  const [headerText, setHeaderText] = useState("");
  const [templateBody, setTemplateBody] = useState(
    STARTER_TEMPLATES[0].body
  );
  const [footerText, setFooterText] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [buttons, setButtons] = useState<CampaignButtonInput[]>([]);
  const [sendNow, setSendNow] = useState(true);
  const [scheduledLocal, setScheduledLocal] = useState("");

  const [preview, setPreview] = useState<AudiencePreviewDto | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [campRes, credRes] = await Promise.all([
        apiClient.listCampaigns(),
        apiClient.getCredits(),
      ]);
      setCampaigns(campRes.data);
      setWallets(credRes.data.wallets);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const segmentFilter = {
    ...(selectedStages.length ? { lifecycleStages: selectedStages } : {}),
    ...(minVisits ? { minVisits: Number(minVisits) } : {}),
    ...(minSpent ? { minTotalSpent: Number(minSpent) } : {}),
    ...(tagsInput.trim()
      ? {
          tags: tagsInput
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean),
        }
      : {}),
  };

  useEffect(() => {
    if (!creatingMode) return;
    let active = true;
    const timer = setTimeout(async () => {
      setPreviewLoading(true);
      try {
        const res = await apiClient.previewCampaignAudience(
          channel,
          segmentFilter
        );
        if (active) setPreview(res.data);
      } finally {
        if (active) setPreviewLoading(false);
      }
    }, 180);
    return () => {
      active = false;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [creatingMode, channel, selectedStages, minVisits, minSpent, tagsInput]);

  function getChannelBalance(ch: CreditChannelDto): number {
    return wallets.find((w) => w.channel === ch)?.balance ?? 0;
  }

  function toggleStage(stage: LifecycleStageDto) {
    setSelectedStages((prev) =>
      prev.includes(stage) ? prev.filter((s) => s !== stage) : [...prev, stage]
    );
  }

  function resetCreator() {
    setStep(1);
    setName("");
    setChannel("WHATSAPP_MARKETING");
    setSelectedStages([]);
    setMinVisits("");
    setMinSpent("");
    setTagsInput("");
    setHeaderText("");
    setTemplateBody(STARTER_TEMPLATES[0].body);
    setFooterText("");
    setMediaUrl("");
    setButtons([]);
    setSendNow(true);
    setScheduledLocal("");
    setError(null);
  }

  function goToStep(target: 1 | 2 | 3 | 4) {
    setError(null);
    if (target > 1 && name.trim().length < 2) {
      setError("Enter a campaign name (at least 2 characters) first.");
      setStep(1);
      return;
    }
    if (target > 3 && templateBody.trim().length < 3) {
      setError("Enter a message body before continuing.");
      setStep(3);
      return;
    }
    setStep(target);
  }

  async function handleLaunchCampaign() {
    setError(null);
    if (name.trim().length < 2) {
      setError("Campaign name is required.");
      setStep(1);
      return;
    }
    const scheduledAt =
      !sendNow && scheduledLocal
        ? new Date(scheduledLocal).toISOString()
        : null;

    const cleanedButtons = buttons
      .map((b) => ({
        ...b,
        text: b.text.trim(),
        url: b.url?.trim() || undefined,
        phoneNumber: b.phoneNumber?.trim() || undefined,
      }))
      .filter((b) => b.text.length > 0);

    const parsed = CreateCampaignSchema.safeParse({
      name,
      channel,
      segmentFilter,
      templateBody,
      headerText: headerText.trim() || null,
      footerText: footerText.trim() || null,
      mediaUrl: mediaUrl.trim() || null,
      buttons: cleanedButtons,
      scheduledAt,
      sendNow,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Review campaign details.");
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiClient.createCampaign(parsed.data);
      setSuccessMsg(
        `Campaign "${res.data.campaign.name}" queued for ${res.data.queuedCount} customers!`
      );
      setCreatingMode(false);
      setHistoryPage(1);
      resetCreator();
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not launch campaign."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const previewVars = {
    customerName: preview?.sampleRecipients[0]?.name || "Priya",
    storeName,
    pointsBalance: 420,
    cashbackBalance: 150,
    visitCount: 6,
    totalSpent: 4850,
    lifecycleStage: preview?.sampleRecipients[0]?.lifecycleStage || "ACTIVE",
    lastVisitAt: new Date(Date.now() - 12 * 24 * 3600 * 1000),
    referralCode: "PRIYA10",
    rewardLink: `rewards.store/${merchant?.slug ?? "demo"}`,
    currency,
  };
  const renderedHeaderPreview = headerText.trim()
    ? renderCampaignTemplate(headerText, previewVars)
    : "";
  const renderedPreview = renderCampaignTemplate(templateBody, previewVars);
  const renderedFooterPreview = footerText.trim()
    ? renderCampaignTemplate(footerText, previewVars)
    : "";

  const totalSent = campaigns.reduce((s, c) => s + c.sentCount, 0);
  const totalVisited = campaigns.reduce((s, c) => s + c.visitedCount, 0);
  const totalRevenue = campaigns.reduce((s, c) => s + c.approxRevenueGain, 0);

  const filteredCampaigns = campaigns.filter((c) => {
    if (historyStatus !== "ALL" && c.status !== historyStatus) return false;
    const q = historySearch.trim().toLowerCase();
    if (q) {
      return (
        c.name.toLowerCase().includes(q) ||
        c.templateBody.toLowerCase().includes(q)
      );
    }
    return true;
  });
  const totalPages = Math.max(
    1,
    Math.ceil(filteredCampaigns.length / CAMPAIGNS_PER_PAGE)
  );
  const safePage = Math.min(historyPage, totalPages);
  const paginatedCampaigns = filteredCampaigns.slice(
    (safePage - 1) * CAMPAIGNS_PER_PAGE,
    safePage * CAMPAIGNS_PER_PAGE
  );
  const eligibleReach = preview?.eligibleForChannel ?? 0;
  const channelBalance = getChannelBalance(channel);
  const hasInsufficientCredits = eligibleReach > channelBalance;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Campaigns</h1>
          <p className="mt-1 text-sm text-slate-600">
            Launch targeted WhatsApp, SMS, and Email broadcasts and track
            7-day store visits &amp; revenue attribution.
          </p>
        </div>

        {creatingMode ? (
          <button
            type="button"
            onClick={() => {
              setCreatingMode(false);
              resetCreator();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Campaigns
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setSuccessMsg(null);
              resetCreator();
              setCreatingMode(true);
            }}
            className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Create Campaign
          </button>
        )}
      </div>

      {successMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{successMsg}</span>
        </div>
      )}

      {!creatingMode ? (
        <>
          {/* Summary KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">
                Total Campaigns
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {campaigns.length}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">
                Messages Sent
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {totalSent}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">
                Customers Visited (7d)
              </p>
              <p className="mt-1 text-2xl font-bold text-teal-700">
                {totalVisited}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-xs font-medium text-slate-500">
                Approx. Revenue Gain
              </p>
              <p className="mt-1 text-2xl font-bold text-slate-900">
                {formatMoney(totalRevenue, currency)}
              </p>
            </div>
          </div>

          {/* Campaign Performance Table with Search, Filter & Pagination */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <h2 className="text-sm font-semibold text-slate-900">
                  Campaign History
                </h2>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                  {filteredCampaigns.length}
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={historySearch}
                    onChange={(e) => {
                      setHistorySearch(e.target.value);
                      setHistoryPage(1);
                    }}
                    placeholder="Search campaigns..."
                    className="w-44 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-8 text-xs text-slate-800 outline-none focus:border-teal-600 focus:bg-white sm:w-56"
                  />
                </div>
                <select
                  value={historyStatus}
                  onChange={(e) => {
                    setHistoryStatus(
                      e.target.value as CampaignStatusDto | "ALL"
                    );
                    setHistoryPage(1);
                  }}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="COMPLETED">Completed</option>
                  <option value="SCHEDULED">Scheduled</option>
                  <option value="SENDING">Sending</option>
                  <option value="FAILED">Failed</option>
                </select>
              </div>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Loading campaigns...
              </div>
            ) : campaigns.length === 0 ? (
              <div className="p-12 text-center">
                <Megaphone className="mx-auto h-8 w-8 text-teal-600" />
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  No campaigns launched yet
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  Create your first targeted broadcast to bring At-Risk and
                  Lapsed customers back.
                </p>
                <button
                  type="button"
                  onClick={() => setCreatingMode(true)}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Launch First Campaign
                </button>
              </div>
            ) : filteredCampaigns.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No campaigns match your current search or filter.
              </div>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      <tr>
                        <th className="px-4 py-3">Campaign</th>
                        <th className="px-4 py-3">Channel</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Sent</th>
                        <th className="px-4 py-3 text-right">Visited (7d)</th>
                        <th className="px-4 py-3 text-right">Revenue Gain</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {paginatedCampaigns.map((camp) => {
                        const btnCount = Array.isArray(camp.buttons)
                          ? camp.buttons.length
                          : 0;
                        return (
                          <tr key={camp.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3.5">
                              <div className="flex items-center gap-2">
                                <p className="font-semibold text-slate-900">
                                  {camp.name}
                                </p>
                                {camp.mediaUrl && (
                                  <span
                                    title="Includes Header Photo"
                                    className="inline-flex items-center gap-1 rounded bg-sky-50 px-1.5 py-0.5 text-[10px] font-semibold text-sky-700"
                                  >
                                    <ImageIcon className="h-2.5 w-2.5" />
                                    Photo
                                  </span>
                                )}
                                {btnCount > 0 && (
                                  <span
                                    title={`${btnCount} button(s)`}
                                    className="inline-flex items-center gap-1 rounded bg-violet-50 px-1.5 py-0.5 text-[10px] font-semibold text-violet-700"
                                  >
                                    <MousePointerClick className="h-2.5 w-2.5" />
                                    {btnCount}
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500">
                                {camp.templateBody}
                              </p>
                            </td>
                            <td className="px-4 py-3.5 text-xs font-medium text-slate-700">
                              {camp.channel.replace("_", " ")}
                            </td>
                            <td className="px-4 py-3.5">
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                                  camp.status === "FAILED"
                                    ? "bg-rose-50 text-rose-700"
                                    : camp.status === "SCHEDULED"
                                      ? "bg-amber-50 text-amber-700"
                                      : "bg-teal-50 text-teal-700"
                                }`}
                              >
                                {camp.status}
                              </span>
                            </td>
                            <td className="px-4 py-3.5 text-right font-medium text-slate-700">
                              {camp.sentCount}
                            </td>
                            <td className="px-4 py-3.5 text-right font-semibold text-teal-700">
                              {camp.visitedCount}
                            </td>
                            <td className="px-4 py-3.5 text-right font-semibold text-slate-900">
                              {formatMoney(camp.approxRevenueGain, currency)}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Pagination Bar */}
                {totalPages > 1 && (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-5 py-3 text-xs text-slate-600">
                    <span>
                      Showing{" "}
                      <strong>
                        {(safePage - 1) * CAMPAIGNS_PER_PAGE + 1}–
                        {Math.min(
                          safePage * CAMPAIGNS_PER_PAGE,
                          filteredCampaigns.length
                        )}
                      </strong>{" "}
                      of <strong>{filteredCampaigns.length}</strong> campaigns
                    </span>

                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={safePage <= 1}
                        onClick={() =>
                          setHistoryPage((p) => Math.max(1, p - 1))
                        }
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        Prev
                      </button>
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                        (pageNum) => (
                          <button
                            key={pageNum}
                            type="button"
                            onClick={() => setHistoryPage(pageNum)}
                            className={`h-7 min-w-[28px] rounded-md px-2 font-semibold ${
                              pageNum === safePage
                                ? "bg-teal-600 text-white"
                                : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            {pageNum}
                          </button>
                        )
                      )}
                      <button
                        type="button"
                        disabled={safePage >= totalPages}
                        onClick={() =>
                          setHistoryPage((p) => Math.min(totalPages, p + 1))
                        }
                        className="rounded-md border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </>
      ) : (
        /* Multi-Step Campaign Creator */
        <div className="space-y-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
          {/* Optimized Stepper + Live Cost/Reach Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <div className="flex flex-wrap items-center gap-2">
              {[
                { id: 1, label: "Channel & Name" },
                { id: 2, label: "Audience Segment" },
                { id: 3, label: "Message & Design" },
                { id: 4, label: "Review & Launch" },
              ].map((s) => {
                const completed = step > s.id;
                const active = step === s.id;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => goToStep(s.id as 1 | 2 | 3 | 4)}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                      active
                        ? "bg-teal-600 text-white shadow-xs"
                        : completed
                          ? "bg-teal-50 text-teal-800 hover:bg-teal-100"
                          : "bg-slate-100 text-slate-500 hover:bg-slate-200/70"
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 items-center justify-center rounded-full text-[10px] font-bold ${
                        active
                          ? "bg-white text-teal-700"
                          : completed
                            ? "bg-teal-600 text-white"
                            : "bg-slate-300 text-slate-700"
                      }`}
                    >
                      {completed ? <Check className="h-2.5 w-2.5" /> : s.id}
                    </span>
                    {s.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="rounded-full bg-slate-100 px-2.5 py-1 font-medium text-slate-700">
                Reach: <strong>{eligibleReach}</strong>
              </span>
              <span
                className={`rounded-full px-2.5 py-1 font-medium ${
                  hasInsufficientCredits
                    ? "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                    : "bg-teal-50 text-teal-800"
                }`}
              >
                Wallet: <strong>{channelBalance}</strong> credits
              </span>
            </div>
          </div>

          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          {/* Step 1: Channel & Name */}
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Campaign Name *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Weekend Win-Back Offer"
                  className="w-full max-w-lg rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Select Channel
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  {CHANNELS.map((ch) => {
                    const Icon = ch.icon;
                    const selected = channel === ch.key;
                    const bal = getChannelBalance(ch.key);
                    return (
                      <button
                        key={ch.key}
                        type="button"
                        onClick={() => setChannel(ch.key)}
                        className={`flex items-start justify-between rounded-xl border p-4 text-left transition-all ${
                          selected
                            ? "border-teal-600 bg-teal-50/50 ring-2 ring-teal-100"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-start gap-3">
                          <div
                            className={`flex h-9 w-9 items-center justify-center rounded-lg ${
                              selected
                                ? "bg-teal-600 text-white"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            <Icon className="h-4 w-4" />
                          </div>
                          <div>
                            <p className="text-sm font-semibold text-slate-900">
                              {ch.label}
                            </p>
                            <p className="text-xs text-slate-500">{ch.desc}</p>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 ring-1 ring-slate-200">
                          <Coins className="h-3 w-3 text-teal-600" />
                          {bal}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Audience Segment */}
          {step === 2 && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-4 lg:col-span-7">
                <div>
                  <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Lifecycle Stages (leave empty for all)
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {STAGES.map((st) => {
                      const active = selectedStages.includes(st.key);
                      return (
                        <button
                          key={st.key}
                          type="button"
                          onClick={() => toggleStage(st.key)}
                          className={`rounded-full border px-3.5 py-1.5 text-xs font-semibold ${
                            active
                              ? "border-teal-600 bg-teal-50 text-teal-700"
                              : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                          }`}
                        >
                          {st.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Minimum Visits
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={minVisits}
                      onChange={(e) => setMinVisits(e.target.value)}
                      placeholder="Any"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Minimum Spend ({currency})
                    </label>
                    <input
                      type="number"
                      min="0"
                      value={minSpent}
                      onChange={(e) => setMinSpent(e.target.value)}
                      placeholder="Any"
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Customer Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={tagsInput}
                    onChange={(e) => setTagsInput(e.target.value)}
                    placeholder="e.g. VIP, Latte Lover"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 lg:col-span-5 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-600">
                    <Users className="h-4 w-4 text-teal-600" />
                    Audience Reach
                  </span>
                  {previewLoading && (
                    <span className="text-[11px] text-slate-400">
                      Calculating...
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
                    <p className="text-xl font-bold text-slate-900">
                      {preview?.totalMatching ?? 0}
                    </p>
                    <p className="text-[11px] text-slate-500">Matching Segment</p>
                  </div>
                  <div className="rounded-lg bg-white p-3 ring-1 ring-slate-200">
                    <p className="text-xl font-bold text-teal-700">
                      {preview?.eligibleForChannel ?? 0}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      Reachable on Channel
                    </p>
                  </div>
                </div>
                {(preview?.sampleRecipients.length ?? 0) > 0 && (
                  <div className="space-y-1.5 pt-1">
                    <p className="text-[11px] font-semibold text-slate-500">
                      Sample Recipients
                    </p>
                    {preview?.sampleRecipients.map((r) => (
                      <div
                        key={r.id}
                        className="flex items-center justify-between rounded-lg bg-white px-3 py-1.5 text-xs ring-1 ring-slate-100"
                      >
                        <span className="font-medium text-slate-800">
                          {r.name || r.phone}
                        </span>
                        <span className="text-[10px] text-slate-500">
                          {r.lifecycleStage}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step 3: Left WhatsApp Snapshot + Right Message Builder */}
          {step === 3 && (
            <div className="grid gap-6 lg:grid-cols-12">
              {/* Left side: Live WhatsApp Snapshot */}
              <div className="lg:col-span-5">
                <div className="lg:sticky lg:top-4 space-y-2">
                  <p className="text-center text-xs font-semibold uppercase tracking-wide text-slate-500">
                    Live WhatsApp Preview
                  </p>
                  <WhatsappPreviewCard
                    storeName={storeName}
                    subtitle={`${channel.replace("_", " ")} · Business Account`}
                    headerText={renderedHeaderPreview}
                    body={renderedPreview}
                    footerText={renderedFooterPreview}
                    mediaUrl={mediaUrl || null}
                    buttons={buttons}
                  />
                </div>
              </div>

              {/* Right side: Header, Photo, Body, Variables, Footer, Buttons */}
              <div className="space-y-4 lg:col-span-7">
                <div className="flex flex-wrap gap-2">
                  {STARTER_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.label}
                      type="button"
                      onClick={() => setTemplateBody(tpl.body)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      {tpl.label}
                    </button>
                  ))}
                </div>

                <div>
                  <div className="mb-1.5 flex items-center justify-between">
                    <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Message Body *
                    </label>
                    <span className="text-[11px] text-slate-400">
                      {templateBody.length}/2000
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={templateBody}
                    onChange={(e) => setTemplateBody(e.target.value)}
                    placeholder="Write your main offer or update..."
                    className="w-full rounded-xl border border-slate-300 p-3 text-sm text-slate-900 outline-none focus:border-teal-600"
                  />
                </div>

                <TemplateVariablesPicker
                  onInsert={(token) =>
                    setTemplateBody((prev) => `${prev} ${token}`.trim())
                  }
                />

                <TemplateMediaButtonsEditor
                  headerText={headerText}
                  onHeaderTextChange={setHeaderText}
                  mediaUrl={mediaUrl}
                  onMediaUrlChange={setMediaUrl}
                  footerText={footerText}
                  onFooterTextChange={setFooterText}
                  buttons={buttons}
                  onButtonsChange={setButtons}
                />
              </div>
            </div>
          )}

          {/* Step 4: Review, Schedule & Launch */}
          {step === 4 && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="space-y-5 lg:col-span-7">
                <div className="grid gap-3 sm:grid-cols-3">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">Channel</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {channel.replace("_", " ")}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">
                      Recipients &amp; Cost
                    </p>
                    <p className="mt-1 text-sm font-bold text-teal-700">
                      {eligibleReach} credits
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                    <p className="text-xs text-slate-500">Available Wallet</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">
                      {channelBalance} credits
                    </p>
                  </div>
                </div>

                {hasInsufficientCredits && (
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
                      <span>
                        Need <strong>{eligibleReach}</strong> credits, but only{" "}
                        <strong>{channelBalance}</strong> available.
                      </span>
                    </div>
                    <Link
                      href="/dashboard"
                      className="font-semibold text-amber-900 underline underline-offset-2"
                    >
                      Refill Credits →
                    </Link>
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => setSendNow(true)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
                      sendNow
                        ? "border-teal-600 bg-teal-50 text-teal-800"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <Send className="h-4 w-4" />
                    Send Immediately
                  </button>
                  <button
                    type="button"
                    onClick={() => setSendNow(false)}
                    className={`inline-flex items-center gap-2 rounded-xl border px-4 py-3 text-xs font-semibold ${
                      !sendNow
                        ? "border-teal-600 bg-teal-50 text-teal-800"
                        : "border-slate-200 text-slate-600"
                    }`}
                  >
                    <Calendar className="h-4 w-4" />
                    Schedule for Later
                  </button>
                </div>

                {!sendNow && (
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Schedule Date &amp; Time
                    </label>
                    <input
                      type="datetime-local"
                      value={scheduledLocal}
                      onChange={(e) => setScheduledLocal(e.target.value)}
                      className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                )}
              </div>

              <div className="lg:col-span-5">
                <WhatsappPreviewCard
                  storeName={storeName}
                  subtitle={`${channel.replace("_", " ")} · Final Check`}
                  headerText={renderedHeaderPreview}
                  body={renderedPreview}
                  footerText={renderedFooterPreview}
                  mediaUrl={mediaUrl || null}
                  buttons={buttons}
                />
              </div>
            </div>
          )}

          {/* Footer Nav */}
          <div className="flex items-center justify-between border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={step === 1}
              onClick={() =>
                setStep((s) => Math.max(1, s - 1) as 1 | 2 | 3 | 4)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Previous
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={() => goToStep((step + 1) as 1 | 2 | 3 | 4)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700"
              >
                Next Step
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting || hasInsufficientCredits}
                onClick={() => void handleLaunchCampaign()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-5 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {submitting
                  ? "Launching..."
                  : sendNow
                    ? "Launch Campaign Now"
                    : "Schedule Campaign"}
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
