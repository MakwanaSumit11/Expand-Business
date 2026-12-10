"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  MessageCircle,
  Plus,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  SendWhatsappMessageSchema,
  type CreditWalletDto,
  type WhatsappConversationDto,
  type WhatsappMessageDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { CustomerProfileDrawer } from "@/components/customers/CustomerProfileDrawer";
import { apiClient } from "@/lib/api-client";

type CustomerListItem = Awaited<
  ReturnType<typeof apiClient.listCustomers>
>["data"]["items"][number];

interface ReplyTemplate {
  id: string;
  label: string;
  body: string;
  isCustom?: boolean;
}

const CUSTOM_TEMPLATES_STORAGE_KEY = "eb_whatsapp_custom_templates_v1";

const DEFAULT_QUICK_TEMPLATES: ReplyTemplate[] = [
  {
    id: "tpl_points",
    label: "Points Balance",
    body: "Hi {{name}}, you currently have {{points}} loyalty points at {{store}}! Show your phone number on your next visit to redeem.",
  },
  {
    id: "tpl_reward",
    label: "Reward Ready",
    body: "Great news {{name}}! With {{points}} points at {{store}}, you can unlock a reward on your next order.",
  },
  {
    id: "tpl_open",
    label: "We're Open Today",
    body: "Hi {{name}}, yes! {{store}} is open today and ready to serve you. Let us know if you'd like us to reserve anything.",
  },
  {
    id: "tpl_thanks",
    label: "Thank You",
    body: "Thank you for reaching out to {{store}}, {{name}}! Let us know if there's anything else we can help with.",
  },
  {
    id: "tpl_weekend",
    label: "Weekend Offer",
    body: "Hey {{name}}! Drop by {{store}} this weekend and enjoy special bonus loyalty points on your order.",
  },
  {
    id: "tpl_pickup",
    label: "Order Ready",
    body: "Hi {{name}}, your order from {{store}} is ready for pickup! See you soon.",
  },
  {
    id: "tpl_feedback",
    label: "Quick Feedback",
    body: "Hi {{name}}, thanks for visiting {{store}}! We'd love to hear how your experience was today.",
  },
  {
    id: "tpl_vip",
    label: "VIP Special",
    body: "Hi {{name}}, as a valued guest at {{store}}, you have {{points}} pts waiting for you—come claim your perk!",
  },
];

function renderReplyTemplate(
  templateBody: string,
  name: string,
  points: number,
  store: string
): string {
  return templateBody
    .replace(/\{\{\s*name\s*\}\}/gi, name)
    .replace(/\{\{\s*points\s*\}\}/gi, String(points))
    .replace(/\{\{\s*store\s*\}\}/gi, store);
}

function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function WhatsappChatPage() {
  const { merchant } = useAuth();
  const storeName = merchant?.name ?? "our store";

  const [conversations, setConversations] = useState<WhatsappConversationDto[]>(
    []
  );
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [activeConversation, setActiveConversation] =
    useState<WhatsappConversationDto | null>(null);
  const [messages, setMessages] = useState<WhatsappMessageDto[]>([]);
  const [wallets, setWallets] = useState<CreditWalletDto[]>([]);

  const [search, setSearch] = useState("");
  const [composerText, setComposerText] = useState("");
  const [channel, setChannel] = useState<
    "WHATSAPP_UTILITY" | "WHATSAPP_MARKETING"
  >("WHATSAPP_UTILITY");
  const [showTemplates, setShowTemplates] = useState(false);
  const [customTemplates, setCustomTemplates] = useState<ReplyTemplate[]>([]);
  const [creatingTemplate, setCreatingTemplate] = useState(false);
  const [newTplLabel, setNewTplLabel] = useState("");
  const [newTplBody, setNewTplBody] = useState("");

  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [profileCustomerId, setProfileCustomerId] = useState<string | null>(
    null
  );
  const [showNewChat, setShowNewChat] = useState(false);
  const [customersList, setCustomersList] = useState<CustomerListItem[]>([]);
  const [customerSearch, setCustomerSearch] = useState("");
  const [loadingCustomers, setLoadingCustomers] = useState(false);
  const [startingChat, setStartingChat] = useState(false);

  const messagesContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.localStorage.getItem(CUSTOM_TEMPLATES_STORAGE_KEY);
      if (raw) {
        setCustomTemplates(JSON.parse(raw) as ReplyTemplate[]);
      }
    } catch {
      // Ignore invalid JSON
    }
  }, []);

  function saveCustomTemplates(next: ReplyTemplate[]) {
    setCustomTemplates(next);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(
        CUSTOM_TEMPLATES_STORAGE_KEY,
        JSON.stringify(next)
      );
    }
  }

  function handleAddCustomTemplate(e: React.FormEvent) {
    e.preventDefault();
    if (!newTplLabel.trim() || !newTplBody.trim()) return;
    const created: ReplyTemplate = {
      id: `custom_${Date.now()}`,
      label: newTplLabel.trim(),
      body: newTplBody.trim(),
      isCustom: true,
    };
    saveCustomTemplates([...customTemplates, created]);
    setNewTplLabel("");
    setNewTplBody("");
    setCreatingTemplate(false);
  }

  function handleDeleteCustomTemplate(id: string) {
    saveCustomTemplates(customTemplates.filter((t) => t.id !== id));
  }

  function handleExitChat() {
    setSelectedId(null);
    setActiveConversation(null);
    setMessages([]);
    setShowTemplates(false);
    setError(null);
  }

  async function openNewChatPicker() {
    setShowNewChat(true);
    setCustomerSearch("");
    setLoadingCustomers(true);
    try {
      const res = await apiClient.listCustomers({ limit: 50, page: 1 });
      setCustomersList(res.data.items);
    } finally {
      setLoadingCustomers(false);
    }
  }

  async function handleStartChat(customerId: string) {
    setStartingChat(true);
    setError(null);
    try {
      const res = await apiClient.startWhatsappConversation(customerId);
      const conv = res.data;
      setConversations((prev) => {
        const exists = prev.some((c) => c.id === conv.id);
        return exists ? prev : [conv, ...prev];
      });
      setSelectedId(conv.id);
      setShowNewChat(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start conversation."
      );
    } finally {
      setStartingChat(false);
    }
  }

  const loadConversations = useCallback(async () => {
    setLoadingList(true);
    try {
      const [convRes, credRes] = await Promise.all([
        apiClient.listWhatsappConversations(),
        apiClient.getCredits(),
      ]);
      setConversations(convRes.data);
      setWallets(credRes.data.wallets);
      setSelectedId((prev) => prev ?? convRes.data[0]?.id ?? null);
    } finally {
      setLoadingList(false);
    }
  }, []);

  useEffect(() => {
    void loadConversations();
  }, [loadConversations]);

  const loadThread = useCallback(async (id: string) => {
    setLoadingThread(true);
    setError(null);
    try {
      const res = await apiClient.getWhatsappMessages(id);
      setActiveConversation(res.data.conversation);
      setMessages(res.data.messages);
      setConversations((prev) =>
        prev.map((c) => (c.id === id ? { ...c, unreadCount: 0 } : c))
      );
    } finally {
      setLoadingThread(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId) {
      void loadThread(selectedId);
    } else {
      setActiveConversation(null);
      setMessages([]);
    }
  }, [selectedId, loadThread]);

  useEffect(() => {
    const el = messagesContainerRef.current;
    if (el) {
      el.scrollTop = el.scrollHeight;
    }
  }, [messages.length, selectedId]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedId) return;
    setError(null);

    const parsed = SendWhatsappMessageSchema.safeParse({
      body: composerText,
      channel,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a message.");
      return;
    }

    setSending(true);
    try {
      const res = await apiClient.sendWhatsappMessage(selectedId, parsed.data);
      setMessages((prev) => [...prev, res.data.message]);
      setComposerText("");
      setShowTemplates(false);

      setWallets((prev) =>
        prev.map((w) =>
          w.channel === channel
            ? { ...w, balance: res.data.remainingBalance }
            : w
        )
      );
      setConversations((prev) =>
        prev.map((c) =>
          c.id === selectedId
            ? {
                ...c,
                lastMessageAt: res.data.message.createdAt,
                lastMessage: res.data.message,
              }
            : c
        )
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send message.");
    } finally {
      setSending(false);
    }
  }

  const filteredConversations = conversations.filter((c) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      (c.customer.name?.toLowerCase().includes(q) ?? false) ||
      c.customer.phone.toLowerCase().includes(q)
    );
  });

  const channelBalance =
    wallets.find((w) => w.channel === channel)?.balance ?? 0;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">
            Whatsapp Chat
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Two-way customer inbox connected to your store loyalty profile and
            WhatsApp credits.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void openNewChatPicker()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-teal-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-teal-700"
          >
            <Plus className="h-3.5 w-3.5" />
            New Chat
          </button>
          <button
            type="button"
            onClick={() => void loadConversations()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Refresh Inbox
          </button>
        </div>
      </div>

      {showNewChat && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Start New WhatsApp Chat
                </h2>
                <p className="text-[11px] text-slate-500">
                  Uses your approved template automatically for cold outreach.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewChat(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="p-3">
              <div className="relative mb-3">
                <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  placeholder="Search customer by name or phone..."
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
                />
              </div>
              <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-100">
                {loadingCustomers ? (
                  <p className="p-6 text-center text-xs text-slate-400">
                    Loading customers...
                  </p>
                ) : (
                  customersList
                    .filter((cust) => {
                      const q = customerSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        (cust.name?.toLowerCase().includes(q) ?? false) ||
                        cust.phone.toLowerCase().includes(q)
                      );
                    })
                    .map((cust) => (
                      <button
                        key={cust.id}
                        type="button"
                        disabled={startingChat}
                        onClick={() => void handleStartChat(cust.id)}
                        className="flex w-full items-center justify-between px-3 py-2.5 text-left hover:bg-teal-50/60 disabled:opacity-50"
                      >
                        <div>
                          <p className="text-xs font-semibold text-slate-900">
                            {cust.name || cust.phone}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500">
                            {cust.phone}
                          </p>
                        </div>
                        <span className="rounded-md bg-teal-50 px-2 py-1 text-[11px] font-medium text-teal-700">
                          Chat
                        </span>
                      </button>
                    ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Two-Column Inbox */}
      <div className="grid h-[calc(100vh-11rem)] min-h-[520px] max-h-[720px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:grid-cols-12">
        {/* Left: Conversation List */}
        <div className="flex min-h-0 flex-col overflow-hidden border-r border-slate-200 md:col-span-4">
          <div className="shrink-0 border-b border-slate-100 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search customer or phone..."
                className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-xs text-slate-900 outline-none focus:border-teal-600 focus:bg-white"
              />
            </div>
          </div>

          <div className="min-h-0 flex-1 divide-y divide-slate-100 overflow-y-auto">
            {loadingList ? (
              <div className="p-6 text-center text-xs text-slate-400">
                Loading conversations...
              </div>
            ) : filteredConversations.length === 0 ? (
              <div className="p-8 text-center text-xs text-slate-500">
                No conversations yet. Inbound WhatsApp messages appear here
                automatically.
              </div>
            ) : (
              filteredConversations.map((conv) => {
                const isActive = conv.id === selectedId;
                return (
                  <button
                    key={conv.id}
                    type="button"
                    onClick={() => setSelectedId(conv.id)}
                    className={`flex w-full items-start justify-between gap-2 px-4 py-3.5 text-left transition-colors ${
                      isActive ? "bg-teal-50/70" : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {conv.customer.name || conv.customer.phone}
                        </p>
                        <span className="shrink-0 text-[10px] text-slate-400">
                          {formatTime(conv.lastMessageAt)}
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-slate-400">
                        {conv.customer.phone}
                      </p>
                      <p className="mt-1 truncate text-xs text-slate-600">
                        {conv.lastMessage?.body || "No messages yet"}
                      </p>
                    </div>
                    {conv.unreadCount > 0 && (
                      <span className="mt-1 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-teal-600 px-1.5 text-[10px] font-bold text-white">
                        {conv.unreadCount}
                      </span>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Chat Thread */}
        <div className="flex min-h-0 flex-col overflow-hidden bg-[#F5F7F9] md:col-span-8">
          {!activeConversation ? (
            <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
              <MessageCircle className="h-10 w-10 text-teal-600/60" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                Select a conversation to view messages
              </p>
            </div>
          ) : (
            <>
              {/* Thread Header */}
              <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleExitChat}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
                    aria-label="Back to conversations"
                    title="Back"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setProfileCustomerId(activeConversation.customerId)
                    }
                    className="flex min-w-0 items-center gap-3 rounded-xl px-1.5 py-1 text-left transition-colors hover:bg-slate-50"
                    title="View customer profile"
                  >
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                      <User className="h-4 w-4" />
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-900 hover:text-teal-700">
                        {activeConversation.customer.name ||
                          activeConversation.customer.phone}
                      </p>
                      <p className="truncate font-mono text-[11px] text-slate-500">
                        {activeConversation.customer.phone} ·{" "}
                        <span className="font-sans font-medium text-teal-700">
                          {activeConversation.customer.pointsBalance} pts
                        </span>{" "}
                        · {activeConversation.customer.visitCount} visits
                      </p>
                    </div>
                  </button>
                </div>
              </div>

              {/* Messages */}
              <div
                ref={messagesContainerRef}
                className="min-h-0 flex-1 space-y-3 overflow-y-auto p-5"
              >
                {loadingThread ? (
                  <div className="text-center text-xs text-slate-400">
                    Loading thread...
                  </div>
                ) : messages.length === 0 ? (
                  <div className="text-center text-xs text-slate-400">
                    Start the conversation below.
                  </div>
                ) : (
                  messages.map((msg) => {
                    const outbound = msg.direction === "OUTBOUND";
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${
                          outbound ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[75%] rounded-2xl px-4 py-2.5 text-xs leading-relaxed shadow-xs ${
                            outbound
                              ? "rounded-br-none bg-teal-600 text-white"
                              : "rounded-bl-none bg-white text-slate-800"
                          }`}
                        >
                          <p className="whitespace-pre-wrap">{msg.body}</p>
                          <p
                            className={`mt-1 text-right text-[10px] ${
                              outbound ? "text-teal-100" : "text-slate-400"
                            }`}
                          >
                            {formatTime(msg.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Quick-Reply Templates Strip */}
              {showTemplates && (
                <div className="max-h-56 shrink-0 overflow-y-auto border-t border-slate-200 bg-white px-4 py-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Quick-Reply Templates
                    </p>
                    <button
                      type="button"
                      onClick={() => setCreatingTemplate((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-200"
                    >
                      <Plus className="h-3 w-3" />
                      {creatingTemplate ? "Cancel" : "Custom Template"}
                    </button>
                  </div>

                  {creatingTemplate && (
                    <form
                      onSubmit={handleAddCustomTemplate}
                      className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3"
                    >
                      <input
                        type="text"
                        value={newTplLabel}
                        onChange={(e) => setNewTplLabel(e.target.value)}
                        placeholder="Template title (e.g. Festive Discount)"
                        className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 outline-none focus:border-teal-600"
                      />
                      <textarea
                        rows={2}
                        value={newTplBody}
                        onChange={(e) => setNewTplBody(e.target.value)}
                        placeholder="Message body (supports {{name}}, {{points}}, {{store}})"
                        className="w-full rounded-lg border border-slate-300 bg-white p-2 text-xs text-slate-900 outline-none focus:border-teal-600"
                      />
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] text-slate-500">
                          Variables: {"{{name}}"}, {"{{points}}"}, {"{{store}}"}
                        </span>
                        <button
                          type="submit"
                          disabled={!newTplLabel.trim() || !newTplBody.trim()}
                          className="rounded-lg bg-teal-600 px-3 py-1 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                        >
                          Save Template
                        </button>
                      </div>
                    </form>
                  )}

                  <div className="flex flex-wrap gap-2">
                    {[...DEFAULT_QUICK_TEMPLATES, ...customTemplates].map(
                      (tpl) => (
                        <div
                          key={tpl.id}
                          className="inline-flex items-center rounded-lg border border-teal-200 bg-teal-50/60 text-xs font-medium text-teal-800"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setComposerText(
                                renderReplyTemplate(
                                  tpl.body,
                                  activeConversation.customer.name || "there",
                                  activeConversation.customer.pointsBalance,
                                  storeName
                                )
                              );
                              setShowTemplates(false);
                            }}
                            className="px-2.5 py-1 hover:bg-teal-100 rounded-l-lg"
                          >
                            {tpl.label}
                          </button>
                          {tpl.isCustom && (
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomTemplate(tpl.id)}
                              className="border-l border-teal-200 px-1.5 py-1 text-teal-700 hover:bg-rose-50 hover:text-rose-600 rounded-r-lg"
                              title="Delete custom template"
                            >
                              <Trash2 className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="shrink-0 space-y-2 border-t border-slate-200 bg-white p-3.5"
              >
                {error && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
                    {error}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTemplates((v) => !v)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100"
                    >
                      <Sparkles className="h-3 w-3 text-teal-600" />
                      Templates
                    </button>
                    <select
                      value={channel}
                      onChange={(e) =>
                        setChannel(
                          e.target.value as
                            | "WHATSAPP_UTILITY"
                            | "WHATSAPP_MARKETING"
                        )
                      }
                      className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700"
                    >
                      <option value="WHATSAPP_UTILITY">
                        WhatsApp Utility
                      </option>
                      <option value="WHATSAPP_MARKETING">
                        WhatsApp Marketing
                      </option>
                    </select>
                  </div>

                  <span>
                    1 credit/msg · Balance:{" "}
                    <strong className="text-slate-800">{channelBalance}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={composerText}
                    onChange={(e) => setComposerText(e.target.value)}
                    placeholder="Type your reply..."
                    className="flex-1 rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-teal-600"
                  />
                  <button
                    type="submit"
                    disabled={sending || !composerText.trim()}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-teal-700 disabled:opacity-50"
                  >
                    <Send className="h-3.5 w-3.5" />
                    {sending ? "Sending..." : "Send"}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>

      <CustomerProfileDrawer
        customerId={profileCustomerId}
        currency={merchant?.currency ?? "INR"}
        onClose={() => setProfileCustomerId(null)}
        onCustomerUpdated={(updated) => {
          setActiveConversation((prev) =>
            prev && prev.customerId === updated.id
              ? {
                  ...prev,
                  customer: {
                    ...prev.customer,
                    pointsBalance: updated.pointsBalance,
                    visitCount: updated.visitCount,
                  },
                }
              : prev
          );
          setConversations((prev) =>
            prev.map((c) =>
              c.customerId === updated.id
                ? {
                    ...c,
                    customer: {
                      ...c.customer,
                      pointsBalance: updated.pointsBalance,
                      visitCount: updated.visitCount,
                    },
                  }
                : c
            )
          );
        }}
      />
    </div>
  );
}
