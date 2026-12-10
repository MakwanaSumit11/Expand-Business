"use client";

import { useCallback, useEffect, useState } from "react";
import QRCode from "qrcode";
import {
  Check,
  Copy,
  Download,
  ExternalLink,
  Plus,
  QrCode,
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

const PURPOSE_META: Record<
  QrPurposeDto,
  { label: string; badgeClass: string; pathSuffix: string }
> = {
  LOYALTY_CHECKIN: {
    label: "Loyalty Check-in",
    badgeClass: "bg-teal-50 text-teal-700 border-teal-200",
    pathSuffix: "",
  },
  FEEDBACK: {
    label: "Customer Feedback",
    badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
    pathSuffix: "/feedback",
  },
  REFERRAL: {
    label: "Referral Share",
    badgeClass: "bg-violet-50 text-violet-700 border-violet-200",
    pathSuffix: "/refer",
  },
};

export default function QrCodePage() {
  const { merchant } = useAuth();
  const storeSlug = merchant?.slug ?? "my-store";
  const primaryColor = merchant?.primaryColor || "#0D9488";

  const [qrList, setQrList] = useState<QrCodeDto[]>([]);
  const [selectedQr, setSelectedQr] = useState<QrCodeDto | null>(null);
  const [svgMarkup, setSvgMarkup] = useState<string>("");
  const [pngDataUrl, setPngDataUrl] = useState<string>("");
  const [scanBaseUrl, setScanBaseUrl] = useState<string>(API_BASE_URL);
  const [isDemoMode, setIsDemoMode] = useState(false);

  const [label, setLabel] = useState("");
  const [purpose, setPurpose] = useState<QrPurposeDto>("LOYALTY_CHECKIN");
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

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
          color: { dark: "#0F172A", light: "#FFFFFF" },
        }),
        QRCode.toDataURL(target, {
          width: 640,
          margin: 2,
          color: { dark: "#0F172A", light: "#FFFFFF" },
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
  }, [selectedQr, isDemoMode, getDirectCustomerUrl, getShortRedirectUrl]);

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

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">QR Code</h1>
        <p className="mt-1 text-sm text-slate-600">
          Generate branded table tents and counter QR codes for customer
          check-in, feedback, and referrals.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Create Form + QR Table */}
        <div className="space-y-6 lg:col-span-7">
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

            <div className="grid gap-3 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Location / Label
                </label>
                <input
                  type="text"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                  placeholder="e.g. Billing Counter 1"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="mb-1 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Purpose
                </label>
                <select
                  value={purpose}
                  onChange={(e) => setPurpose(e.target.value as QrPurposeDto)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600"
                >
                  <option value="LOYALTY_CHECKIN">Loyalty Check-in</option>
                  <option value="FEEDBACK">Feedback</option>
                  <option value="REFERRAL">Referral</option>
                </select>
              </div>

              <div className="flex items-end sm:col-span-3">
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-4 py-2 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  <Plus className="h-4 w-4" />
                  {creating ? "Creating..." : "Create"}
                </button>
              </div>
            </div>
          </form>

          {/* Table */}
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
              <div className="p-8 text-center text-xs text-slate-500">
                No QR codes yet. Create your first counter QR above.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {qrList.map((qr) => {
                  const meta = PURPOSE_META[qr.purpose];
                  const isSelected = selectedQr?.id === qr.id;
                  const directUrl = getDirectCustomerUrl(qr);
                  return (
                    <div
                      key={qr.id}
                      onClick={() => setSelectedQr(qr)}
                      className={`flex cursor-pointer flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors ${
                        isSelected ? "bg-teal-50/50" : "hover:bg-slate-50"
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {qr.label}
                          </p>
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                          >
                            {meta.label}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate font-mono text-[11px] text-slate-500">
                          {getShortRedirectUrl(qr)}
                        </p>
                      </div>

                      <div
                        className="flex items-center gap-3"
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

        {/* Right: Live Printable Card Preview */}
        <div className="lg:col-span-5">
          <div className="sticky top-20 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            {selectedQr ? (
              <div className="space-y-5">
                <div className="flex items-center justify-between">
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
                <div className="mx-auto max-w-[300px] overflow-hidden rounded-2xl border border-slate-200 bg-white text-center shadow-md">
                  <div
                    className="px-5 py-4 text-white"
                    style={{ backgroundColor: primaryColor }}
                  >
                    <p className="text-sm font-bold">
                      {merchant?.name || "Expand Business Store"}
                    </p>
                    <p className="mt-0.5 text-[11px] text-white/85">
                      Scan to{" "}
                      {selectedQr.purpose === "FEEDBACK"
                        ? "share quick feedback"
                        : selectedQr.purpose === "REFERRAL"
                          ? "refer friends & earn"
                          : "check in & claim rewards"}
                    </p>
                  </div>

                  <div className="flex flex-col items-center p-5">
                    {svgMarkup ? (
                      <div
                        className="h-48 w-48 rounded-xl border border-slate-100 bg-white p-2 [&>svg]:h-full [&>svg]:w-full"
                        dangerouslySetInnerHTML={{ __html: svgMarkup }}
                      />
                    ) : (
                      <div className="h-48 w-48 animate-pulse rounded-xl bg-slate-100" />
                    )}
                    <p className="mt-3 font-mono text-[11px] text-slate-400">
                      Code: {selectedQr.shortCode}
                    </p>
                  </div>
                </div>

                {!isDemoMode && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-1.5">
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

                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={downloadPng}
                    disabled={!pngDataUrl}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download PNG
                  </button>
                  <button
                    type="button"
                    onClick={downloadSvg}
                    disabled={!svgMarkup}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Download SVG
                  </button>
                </div>

                <a
                  href={getDirectCustomerUrl(selectedQr)}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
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
