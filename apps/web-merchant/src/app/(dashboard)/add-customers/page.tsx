"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Gift,
  KeyRound,
  Receipt,
  Upload,
  UserPlus,
  Webhook,
} from "lucide-react";
import {
  CreateCustomerSchema,
  CsvCustomerRowSchema,
  RecordOrderSchema,
  type CsvCustomerRowInput,
  type CsvImportResultDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { RedeemRewardModal } from "@/components/loyalty/RedeemRewardModal";
import { API_BASE_URL, apiClient } from "@/lib/api-client";

type TabKey = "manual" | "csv" | "pos";

interface ParsedPreviewRow {
  rowNumber: number;
  raw: CsvCustomerRowInput;
  isValid: boolean;
  error?: string;
}

function splitCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      result.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function parseCsvText(text: string): ParsedPreviewRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) return [];

  const firstCols = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const hasHeader =
    firstCols.includes("phone") ||
    firstCols.includes("mobile") ||
    firstCols.includes("name");

  const headers = hasHeader
    ? firstCols
    : ["phone", "name", "email", "birthday", "tags"];
  const dataLines = hasHeader ? lines.slice(1) : lines;

  const idxOf = (names: string[]) =>
    headers.findIndex((h) => names.includes(h));

  const phoneIdx = idxOf(["phone", "mobile", "phone_number"]);
  const nameIdx = idxOf(["name", "customer_name", "full_name"]);
  const emailIdx = idxOf(["email", "email_address"]);
  const birthdayIdx = idxOf(["birthday", "dob"]);
  const tagsIdx = idxOf(["tags", "tag"]);

  return dataLines.map((line, idx) => {
    const cols = splitCsvLine(line);
    const phone = (phoneIdx >= 0 ? cols[phoneIdx] : cols[0]) ?? "";
    const name = nameIdx >= 0 ? cols[nameIdx] : cols[1];
    const email = emailIdx >= 0 ? cols[emailIdx] : cols[2];
    const birthday = birthdayIdx >= 0 ? cols[birthdayIdx] : undefined;
    const rawTags = tagsIdx >= 0 ? cols[tagsIdx] : undefined;
    const tags = rawTags
      ? rawTags
          .split(/[;|]/)
          .map((t) => t.trim())
          .filter(Boolean)
      : undefined;

    const raw: CsvCustomerRowInput = {
      phone,
      name: name || undefined,
      email: email || undefined,
      birthday: birthday || undefined,
      tags,
    };

    const parsed = CsvCustomerRowSchema.safeParse(raw);
    return {
      rowNumber: idx + 1,
      raw,
      isValid: parsed.success,
      error: parsed.success ? undefined : parsed.error.issues[0]?.message,
    };
  });
}

export default function AddCustomersPage() {
  const { merchant } = useAuth();
  const [activeTab, setActiveTab] = useState<TabKey>("manual");

  // Manual entry state
  const [entryMode, setEntryMode] = useState<"bill" | "customer">("bill");
  const [phone, setPhone] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [email, setEmail] = useState("");
  const [amount, setAmount] = useState("");
  const [externalPosId, setExternalPosId] = useState("");
  const [tagsText, setTagsText] = useState("");
  const [manualSubmitting, setManualSubmitting] = useState(false);
  const [manualFeedback, setManualFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // CSV state
  const [previewRows, setPreviewRows] = useState<ParsedPreviewRow[]>([]);
  const [csvFileName, setCsvFileName] = useState<string | null>(null);
  const [csvImporting, setCsvImporting] = useState(false);
  const [csvResult, setCsvResult] = useState<CsvImportResultDto | null>(null);
  const [csvError, setCsvError] = useState<string | null>(null);

  // POS webhook state
  const [showKey, setShowKey] = useState(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [posTesting, setPosTesting] = useState(false);
  const [posTestResult, setPosTestResult] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [redeemOpen, setRedeemOpen] = useState(false);

  const posApiKey = merchant?.posApiKey ?? "eb_pos_key_pending";
  const webhookUrl = `${API_BASE_URL}/api/v1/webhooks/pos`;
  const samplePayload = JSON.stringify(
    {
      externalPosId: "POS-INV-1042",
      phone: "+919876543210",
      customerName: "Priya Sharma",
      amount: 650,
      orderedAt: new Date().toISOString(),
    },
    null,
    2
  );

  async function copyText(key: string, text: string) {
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
      setCopiedField(key);
      setTimeout(() => setCopiedField(null), 2000);
    }
  }

  async function handleSendTestPosWebhook() {
    setPosTestResult(null);
    setPosTesting(true);
    try {
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-pos-api-key": posApiKey,
        },
        body: JSON.stringify({
          externalPosId: `POS-TEST-${Date.now()}`,
          phone: "+919876543210",
          customerName: "POS Test Guest",
          amount: 750,
          orderedAt: new Date().toISOString(),
        }),
      });
      const data = (await res.json()) as {
        error?: string;
        loyaltyEarned?: { pointsDelta?: number; cashbackDelta?: number } | null;
      };
      if (!res.ok) {
        throw new Error(data.error || `Request failed (${res.status})`);
      }
      const pts = data.loyaltyEarned?.pointsDelta ?? 0;
      const cb = data.loyaltyEarned?.cashbackDelta ?? 0;
      setPosTestResult({
        type: "success",
        text: `Test POS bill (750) ingested!${
          pts > 0 ? ` +${pts} pts credited.` : cb > 0 ? ` +${cb} cashback credited.` : ""
        } Check Customer Insights.`,
      });
    } catch (err) {
      setPosTestResult({
        type: "error",
        text: err instanceof Error ? err.message : "Failed to send test POS bill.",
      });
    } finally {
      setPosTesting(false);
    }
  }

  async function handleManualSubmit(e: React.FormEvent) {
    e.preventDefault();
    setManualFeedback(null);

    if (entryMode === "bill") {
      const numericAmount = Number(amount);
      const parsed = RecordOrderSchema.safeParse({
        phone,
        customerName: customerName.trim() || undefined,
        amount: Number.isFinite(numericAmount) ? numericAmount : -1,
        externalPosId: externalPosId.trim() || undefined,
        source: "MANUAL",
      });

      if (!parsed.success) {
        setManualFeedback({
          type: "error",
          text: parsed.error.issues[0]?.message ?? "Check phone and bill amount.",
        });
        return;
      }

      setManualSubmitting(true);
      try {
        const res = await apiClient.recordOrder(parsed.data);
        setManualFeedback({
          type: "success",
          text: `Recorded ${merchant?.currency ?? "INR"} ${parsed.data.amount} bill for ${
            res.data.customer.name || res.data.customer.phone
          }.`,
        });
        setPhone("");
        setCustomerName("");
        setAmount("");
        setExternalPosId("");
      } catch (err) {
        setManualFeedback({
          type: "error",
          text: err instanceof Error ? err.message : "Could not record bill.",
        });
      } finally {
        setManualSubmitting(false);
      }
      return;
    }

    const tags = tagsText
      .split(",")
      .map((t) => t.trim())
      .filter(Boolean);

    const parsed = CreateCustomerSchema.safeParse({
      phone: phone.trim(),
      name: customerName.trim() || undefined,
      email: email.trim() || undefined,
      tags: tags.length ? tags : undefined,
    });
    if (!parsed.success) {
      setManualFeedback({
        type: "error",
        text: parsed.error.issues[0]?.message ?? "Check customer details.",
      });
      return;
    }

    setManualSubmitting(true);
    try {
      const res = await apiClient.createCustomer(parsed.data);
      setManualFeedback({
        type: "success",
        text: `Saved customer ${res.data.name || res.data.phone}.`,
      });
      setPhone("");
      setCustomerName("");
      setEmail("");
      setTagsText("");
    } catch (err) {
      setManualFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Could not create customer.",
      });
    } finally {
      setManualSubmitting(false);
    }
  }

  function handleCsvFile(file: File | undefined) {
    if (!file) return;
    setCsvError(null);
    setCsvResult(null);
    setCsvFileName(file.name);

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === "string" ? reader.result : "";
      const rows = parseCsvText(text);
      if (rows.length === 0) {
        setCsvError("No customer rows found in this CSV.");
      }
      setPreviewRows(rows);
    };
    reader.readAsText(file);
  }

  function downloadSampleCsv() {
    const csv = [
      "phone,name,email,tags",
      "+919876543210,Priya Sharma,priya@example.com,VIP;Regular",
      "+919820112233,Rohan Verma,rohan@example.com,Weekend",
    ].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "expand-business-customers-sample.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  async function handleImportValidRows() {
    const validRows = previewRows.filter((r) => r.isValid).map((r) => r.raw);
    if (validRows.length === 0) {
      setCsvError("No valid rows available to import.");
      return;
    }

    setCsvImporting(true);
    setCsvError(null);
    try {
      const res = await apiClient.importCustomersCsv({ rows: validRows });
      setCsvResult(res.data);
    } catch (err) {
      setCsvError(err instanceof Error ? err.message : "CSV import failed.");
    } finally {
      setCsvImporting(false);
    }
  }

  const validCsvCount = previewRows.filter((r) => r.isValid).length;
  const invalidCsvCount = previewRows.length - validCsvCount;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Add customers
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Capture customers manually at billing, bulk-import CSV lists, or
            connect your own POS via webhook.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRedeemOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-teal-600 bg-white px-3.5 py-2 text-xs font-semibold text-teal-700 hover:bg-teal-50"
          >
            <Gift className="h-3.5 w-3.5" />
            Redeem Reward
          </button>
          <Link
            href="/customer-insights"
            className="rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            View Customer Directory →
          </Link>
        </div>
      </div>

      {/* Mode Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        <button
          type="button"
          onClick={() => setActiveTab("manual")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "manual"
              ? "bg-teal-600 text-white"
              : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Receipt className="h-4 w-4" />
          Quick Bill &amp; Customer
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("csv")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "csv"
              ? "bg-teal-600 text-white"
              : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <FileSpreadsheet className="h-4 w-4" />
          CSV Bulk Import
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("pos")}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            activeTab === "pos"
              ? "bg-teal-600 text-white"
              : "bg-white text-slate-600 hover:bg-slate-100"
          }`}
        >
          <Webhook className="h-4 w-4" />
          Connect Your POS
        </button>
      </div>

      {/* Tab 1: Manual Entry */}
      {activeTab === "manual" && (
        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="inline-flex rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setEntryMode("bill");
                  setManualFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  entryMode === "bill"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <Receipt className="h-3.5 w-3.5 text-teal-600" />
                Record Customer + Bill
              </button>
              <button
                type="button"
                onClick={() => {
                  setEntryMode("customer");
                  setManualFeedback(null);
                }}
                className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  entryMode === "customer"
                    ? "bg-white text-slate-900 shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                }`}
              >
                <UserPlus className="h-3.5 w-3.5 text-teal-600" />
                Add Customer Only
              </button>
            </div>
            <span className="text-xs text-slate-500">
              Automatically creates or updates customer by phone number
            </span>
          </div>

          {manualFeedback && (
            <div
              className={`mb-5 flex items-center justify-between gap-2 rounded-lg border px-4 py-3 text-sm ${
                manualFeedback.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              <div className="flex items-center gap-2">
                {manualFeedback.type === "success" ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                ) : (
                  <AlertCircle className="h-4 w-4 shrink-0" />
                )}
                <span>{manualFeedback.text}</span>
              </div>
              {manualFeedback.type === "success" && (
                <Link
                  href="/customer-insights"
                  className="text-xs font-semibold underline"
                >
                  Open Insights
                </Link>
              )}
            </div>
          )}

          <form onSubmit={handleManualSubmit} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                  Customer Name
                </label>
                <input
                  type="text"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Priya Sharma"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                />
              </div>
            </div>

            {entryMode === "bill" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Bill Amount ({merchant?.currency ?? "INR"}) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={amount}
                    onChange={(e) => setAmount(e.target.value)}
                    placeholder="550"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Bill / Receipt ID (Optional)
                  </label>
                  <input
                    type="text"
                    value={externalPosId}
                    onChange={(e) => setExternalPosId(e.target.value)}
                    placeholder="INV-2045"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Email (Optional)
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="priya@example.com"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Tags (comma separated)
                  </label>
                  <input
                    type="text"
                    value={tagsText}
                    onChange={(e) => setTagsText(e.target.value)}
                    placeholder="VIP, Coffee Lover"
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100"
                  />
                </div>
              </div>
            )}

            <div className="pt-2">
              <button
                type="submit"
                disabled={manualSubmitting}
                className="inline-flex items-center gap-2 rounded-lg bg-teal-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
              >
                {manualSubmitting
                  ? "Saving..."
                  : entryMode === "bill"
                    ? "Save Bill & Credit Loyalty"
                    : "Save Customer"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Tab 2: CSV Upload & Previewer */}
      {activeTab === "csv" && (
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Upload Customer CSV
              </h2>
              <p className="text-xs text-slate-500">
                Columns supported: <code>phone</code>, <code>name</code>,{" "}
                <code>email</code>, <code>birthday</code>, <code>tags</code>{" "}
                (semicolon-separated)
              </p>
            </div>
            <button
              type="button"
              onClick={downloadSampleCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5" />
              Sample CSV
            </button>
          </div>

          <label className="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 px-6 py-8 text-center transition-colors hover:border-teal-500 hover:bg-teal-50/30">
            <Upload className="mb-2 h-6 w-6 text-teal-600" />
            <span className="text-sm font-medium text-slate-800">
              {csvFileName ? `Selected: ${csvFileName}` : "Click to select a .csv file"}
            </span>
            <span className="mt-1 text-xs text-slate-500">
              Preview rows and validate phone numbers before importing
            </span>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => handleCsvFile(e.target.files?.[0])}
              className="hidden"
            />
          </label>

          {csvError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {csvError}
            </div>
          )}

          {csvResult && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                <span>
                  Imported <strong>{csvResult.importedCount}</strong> new, updated{" "}
                  <strong>{csvResult.updatedCount}</strong>, skipped{" "}
                  <strong>{csvResult.skippedCount}</strong>.
                </span>
              </div>
              <Link
                href="/customer-insights"
                className="text-xs font-semibold underline"
              >
                View Directory
              </Link>
            </div>
          )}

          {previewRows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs font-medium">
                  <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-emerald-800">
                    {validCsvCount} Valid
                  </span>
                  {invalidCsvCount > 0 && (
                    <span className="rounded-full bg-rose-100 px-2.5 py-1 text-rose-800">
                      {invalidCsvCount} Invalid (will be skipped)
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  disabled={csvImporting || validCsvCount === 0}
                  onClick={handleImportValidRows}
                  className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
                >
                  {csvImporting
                    ? "Importing..."
                    : `Import ${validCsvCount} Valid Customer${validCsvCount === 1 ? "" : "s"}`}
                </button>
              </div>

              <div className="max-h-72 overflow-auto rounded-lg border border-slate-200">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2 font-semibold">#</th>
                      <th className="px-3 py-2 font-semibold">Phone</th>
                      <th className="px-3 py-2 font-semibold">Name</th>
                      <th className="px-3 py-2 font-semibold">Email</th>
                      <th className="px-3 py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.slice(0, 50).map((row) => (
                      <tr key={row.rowNumber} className="bg-white">
                        <td className="px-3 py-2 text-slate-400">
                          {row.rowNumber}
                        </td>
                        <td className="px-3 py-2 font-mono text-slate-800">
                          {row.raw.phone || "—"}
                        </td>
                        <td className="px-3 py-2 text-slate-700">
                          {row.raw.name || "—"}
                        </td>
                        <td className="px-3 py-2 text-slate-600">
                          {row.raw.email || "—"}
                        </td>
                        <td className="px-3 py-2">
                          {row.isValid ? (
                            <span className="font-medium text-emerald-700">
                              Ready
                            </span>
                          ) : (
                            <span className="font-medium text-rose-600">
                              {row.error}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: Connect Your POS */}
      {activeTab === "pos" && (
        <div className="space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                POS Webhook Credentials
              </h2>
              <p className="text-xs text-slate-600">
                Send completed bills from your own POS system to automatically
                create customers, log orders, and award loyalty points.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Webhook Endpoint (POST)
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <code className="truncate font-mono text-xs text-slate-800">
                  {webhookUrl}
                </code>
                <button
                  type="button"
                  onClick={() => void copyText("url", webhookUrl)}
                  className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                >
                  {copiedField === "url" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  {copiedField === "url" ? "Copied" : "Copy"}
                </button>
              </div>
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                POS API Key (Header: x-pos-api-key)
              </p>
              <div className="mt-2 flex items-center justify-between gap-2">
                <code className="truncate font-mono text-xs text-slate-800">
                  {showKey
                    ? posApiKey
                    : `${posApiKey.slice(0, 10)}••••••••••••`}
                </code>
                <div className="flex shrink-0 items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setShowKey((prev) => !prev)}
                    className="rounded border border-slate-300 bg-white p-1 text-slate-600 hover:bg-slate-50"
                    title={showKey ? "Hide key" : "Reveal key"}
                  >
                    {showKey ? (
                      <EyeOff className="h-3.5 w-3.5" />
                    ) : (
                      <Eye className="h-3.5 w-3.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => void copyText("key", posApiKey)}
                    className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    {copiedField === "key" ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copiedField === "key" ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-900 p-4 text-slate-100">
            <div className="mb-2 flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300">
                Sample POS Webhook JSON Payload
              </span>
              <button
                type="button"
                onClick={() => void copyText("payload", samplePayload)}
                className="inline-flex items-center gap-1 rounded bg-slate-800 px-2.5 py-1 text-xs text-slate-200 hover:bg-slate-700"
              >
                {copiedField === "payload" ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3" />
                )}
                {copiedField === "payload" ? "Copied" : "Copy JSON"}
              </button>
            </div>
            <pre className="overflow-x-auto font-mono text-xs leading-relaxed text-teal-300">
              {samplePayload}
            </pre>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4">
            <div>
              <p className="text-sm font-semibold text-slate-900">
                Test Live POS Webhook
              </p>
              <p className="text-xs text-slate-500">
                Simulate a POS bill using your auto-generated{" "}
                <code>x-pos-api-key</code> above—no external POS hardware needed.
              </p>
            </div>
            <button
              type="button"
              disabled={posTesting}
              onClick={() => void handleSendTestPosWebhook()}
              className="rounded-lg bg-teal-600 px-4 py-2 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-60"
            >
              {posTesting ? "Sending..." : "Send Test POS Bill (₹750)"}
            </button>
          </div>

          {posTestResult && (
            <div
              className={`rounded-lg border px-4 py-3 text-xs font-medium ${
                posTestResult.type === "success"
                  ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border-rose-200 bg-rose-50 text-rose-700"
              }`}
            >
              {posTestResult.text}
            </div>
          )}
        </div>
      )}

      <RedeemRewardModal
        open={redeemOpen}
        onClose={() => setRedeemOpen(false)}
        currency={merchant?.currency ?? "INR"}
      />
    </div>
  );
}
