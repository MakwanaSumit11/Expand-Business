"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  Palette,
  Plus,
  Printer,
  QrCode,
  Sparkles,
  Trash2,
} from "lucide-react";
import {
  CreateQrCodeSchema,
  type QrCodeDto,
  type QrPurposeDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { API_BASE_URL, apiClient } from "@/lib/api-client";

const CUSTOMER_APP_URL =
  process.env.NEXT_PUBLIC_CUSTOMER_APP_URL?.replace(/\/$/, "") ||
  "http://localhost:3001";

type StandeeTheme = "BRAND" | "MINIMAL" | "DARK" | "GRADIENT";

const PURPOSE_META: Record<
  QrPurposeDto,
  {
    label: string;
    badgeClass: string;
    pathSuffix: string;
    defaultHeadline: string;
  }
> = {
  LOYALTY_CHECKIN: {
    label: "Loyalty Check-in",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
    pathSuffix: "",
    defaultHeadline: "Scan to Check In & Earn Rewards",
  },
  FEEDBACK: {
    label: "Customer Feedback",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    pathSuffix: "/feedback",
    defaultHeadline: "How Was Your Visit? Rate Us!",
  },
  REFERRAL: {
    label: "Referral Share",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
    pathSuffix: "/refer",
    defaultHeadline: "Refer Friends & Both Earn Points",
  },
};

const QR_COLOR_PRESETS = [
  { label: "Classic", hex: "#0F172A" },
  { label: "Brand Teal", hex: "#0D9488" },
  { label: "Indigo", hex: "#4338CA" },
  { label: "Rose", hex: "#BE123C" },
  { label: "Emerald", hex: "#047857" },
];

const STANDEE_THEMES: Array<{ key: StandeeTheme; label: string }> = [
  { key: "BRAND", label: "Brand Header" },
  { key: "MINIMAL", label: "Minimal White" },
  { key: "DARK", label: "Dark Luxury" },
  { key: "GRADIENT", label: "Vibrant Poster" },
];

function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.trim().split(/\s+/);
  const lines: string[] = [];
  let line = "";
  for (const word of words) {
    const test = line ? `${line} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export default function QrCodePage() {
  const { merchant, setMerchant } = useAuth();
  const storeSlug = merchant?.slug ?? "my-store";
  const primaryColor = merchant?.primaryColor || "#0D9488";

  const [qrList, setQrList] = useState<QrCodeDto[]>([]);
  const [selectedQr, setSelectedQr] = useState<QrCodeDto | null>(null);
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const [pngDataUrl, setPngDataUrl] = useState<string>("");
  const [scanBaseUrl, setScanBaseUrl] = useState<string>(API_BASE_URL);
  const [isDemoMode, setIsDemoMode] = useState(false);

  // Create QR state
  const [label, setLabel] = useState("");
  const [purpose, setPurpose] = useState<QrPurposeDto>("LOYALTY_CHECKIN");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Standee customization state
  const [theme, setTheme] = useState<StandeeTheme>("BRAND");
  const [qrColor, setQrColor] = useState<string>("#0F172A");
  const [headline, setHeadline] = useState<string>("");
  const [storeDisplayName, setStoreDisplayName] = useState<string>(
    merchant?.name || ""
  );
  const [storeAddress, setStoreAddress] = useState<string>(
    merchant?.address || ""
  );
  const [footerTagline, setFooterTagline] = useState<string>(
    "Point your phone camera to scan"
  );
  const [showShortCode, setShowShortCode] = useState(true);
  const [savingAddress, setSavingAddress] = useState(false);
  const [addressSavedMsg, setAddressSavedMsg] = useState<string | null>(null);

  useEffect(() => {
    if (merchant?.name && !storeDisplayName) {
      setStoreDisplayName(merchant.name);
    }
    if (merchant?.address && !storeAddress) {
      setStoreAddress(merchant.address);
    }
  }, [merchant, storeDisplayName, storeAddress]);

  const getDirectCustomerUrl = useCallback(
    (qr: QrCodeDto) => {
      const suffix = PURPOSE_META[qr.purpose].pathSuffix;
      return `${CUSTOMER_APP_URL}/${storeSlug}${suffix}?qr=${encodeURIComponent(qr.shortCode)}`;
    },
    [storeSlug]
  );

  const getShortRedirectUrl = useCallback(
    (qr: QrCodeDto) => {
      const base = scanBaseUrl.trim().replace(/\/$/, "") || API_BASE_URL;
      return `${base}/q/${qr.shortCode}`;
    },
    [scanBaseUrl]
  );

  const loadQrCodes = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.listQrCodes();
      setQrList(res.data);
      setIsDemoMode(res.isDemo);
      if (res.lanIp && API_BASE_URL.includes("localhost")) {
        setScanBaseUrl(API_BASE_URL.replace("localhost", res.lanIp));
      }
      setSelectedQr((prev) => prev ?? res.data[0] ?? null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadQrCodes();
  }, [loadQrCodes]);

  useEffect(() => {
    if (!selectedQr) {
      setSvgMarkup("");
      setPngDataUrl("");
      return;
    }

    const target = isDemoMode
      ? getDirectCustomerUrl(selectedQr)
      : getShortRedirectUrl(selectedQr);
    let cancelled = false;

    async function renderCodes() {
      const [svg, png] = await Promise.all([
        QRCode.toString(target, {
          type: "svg",
          margin: 2,
          color: { dark: qrColor, light: "#FFFFFF" },
        }),
        QRCode.toDataURL(target, {
          width: 720,
          margin: 2,
          color: { dark: qrColor, light: "#FFFFFF" },
        }),
      ]);
      if (!cancelled) {
        setSvgMarkup(svg);
        setPngDataUrl(png);
      }
    }

    void renderCodes();
    return () => {
      cancelled = true;
    };
  }, [selectedQr, isDemoMode, qrColor, getDirectCustomerUrl, getShortRedirectUrl]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsed = CreateQrCodeSchema.safeParse({ label, purpose });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check QR label.");
      return;
    }

    setCreating(true);
    try {
      const res = await apiClient.createQrCode(parsed.data);
      setQrList((prev) => [res.data, ...prev]);
      setSelectedQr(res.data);
      setLabel("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create QR code.");
    } finally {
      setCreating(false);
    }
  }

  async function handleDelete(qr: QrCodeDto) {
    await apiClient.deleteQrCode(qr.id);
    setQrList((prev) => {
      const next = prev.filter((item) => item.id !== qr.id);
      if (selectedQr?.id === qr.id) {
        setSelectedQr(next[0] ?? null);
      }
      return next;
    });
  }

  async function handleSaveAddressToStore() {
    if (!merchant) return;
    setSavingAddress(true);
    setAddressSavedMsg(null);
    try {
      const res = await apiClient.updateMerchant({
        name: storeDisplayName.trim() || merchant.name,
        logoUrl: merchant.logoUrl,
        bannerUrl: merchant.bannerUrl,
        primaryColor: merchant.primaryColor || "#0D9488",
        currency: merchant.currency || "INR",
        timezone: merchant.timezone || "Asia/Kolkata",
        googleReviewUrl: merchant.googleReviewUrl,
        address: storeAddress.trim() || null,
      });
      setMerchant(res.data);
      setAddressSavedMsg("Saved to store profile!");
      setTimeout(() => setAddressSavedMsg(null), 2200);
    } finally {
      setSavingAddress(false);
    }
  }

  async function copyLink(id: string, text: string) {
    let ok = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        ok = true;
      }
    } catch {
      ok = false;
    }
    if (!ok && typeof document !== "undefined") {
      try {
        const el = document.createElement("textarea");
        el.value = text;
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
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    }
  }

  function downloadSvg() {
    if (!svgMarkup || !selectedQr) return;
    const blob = new Blob([svgMarkup], { type: "image/svg+xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${storeSlug}-${selectedQr.shortCode}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function downloadPng() {
    if (!pngDataUrl || !selectedQr) return;
    const a = document.createElement("a");
    a.href = pngDataUrl;
    a.download = `${storeSlug}-${selectedQr.shortCode}.png`;
    a.click();
  }

  function downloadBrandedPosterPng() {
    if (!pngDataUrl || !selectedQr) return;
    const canvas = document.createElement("canvas");
    const w = 900;
    const h = 1220;
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const activeHeadline =
      headline.trim() || PURPOSE_META[selectedQr.purpose].defaultHeadline;
    const activeStoreName =
      storeDisplayName.trim() || merchant?.name || "Expand Business Store";
    const activeAddress = storeAddress.trim();
    const isDark = theme === "DARK";
    const isGradient = theme === "GRADIENT";

    // Card background
    if (isDark) {
      ctx.fillStyle = "#0F172A";
      ctx.fillRect(0, 0, w, h);
    } else if (isGradient) {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      grad.addColorStop(0, primaryColor);
      grad.addColorStop(1, "#0F766E");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, w, h);
    }

    // Header band for BRAND or accent line for MINIMAL
    if (theme === "BRAND") {
      ctx.fillStyle = primaryColor;
      ctx.fillRect(0, 0, w, 210);
    } else if (theme === "MINIMAL") {
      ctx.fillStyle = primaryColor;
      ctx.fillRect(0, 0, w, 20);
    }

    // Headline text
    ctx.textAlign = "center";
    ctx.fillStyle =
      theme === "BRAND" || isDark || isGradient ? "#FFFFFF" : "#0F172A";
    ctx.font = "bold 40px system-ui, -apple-system, sans-serif";
    const headlineLines = wrapCanvasText(ctx, activeHeadline, w - 120);
    let y = theme === "BRAND" ? 96 : 112;
    for (const line of headlineLines.slice(0, 2)) {
      ctx.fillText(line, w / 2, y);
      y += 50;
    }

    // Sub-tagline
    ctx.font = "500 24px system-ui, -apple-system, sans-serif";
    ctx.fillStyle =
      theme === "BRAND" || isGradient
        ? "rgba(255,255,255,0.88)"
        : isDark
          ? "#CBD5E1"
          : "#64748B";
    ctx.fillText(
      footerTagline.trim() || "Point your phone camera to scan",
      w / 2,
      theme === "BRAND" ? 176 : y + 10
    );

    // Draw QR inside white rounded box
    const qrImg = new Image();
    qrImg.onload = () => {
      const boxSize = 540;
      const boxX = (w - boxSize) / 2;
      const boxY = 265;

      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.roundRect(boxX, boxY, boxSize, boxSize, 32);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = isDark || isGradient ? "rgba(255,255,255,0.2)" : "#E2E8F0";
      ctx.stroke();

      ctx.drawImage(qrImg, boxX + 35, boxY + 35, boxSize - 70, boxSize - 70);

      // Store Name BELOW QR
      ctx.fillStyle = isDark || isGradient ? "#FFFFFF" : "#0F172A";
      ctx.font = "bold 44px system-ui, -apple-system, sans-serif";
      const storeLines = wrapCanvasText(ctx, activeStoreName, w - 120);
      let textY = boxY + boxSize + 86;
      for (const l of storeLines.slice(0, 2)) {
        ctx.fillText(l, w / 2, textY);
        textY += 52;
      }

      // Store Address BELOW Store Name
      if (activeAddress) {
        ctx.fillStyle = isDark || isGradient ? "rgba(255,255,255,0.82)" : "#475569";
        ctx.font = "500 26px system-ui, -apple-system, sans-serif";
        const addrLines = wrapCanvasText(ctx, activeAddress, w - 140);
        for (const l of addrLines.slice(0, 2)) {
          ctx.fillText(l, w / 2, textY + 6);
          textY += 36;
        }
      }

      if (showShortCode && selectedQr) {
        ctx.fillStyle = isDark || isGradient ? "rgba(255,255,255,0.65)" : "#94A3B8";
        ctx.font = "600 22px monospace";
        ctx.fillText(`Code: ${selectedQr.shortCode}`, w / 2, h - 56);
      }

      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${storeSlug}-${selectedQr.shortCode}-standee.png`;
      a.click();
    };
    qrImg.src = pngDataUrl;
  }

  const activeHeadline =
    headline.trim() ||
    (selectedQr
      ? PURPOSE_META[selectedQr.purpose].defaultHeadline
      : "Scan & Earn Rewards");
  const activeStoreName =
    storeDisplayName.trim() || merchant?.name || "Expand Business Store";

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">QR Code Studio</h1>
          <p className="mt-1 text-sm text-slate-600">
            Generate and customize branded table tents and counter standees with
            your store name, address, and colors.
          </p>
        </div>

        {selectedQr && (
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 print:hidden"
          >
            <Printer className="h-3.5 w-3.5" />
            Print Page
          </button>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Create Form + Standee Customizer + QR List */}
        <div className="space-y-6 lg:col-span-7 print:hidden">
          <form
            onSubmit={handleCreate}
            className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4"
          >
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
                <QrCode className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Create New QR Code
                </h2>
                <p className="text-xs text-slate-500">
                  Track scans separately by table, counter, or receipt stand.
                </p>
              </div>
            </div>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
                {error}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-12">
              <div className="sm:col-span-6">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Location Label *
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Table 4, Cash Counter"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Purpose
                </label>
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value as QrPurposeDto)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                >
                  <option value="LOYALTY_CHECKIN">Loyalty Check-in</option>
                  <option value="FEEDBACK">Customer Feedback</option>
                  <option value="REFERRAL">Referral Share</option>
                </select>
              </div>

              <div className="flex items-end sm:col-span-2">
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex w-full items-center justify-center gap-1 rounded-lg bg-teal-600 px-3 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {creating ? "..." : "Create"}
                </button>
              </div>
            </div>
          </form>

          {/* Standee Customization Panel */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                <Palette className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  Customize QR Standee
                </h2>
                <p className="text-xs text-slate-500">
                  Personalize theme, colors, store name, and address below the QR.
                </p>
              </div>
            </div>

            {/* Theme + QR Color */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Standee Style
                </label>
                <div className="grid grid-cols-2 gap-1.5">
                  {STANDEE_THEMES.map((t) => (
                    <button
                      key={t.key}
                      type="button"
                      onClick={() => setTheme(t.key)}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-semibold transition ${
                        theme === t.key
                          ? "border-teal-600 bg-teal-50 text-teal-800"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  QR Code Color
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  {QR_COLOR_PRESETS.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.label}
                      onClick={() => setQrColor(c.hex)}
                      className={`h-8 w-8 rounded-full border-2 transition-transform hover:scale-110 ${
                        qrColor.toLowerCase() === c.hex.toLowerCase()
                          ? "border-slate-900 scale-110 ring-2 ring-teal-200"
                          : "border-white shadow-xs"
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={qrColor}
                    onChange={(e) => setQrColor(e.target.value)}
                    title="Custom QR color"
                    className="h-8 w-10 cursor-pointer rounded-md border border-slate-300 bg-white p-0.5"
                  />
                </div>
              </div>
            </div>

            {/* Store Name + Address below QR */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Store Name (Below QR)
                </label>
                <input
                  type="text"
                  value={storeDisplayName}
                  onChange={(e) => setStoreDisplayName(e.target.value)}
                  placeholder="Your Store Name"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Store Address (Below QR)
                  </label>
                  <button
                    type="button"
                    disabled={savingAddress}
                    onClick={() => void handleSaveAddressToStore()}
                    className="text-[11px] font-semibold text-teal-700 hover:underline disabled:opacity-50"
                  >
                    {savingAddress ? "Saving..." : "Save to Profile"}
                  </button>
                </div>
                <input
                  type="text"
                  value={storeAddress}
                  onChange={(e) => setStoreAddress(e.target.value)}
                  placeholder="e.g. 42 MG Road, Indiranagar"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
                />
                {addressSavedMsg && (
                  <p className="mt-1 text-[11px] font-medium text-emerald-600">
                    {addressSavedMsg}
                  </p>
                )}
              </div>
            </div>

            {/* Headline + Footer Tagline */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Top Headline (Optional)
                </label>
                <input
                  type="text"
                  value={headline}
                  onChange={(e) => setHeadline(e.target.value)}
                  placeholder={
                    selectedQr
                      ? PURPOSE_META[selectedQr.purpose].defaultHeadline
                      : "Scan to Earn Rewards!"
                  }
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Sub-text / Call to Action
                </label>
                <input
                  type="text"
                  value={footerTagline}
                  onChange={(e) => setFooterTagline(e.target.value)}
                  placeholder="Point your phone camera to scan"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
                />
              </div>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={showShortCode}
                onChange={(e) => setShowShortCode(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-teal-600"
              />
              <span>Show QR short code reference on standee</span>
            </label>
          </div>

          {/* QR List */}
          <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-900">
                Active QR Codes ({qrList.length})
              </h3>
            </div>

            {loading ? (
              <div className="p-8 text-center text-xs text-slate-500">
                Loading QR codes...
              </div>
            ) : qrList.length === 0 ? (
              <div className="p-10 text-center text-xs text-slate-500">
                No QR codes created yet. Add your first table or counter QR
                above.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {qrList.map((qr) => {
                  const meta = PURPOSE_META[qr.purpose];
                  const active = selectedQr?.id === qr.id;
                  const directUrl = getDirectCustomerUrl(qr);
                  return (
                    <div
                      key={qr.id}
                      onClick={() => setSelectedQr(qr)}
                      className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors ${
                        active ? "bg-teal-50/70" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="font-semibold text-slate-900">
                            {qr.label}
                          </p>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                          {directUrl}
                        </p>
                      </div>

                      <div
                        className="flex items-center gap-2"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="text-right">
                          <p className="text-sm font-bold text-slate-900">
                            {qr.scanCount}
                          </p>
                          <p className="text-[10px] text-slate-500">scans</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => void copyLink(qr.id, directUrl)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-white"
                          title="Copy customer microsite URL"
                        >
                          {copiedId === qr.id ? (
                            <Check className="h-3.5 w-3.5 text-emerald-600" />
                          ) : (
                            <Copy className="h-3.5 w-3.5" />
                          )}
                        </button>

                        <a
                          href={directUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-white"
                          title="Open customer microsite"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>

                        <button
                          type="button"
                          onClick={() => void handleDelete(qr)}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                          title="Delete QR code"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: Live Printable Customized Standee Preview */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs print:border-0 print:shadow-none">
            {selectedQr ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between print:hidden">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Printable Standee Preview
                    </p>
                    <h3 className="text-base font-semibold text-slate-900">
                      {selectedQr.label}
                    </h3>
                  </div>
                  <span
                    className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${
                      PURPOSE_META[selectedQr.purpose].badgeClass
                    }`}
                  >
                    {PURPOSE_META[selectedQr.purpose].label}
                  </span>
                </div>

                {/* Branded Standee Card */}
                <div
                  className={`mx-auto max-w-[320px] overflow-hidden rounded-3xl border text-center shadow-lg transition-all ${
                    theme === "DARK"
                      ? "border-slate-800 bg-slate-900 text-white"
                      : theme === "GRADIENT"
                        ? "border-transparent text-white"
                        : "border-slate-200 bg-white text-slate-900"
                  }`}
                  style={
                    theme === "GRADIENT"
                      ? {
                          background: `linear-gradient(145deg, ${primaryColor} 0%, #0F766E 100%)`,
                        }
                      : undefined
                  }
                >
                  {theme === "MINIMAL" && (
                    <div
                      className="h-2.5 w-full"
                      style={{ backgroundColor: primaryColor }}
                    />
                  )}

                  {/* Top Headline Banner */}
                  <div
                    className={`px-5 py-4 ${
                      theme === "BRAND" ? "text-white" : ""
                    }`}
                    style={
                      theme === "BRAND"
                        ? { backgroundColor: primaryColor }
                        : undefined
                    }
                  >
                    <div className="flex items-center justify-center gap-1.5 text-sm font-bold leading-snug">
                      <Sparkles className="h-4 w-4 shrink-0 opacity-85" />
                      <span>{activeHeadline}</span>
                    </div>
                    {footerTagline.trim() && (
                      <p
                        className={`mt-1 text-[11px] ${
                          theme === "MINIMAL"
                            ? "text-slate-500"
                            : "text-white/80"
                        }`}
                      >
                        {footerTagline}
                      </p>
                    )}
                  </div>

                  {/* QR + Store Name & Address Below QR */}
                  <div className="flex flex-col items-center px-6 pt-4 pb-6">
                    {svgMarkup ? (
                      <div
                        className="h-48 w-48 rounded-2xl border border-slate-100 bg-white p-2.5 shadow-sm [&>svg]:h-full [&>svg]:w-full"
                        dangerouslySetInnerHTML={{ __html: svgMarkup }}
                      />
                    ) : (
                      <div className="h-48 w-48 animate-pulse rounded-2xl bg-slate-100" />
                    )}

                    {/* Store Name & Address below QR */}
                    <div className="mt-4 space-y-1">
                      <p
                        className={`text-base font-bold tracking-tight ${
                          theme === "DARK" || theme === "GRADIENT"
                            ? "text-white"
                            : "text-slate-900"
                        }`}
                      >
                        {activeStoreName}
                      </p>
                      {storeAddress.trim() && (
                        <p
                          className={`inline-flex items-center justify-center gap-1 text-xs leading-snug ${
                            theme === "DARK" || theme === "GRADIENT"
                              ? "text-white/80"
                              : "text-slate-600"
                          }`}
                        >
                          <MapPin className="h-3 w-3 shrink-0 opacity-80" />
                          <span>{storeAddress.trim()}</span>
                        </p>
                      )}
                    </div>

                    {showShortCode && (
                      <p
                        className={`mt-3 font-mono text-[10px] ${
                          theme === "DARK" || theme === "GRADIENT"
                            ? "text-white/60"
                            : "text-slate-400"
                        }`}
                      >
                        Code: {selectedQr.shortCode}
                      </p>
                    )}
                  </div>
                </div>

                {!isDemoMode && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5 print:hidden">
                    <label className="block text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      Mobile Scan Host (same Wi-Fi / Tunnel URL)
                    </label>
                    <input
                      type="text"
                      value={scanBaseUrl}
                      onChange={(e) => setScanBaseUrl(e.target.value)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-800 outline-none focus:border-teal-600"
                    />
                    <p className="truncate font-mono text-[10px] text-slate-500">
                      QR encodes: {getShortRedirectUrl(selectedQr)}
                    </p>
                  </div>
                )}

                <div className="space-y-2.5 print:hidden">
                  <button
                    type="button"
                    onClick={downloadBrandedPosterPng}
                    disabled={!pngDataUrl}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-teal-700 disabled:opacity-50"
                  >
                    <Download className="h-4 w-4" />
                    Download Full Branded Standee (PNG)
                  </button>

                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      type="button"
                      onClick={downloadPng}
                      disabled={!pngDataUrl}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Raw QR PNG
                    </button>
                    <button
                      type="button"
                      onClick={downloadSvg}
                      disabled={!svgMarkup}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Raw QR SVG
                    </button>
                  </div>
                </div>

                <a
                  href={getDirectCustomerUrl(selectedQr)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 print:hidden"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  Preview Customer Microsite
                </a>
              </div>
            ) : (
              <div className="py-16 text-center text-sm text-slate-500">
                Select or create a QR code to preview &amp; download.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
