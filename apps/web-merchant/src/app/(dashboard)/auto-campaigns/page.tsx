"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Cake,
  CheckCircle2,
  Clock,
  Heart,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  Trash2,
  UserPlus,
  X,
  Zap,
} from "lucide-react";
import {
  CreateAutoCampaignSchema,
  renderCampaignTemplate,
  UpdateAutoCampaignSchema,
  type AutoCampaignDto,
  type AutoCampaignTriggerDto,
  type CampaignButtonInput,
  type CreditChannelDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import {
  TemplateMediaButtonsEditor,
  TemplateVariablesPicker,
  WhatsappPreviewCard,
} from "@/components/campaigns/TemplateMediaButtonsEditor";
import { apiClient } from "@/lib/api-client";

const TRIGGER_META: Record<
  AutoCampaignTriggerDto,
  {
    title: string;
    description: string;
    badge: string;
    iconBg: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  WELCOME: {
    title: "Welcome New Customer",
    description:
      "Greets first-time visitors right after their initial bill or QR check-in.",
    badge: "On 1st Visit",
    iconBg: "bg-sky-50 text-sky-600",
    icon: UserPlus,
  },
  POST_VISIT: {
    title: "Post-Visit Thank You",
    description:
      "Follows up after checkout with their updated loyalty points balance.",
    badge: "After Every Order",
    iconBg: "bg-teal-50 text-teal-600",
    icon: Sparkles,
  },
  BIRTHDAY: {
    title: "Birthday Treat",
    description:
      "Automatically celebrates customers on their birthday with a store perk.",
    badge: "Daily Cron",
    iconBg: "bg-amber-50 text-amber-600",
    icon: Cake,
  },
  ANNIVERSARY: {
    title: "Anniversary Celebration",
    description:
      "Invites customers to celebrate their anniversary at your store.",
    badge: "Daily Cron",
    iconBg: "bg-rose-50 text-rose-600",
    icon: Heart,
  },
  WIN_BACK: {
    title: "Win-Back Inactive Guests",
    description:
      "Re-engages customers who haven't visited within your inactivity window.",
    badge: "Retention",
    iconBg: "bg-violet-50 text-violet-600",
    icon: RefreshCw,
  },
  CUSTOM: {
    title: "Custom Auto-Campaign",
    description:
      "Your custom automated rule for bringing customers back.",
    badge: "Custom",
    iconBg: "bg-emerald-50 text-emerald-600",
    icon: Zap,
  },
};

const TRIGGER_ORDER: AutoCampaignTriggerDto[] = [
  "WELCOME",
  "POST_VISIT",
  "WIN_BACK",
  "BIRTHDAY",
  "ANNIVERSARY",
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

export default function AutoCampaignsPage() {
  const { merchant } = useAuth();
  const currency = merchant?.currency ?? "INR";

  const [flows, setFlows] = useState<AutoCampaignDto[]>([]);
  const [activeCount, setActiveCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [editing, setEditing] = useState<AutoCampaignDto | null>(null);
  const [creatingCustom, setCreatingCustom] = useState(false);
  const [customName, setCustomName] = useState("");
  const [customTriggerRule, setCustomTriggerRule] = useState("");
  const [channel, setChannel] =
    useState<CreditChannelDto>("WHATSAPP_MARKETING");
  const [delayHours, setDelayHours] = useState("0");
  const [inactivityDays, setInactivityDays] = useState("45");
  const [headerText, setHeaderText] = useState("");
  const [templateBody, setTemplateBody] = useState("");
  const [footerText, setFooterText] = useState("");
  const [mediaUrl, setMediaUrl] = useState("");
  const [buttons, setButtons] = useState<CampaignButtonInput[]>([]);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const loadFlows = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.listAutoCampaigns();
      setFlows(res.data.items);
      setActiveCount(res.data.activeCount);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadFlows();
  }, [loadFlows]);

  async function handleToggle(flow: AutoCampaignDto) {
    setTogglingId(flow.id);
    setFeedback(null);
    try {
      const res = await apiClient.updateAutoCampaign({
        id: flow.id,
        trigger: flow.trigger,
        name: flow.name ?? null,
        triggerRule: flow.triggerRule ?? null,
        channel: flow.channel,
        isActive: !flow.isActive,
        delayHours: flow.delayHours,
        inactivityDays: flow.inactivityDays,
        templateBody: flow.templateBody,
        headerText: flow.headerText ?? null,
        footerText: flow.footerText ?? null,
        mediaUrl: flow.mediaUrl ?? null,
        buttons: Array.isArray(flow.buttons) ? flow.buttons : [],
      });
      setFlows((prev) =>
        prev.map((f) => (f.id === flow.id ? res.data.autoCampaign : f))
      );
      setActiveCount(res.data.activeCount);
    } finally {
      setTogglingId(null);
    }
  }

  function openEditor(flow: AutoCampaignDto) {
    setCreatingCustom(false);
    setEditing(flow);
    setCustomName(flow.name ?? "");
    setCustomTriggerRule(flow.triggerRule ?? "");
    setChannel(flow.channel);
    setDelayHours(String(flow.delayHours));
    setInactivityDays(String(flow.inactivityDays ?? 30));
    setHeaderText(flow.headerText ?? "");
    setTemplateBody(flow.templateBody);
    setFooterText(flow.footerText ?? "");
    setMediaUrl(flow.mediaUrl ?? "");
    setButtons(Array.isArray(flow.buttons) ? flow.buttons : []);
    setError(null);
  }

  function openCustomCreator() {
    setEditing(null);
    setCreatingCustom(true);
    setCustomName("");
    setCustomTriggerRule("Inactive for 30 days");
    setChannel("WHATSAPP_MARKETING");
    setDelayHours("0");
    setInactivityDays("30");
    setHeaderText("");
    setTemplateBody(
      "Hi {{name}}, we have a special offer waiting for you at {{store}}! Visit us this week."
    );
    setFooterText("");
    setMediaUrl("");
    setButtons([]);
    setError(null);
  }

  async function handleDeleteCustom(flow: AutoCampaignDto) {
    setFeedback(null);
    const res = await apiClient.deleteAutoCampaign(flow.id);
    setFlows((prev) => prev.filter((f) => f.id !== flow.id));
    setActiveCount(res.data.activeCount);
    setFeedback(`Deleted custom automation "${flow.name || "Custom Auto-Campaign"}".`);
  }

  async function handleSaveEditor(e: React.FormEvent) {
    e.preventDefault();
    if (!editing && !creatingCustom) return;
    setError(null);

    const cleanedButtons = buttons
      .map((b) => ({
        ...b,
        text: b.text.trim(),
        url: b.url?.trim() || undefined,
        phoneNumber: b.phoneNumber?.trim() || undefined,
      }))
      .filter((b) => b.text.length > 0);

    if (creatingCustom) {
      const parsed = CreateAutoCampaignSchema.safeParse({
        name: customName,
        triggerRule: customTriggerRule || null,
        channel,
        isActive: true,
        delayHours: Number(delayHours) || 0,
        inactivityDays: inactivityDays ? Number(inactivityDays) : null,
        templateBody,
        headerText: headerText.trim() || null,
        footerText: footerText.trim() || null,
        mediaUrl: mediaUrl.trim() || null,
        buttons: cleanedButtons,
      });
      if (!parsed.success) {
        setError(parsed.error.issues[0]?.message ?? "Check custom campaign fields.");
        return;
      }

      setSaving(true);
      try {
        const res = await apiClient.createAutoCampaign(parsed.data);
        setFlows((prev) => [...prev, res.data.autoCampaign]);
        setActiveCount(res.data.activeCount);
        setFeedback(`Created custom automation "${res.data.autoCampaign.name}".`);
        setCreatingCustom(false);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not create automation.");
      } finally {
        setSaving(false);
      }
      return;
    }

    if (!editing) return;
    const parsed = UpdateAutoCampaignSchema.safeParse({
      id: editing.id,
      trigger: editing.trigger,
      name: editing.trigger === "CUSTOM" ? customName : editing.name,
      triggerRule:
        editing.trigger === "CUSTOM" ? customTriggerRule : editing.triggerRule,
      channel,
      isActive: editing.isActive,
      delayHours: Number(delayHours) || 0,
      inactivityDays:
        editing.trigger === "WIN_BACK"
          ? Number(inactivityDays) || 45
          : editing.trigger === "CUSTOM" && inactivityDays
            ? Number(inactivityDays)
            : null,
      templateBody,
      headerText: headerText.trim() || null,
      footerText: footerText.trim() || null,
      mediaUrl: mediaUrl.trim() || null,
      buttons: cleanedButtons,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check template fields.");
      return;
    }

    setSaving(true);
    try {
      const res = await apiClient.updateAutoCampaign(parsed.data);
      setFlows((prev) =>
        prev.map((f) =>
          f.id === editing.id ? res.data.autoCampaign : f
        )
      );
      setActiveCount(res.data.activeCount);
      setFeedback(
        `Updated "${
          editing.trigger === "CUSTOM"
            ? customName || "Custom Auto-Campaign"
            : TRIGGER_META[editing.trigger].title
        }" automation.`
      );
      setEditing(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save changes.");
    } finally {
      setSaving(false);
    }
  }

  const builtInFlows = TRIGGER_ORDER.map((t) =>
    flows.find((f) => f.trigger === t)
  ).filter((f): f is AutoCampaignDto => Boolean(f));
  const customFlows = flows.filter((f) => f.trigger === "CUSTOM");
  const orderedFlows = [...builtInFlows, ...customFlows];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Auto Campaigns
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Set-and-forget lifecycle journeys that automatically bring walk-in
            guests back.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-teal-50 px-4 py-2 text-xs font-semibold text-teal-800">
            <span className="h-2 w-2 rounded-full bg-teal-600" />
            <span>
              {activeCount} / {orderedFlows.length || 5} Currently Active
            </span>
          </div>
          <button
            type="button"
            onClick={openCustomCreator}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-teal-700"
          >
            <Plus className="h-4 w-4" />
            Create Custom Auto-Campaign
          </button>
        </div>
      </div>

      {feedback && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-900">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
          <span>{feedback}</span>
        </div>
      )}

      {loading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="h-48 animate-pulse rounded-2xl bg-slate-200"
            />
          ))}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {orderedFlows.map((flow) => {
            const meta = TRIGGER_META[flow.trigger];
            const Icon = meta.icon;
            const busy = togglingId === flow.id;
            const cardTitle =
              flow.trigger === "CUSTOM" && flow.name ? flow.name : meta.title;
            const cardDesc =
              flow.trigger === "CUSTOM" && flow.triggerRule
                ? flow.triggerRule
                : meta.description;
            return (
              <div
                key={flow.id}
                className={`flex flex-col justify-between rounded-2xl border bg-white p-5 shadow-xs transition-colors ${
                  flow.isActive ? "border-teal-200" : "border-slate-200"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.iconBg}`}
                      >
                        <Icon className="h-5 w-5" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-base font-semibold text-slate-900">
                            {cardTitle}
                          </h2>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                            {meta.badge}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-600">
                          {cardDesc}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleToggle(flow)}
                      aria-label={`Toggle ${cardTitle}`}
                      className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 transition-colors ${
                        flow.isActive ? "bg-teal-600" : "bg-slate-300"
                      }`}
                    >
                      <span
                        className={`h-5 w-5 rounded-full bg-white shadow transition-transform ${
                          flow.isActive ? "translate-x-5" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="mt-4 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
                    <p className="line-clamp-2 italic">
                      &ldquo;{flow.templateBody}&rdquo;
                    </p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5 text-xs">
                  <div className="flex items-center gap-4 text-slate-600">
                    <span>
                      Channel:{" "}
                      <strong className="text-slate-900">
                        {flow.channel.replace("_", " ")}
                      </strong>
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      {flow.trigger === "WIN_BACK"
                        ? `${flow.inactivityDays ?? 45}d inactive`
                        : `${flow.delayHours}h delay`}
                    </span>
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-slate-500">
                      {flow.visitedCount} visits ·{" "}
                      <strong className="text-slate-800">
                        {formatMoney(flow.approxRevenueGain, currency)}
                      </strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => openEditor(flow)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Settings2 className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    {flow.trigger === "CUSTOM" && (
                      <button
                        type="button"
                        onClick={() => void handleDeleteCustom(flow)}
                        aria-label="Delete custom automation"
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Template & Delay Editor Modal */}
      {(editing || creatingCustom) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-[1px]">
          <div className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-6 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  {creatingCustom
                    ? "Create Custom Auto-Campaign"
                    : `Configure ${
                        editing?.trigger === "CUSTOM" && editing.name
                          ? editing.name
                          : editing
                            ? TRIGGER_META[editing.trigger].title
                            : ""
                      }`}
                </h2>
                <p className="text-xs text-slate-500">
                  Customize channel, timing, message, header photo, and buttons.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setEditing(null);
                  setCreatingCustom(false);
                }}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditor} className="p-6">
              {error && (
                <div className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
                  {error}
                </div>
              )}

              <div className="grid gap-6 lg:grid-cols-12">
                <div className="space-y-4 lg:col-span-7">
                  {(creatingCustom || editing?.trigger === "CUSTOM") && (
                    <div className="grid gap-4 sm:grid-cols-2">
                      <div>
                        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                          Automation Name *
                        </label>
                        <input
                          type="text"
                          value={customName}
                          onChange={(e) => setCustomName(e.target.value)}
                          placeholder="e.g. Weekend VIP Reminder"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                          Trigger Description
                        </label>
                        <input
                          type="text"
                          value={customTriggerRule}
                          onChange={(e) => setCustomTriggerRule(e.target.value)}
                          placeholder="e.g. Inactive for 30 days"
                          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                        />
                      </div>
                    </div>
                  )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Channel
                  </label>
                  <select
                    value={channel}
                    onChange={(e) =>
                      setChannel(e.target.value as CreditChannelDto)
                    }
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    <option value="WHATSAPP_MARKETING">
                      WhatsApp Marketing
                    </option>
                    <option value="WHATSAPP_UTILITY">WhatsApp Utility</option>
                    <option value="SMS">SMS</option>
                    <option value="EMAIL">Email</option>
                  </select>
                </div>

                {editing?.trigger === "WIN_BACK" ||
                creatingCustom ||
                editing?.trigger === "CUSTOM" ? (
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Inactivity Days
                    </label>
                    <input
                      type="number"
                      min="7"
                      max="365"
                      value={inactivityDays}
                      onChange={(e) => setInactivityDays(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                      Delay (Hours)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="720"
                      value={delayHours}
                      onChange={(e) => setDelayHours(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900"
                    />
                  </div>
                )}
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Message Body *
                </label>
                <textarea
                  rows={4}
                  value={templateBody}
                  onChange={(e) => setTemplateBody(e.target.value)}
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

                <div className="lg:col-span-5">
                  <p className="mb-2 text-center text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Live WhatsApp Preview
                  </p>
                  <WhatsappPreviewCard
                    storeName={merchant?.name ?? "Your Store"}
                    subtitle={`${channel.replace("_", " ")} Preview`}
                    headerText={
                      headerText.trim()
                        ? renderCampaignTemplate(headerText, {
                            customerName: "Priya",
                            storeName: merchant?.name ?? "Your Store",
                            pointsBalance: 420,
                            cashbackBalance: 150,
                            visitCount: 6,
                            totalSpent: 4850,
                            lifecycleStage: "ACTIVE",
                            referralCode: "PRIYA10",
                            currency,
                          })
                        : ""
                    }
                    body={renderCampaignTemplate(templateBody, {
                      customerName: "Priya",
                      storeName: merchant?.name ?? "Your Store",
                      pointsBalance: 420,
                      cashbackBalance: 150,
                      visitCount: 6,
                      totalSpent: 4850,
                      lifecycleStage: "ACTIVE",
                      referralCode: "PRIYA10",
                      currency,
                    })}
                    footerText={
                      footerText.trim()
                        ? renderCampaignTemplate(footerText, {
                            customerName: "Priya",
                            storeName: merchant?.name ?? "Your Store",
                            pointsBalance: 420,
                            cashbackBalance: 150,
                            visitCount: 6,
                            totalSpent: 4850,
                            lifecycleStage: "ACTIVE",
                            referralCode: "PRIYA10",
                            currency,
                          })
                        : ""
                    }
                    mediaUrl={mediaUrl || null}
                    buttons={buttons}
                  />
                </div>
              </div>

              <div className="mt-6 flex justify-end gap-2 border-t border-slate-100 pt-4">
                <button
                  type="button"
                  onClick={() => {
                    setEditing(null);
                    setCreatingCustom(false);
                  }}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {saving ? "Saving..." : "Save Automation"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
