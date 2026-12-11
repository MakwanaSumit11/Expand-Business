"use client";

import { useRef } from "react";
import {
  BadgeCheck,
  ExternalLink,
  ImagePlus,
  MessageSquareReply,
  Phone,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import {
  CAMPAIGN_TEMPLATE_VARIABLES,
  type CampaignButtonInput,
  type CampaignButtonTypeDto,
} from "@business-expand/shared";

interface TemplateMediaButtonsEditorProps {
  headerText: string;
  onHeaderTextChange: (text: string) => void;
  mediaUrl: string;
  onMediaUrlChange: (url: string) => void;
  footerText: string;
  onFooterTextChange: (text: string) => void;
  buttons: CampaignButtonInput[];
  onButtonsChange: (buttons: CampaignButtonInput[]) => void;
  disabled?: boolean;
}

const BUTTON_TYPE_OPTIONS: Array<{
  value: CampaignButtonTypeDto;
  label: string;
}> = [
  { value: "QUICK_REPLY", label: "Quick Reply" },
  { value: "URL", label: "Visit Website (URL)" },
  { value: "PHONE_NUMBER", label: "Call Phone" },
];

export function TemplateVariablesPicker({
  onInsert,
}: {
  onInsert: (token: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          Dynamic Customer Variables (click to insert)
        </span>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {CAMPAIGN_TEMPLATE_VARIABLES.map((item) => (
          <button
            key={item.token}
            type="button"
            title={`${item.label} (e.g. ${item.sample})`}
            onClick={() => onInsert(item.token)}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-[11px] text-slate-700 transition hover:border-teal-300 hover:bg-teal-50 hover:text-teal-800"
          >
            <span className="font-mono font-semibold">{item.token}</span>
            <span className="text-[10px] text-slate-400">· {item.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function TemplateMediaButtonsEditor({
  headerText,
  onHeaderTextChange,
  mediaUrl,
  onMediaUrlChange,
  footerText,
  onFooterTextChange,
  buttons,
  onButtonsChange,
  disabled = false,
}: TemplateMediaButtonsEditorProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1_500_000) {
      alert("Please choose an image smaller than 1.5 MB.");
      e.target.value = "";
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        onMediaUrlChange(reader.result);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  }

  function handleAddButton() {
    if (buttons.length >= 3) return;
    onButtonsChange([
      ...buttons,
      { type: "QUICK_REPLY", text: "", url: "", phoneNumber: "" },
    ]);
  }

  function handleUpdateButton(
    index: number,
    patch: Partial<CampaignButtonInput>
  ) {
    onButtonsChange(
      buttons.map((btn, i) => (i === index ? { ...btn, ...patch } : btn))
    );
  }

  function handleRemoveButton(index: number) {
    onButtonsChange(buttons.filter((_, i) => i !== index));
  }

  const isDataUrl = mediaUrl.startsWith("data:");

  return (
    <div className="space-y-4">
      {/* Header Text */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Header Text (Optional)
          </label>
          <span className="text-[11px] text-slate-400">
            {headerText.length}/120
          </span>
        </div>
        <input
          type="text"
          disabled={disabled}
          maxLength={120}
          value={headerText}
          onChange={(e) => onHeaderTextChange(e.target.value)}
          placeholder="e.g. Weekend Special Offer for {{name}}!"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-teal-600"
        />
      </div>

      {/* Header Photo */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
              Header Photo (Optional)
            </p>
            <p className="text-[11px] text-slate-500">
              Add an image banner at the top of your WhatsApp card.
            </p>
          </div>
          {mediaUrl && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => onMediaUrlChange("")}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
            >
              <X className="h-3 w-3" />
              Remove
            </button>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            type="url"
            disabled={disabled}
            value={isDataUrl ? "" : mediaUrl}
            onChange={(e) => onMediaUrlChange(e.target.value)}
            placeholder="Paste public image URL (https://...)"
            className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 outline-none focus:border-teal-600"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <ImagePlus className="h-3.5 w-3.5 text-teal-600" />
            Upload Photo
          </button>
        </div>

        {mediaUrl && (
          <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white p-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={mediaUrl}
              alt="Campaign header preview"
              className="h-14 w-20 rounded-md object-cover bg-slate-100"
            />
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-medium text-slate-800">
                {isDataUrl ? "Uploaded local image" : mediaUrl}
              </p>
              <p className="text-[11px] text-slate-500">
                {isDataUrl
                  ? "Local photo ready — uploaded automatically via Meta Media API when sent."
                  : "Public image URL ready for WhatsApp header."}
              </p>
            </div>
          </div>
        )}
      </div>

      {/* Footer Text */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold uppercase tracking-wide text-slate-700">
            Footer Text (Optional)
          </label>
          <span className="text-[11px] text-slate-400">
            {footerText.length}/120
          </span>
        </div>
        <input
          type="text"
          disabled={disabled}
          maxLength={120}
          value={footerText}
          onChange={(e) => onFooterTextChange(e.target.value)}
          placeholder="e.g. {{store}} · Reply STOP to opt out"
          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 outline-none focus:border-teal-600"
        />
      </div>

      {/* Interactive Buttons */}
      <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">
              Buttons (Optional, up to 3)
            </p>
            <p className="text-[11px] text-slate-500">
              Add Call-to-Action (Website / Phone) or Quick Reply buttons.
            </p>
          </div>
          <button
            type="button"
            disabled={disabled || buttons.length >= 3}
            onClick={handleAddButton}
            className="inline-flex items-center gap-1 rounded-lg border border-teal-600 bg-white px-2.5 py-1 text-xs font-semibold text-teal-700 hover:bg-teal-50 disabled:opacity-40"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Button
          </button>
        </div>

        {buttons.length > 0 && (
          <div className="space-y-2">
            {buttons.map((btn, idx) => (
              <div
                key={idx}
                className="rounded-lg border border-slate-200 bg-white p-2.5 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <select
                    disabled={disabled}
                    value={btn.type}
                    onChange={(e) =>
                      handleUpdateButton(idx, {
                        type: e.target.value as CampaignButtonTypeDto,
                      })
                    }
                    className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs text-slate-800"
                  >
                    {BUTTON_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    disabled={disabled}
                    maxLength={25}
                    value={btn.text}
                    onChange={(e) =>
                      handleUpdateButton(idx, { text: e.target.value })
                    }
                    placeholder="Button text (max 25 chars)"
                    className="flex-1 rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-teal-600"
                  />
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleRemoveButton(idx)}
                    aria-label="Remove button"
                    className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                {btn.type === "URL" && (
                  <input
                    type="url"
                    disabled={disabled}
                    value={btn.url ?? ""}
                    onChange={(e) =>
                      handleUpdateButton(idx, { url: e.target.value })
                    }
                    placeholder="https://yourstore.com/offer"
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-teal-600"
                  />
                )}

                {btn.type === "PHONE_NUMBER" && (
                  <input
                    type="tel"
                    disabled={disabled}
                    value={btn.phoneNumber ?? ""}
                    onChange={(e) =>
                      handleUpdateButton(idx, { phoneNumber: e.target.value })
                    }
                    placeholder="+91 98765 43210"
                    className="w-full rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-teal-600"
                  />
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

interface WhatsappPreviewCardProps {
  storeName: string;
  subtitle: string;
  headerText?: string | null;
  body: string;
  footerText?: string | null;
  mediaUrl?: string | null;
  buttons?: CampaignButtonInput[] | null;
}

export function WhatsappPreviewCard({
  storeName,
  subtitle,
  headerText,
  body,
  footerText,
  mediaUrl,
  buttons,
}: WhatsappPreviewCardProps) {
  const displayButtons = buttons ?? [];
  const initials =
    storeName
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase() || "")
      .join("") || "ST";

  return (
    <div className="mx-auto w-full max-w-[310px] overflow-hidden rounded-[28px] border-[6px] border-slate-900 bg-[#EFEAE2] shadow-xl">
      {/* Authentic WhatsApp Top Bar */}
      <div className="flex items-center gap-2.5 bg-[#075E54] px-3.5 py-2.5 text-white">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-[11px] font-bold text-[#075E54]">
          {initials}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1">
            <p className="truncate text-xs font-semibold">{storeName}</p>
            <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-emerald-300" />
          </div>
          <p className="truncate text-[10px] text-white/75">{subtitle}</p>
        </div>
      </div>

      {/* WhatsApp Doodle Chat Canvas */}
      <div
        className="min-h-[260px] p-3.5"
        style={{
          backgroundColor: "#EFEAE2",
          backgroundImage:
            "radial-gradient(rgba(11,20,26,0.06) 1px, transparent 1px)",
          backgroundSize: "14px 14px",
        }}
      >
        <div className="mb-2.5 flex justify-center">
          <span className="rounded-md bg-white/85 px-2.5 py-0.5 text-[10px] font-medium text-slate-600 shadow-2xs">
            Today
          </span>
        </div>

        {/* Message Bubble with WhatsApp Top-Left Tail */}
        <div className="relative ml-1.5 max-w-[95%]">
          <span
            aria-hidden="true"
            className="absolute top-0 -left-1.5 h-3 w-2 bg-white"
            style={{ clipPath: "polygon(100% 0, 0 0, 100% 100%)" }}
          />
          <div className="overflow-hidden rounded-xl rounded-tl-none bg-white shadow-[0_1px_1px_rgba(11,20,26,0.14)]">
            {mediaUrl && (
              <div className="p-1 pb-0">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={mediaUrl}
                  alt="Message header"
                  className="max-h-40 w-full rounded-lg object-cover bg-slate-100"
                />
              </div>
            )}

            <div className="px-3 pt-2.5 pb-2 space-y-1.5">
              {headerText?.trim() && (
                <p className="text-[13px] leading-snug font-bold text-slate-900">
                  {headerText}
                </p>
              )}

              <p className="text-[12px] leading-[1.45] text-slate-800 whitespace-pre-wrap">
                {body || "Your message preview appears here..."}
              </p>

              <div className="flex items-end justify-between gap-2 pt-0.5">
                <p className="text-[10.5px] leading-snug text-slate-500">
                  {footerText?.trim() || ""}
                </p>
                <span className="shrink-0 text-[9.5px] text-slate-400">
                  12:35 PM
                </span>
              </div>
            </div>

            {displayButtons.length > 0 && (
              <div className="divide-y divide-slate-100 border-t border-slate-100 bg-white">
                {displayButtons.map((btn, i) => {
                  const hasLabel = btn.text.trim().length > 0;
                  return (
                    <div
                      key={i}
                      className={`flex items-center justify-center gap-1.5 px-3 py-2.5 text-center text-[12px] font-medium ${
                        hasLabel
                          ? "text-[#027EB5]"
                          : "italic text-[#027EB5]/60"
                      }`}
                    >
                      {btn.type === "URL" && (
                        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                      )}
                      {btn.type === "PHONE_NUMBER" && (
                        <Phone className="h-3.5 w-3.5 shrink-0" />
                      )}
                      {btn.type === "QUICK_REPLY" && (
                        <MessageSquareReply className="h-3.5 w-3.5 shrink-0" />
                      )}
                      <span className="truncate">
                        {hasLabel ? btn.text : "Button label"}
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
