"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  MessageCircle,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  User,
} from "lucide-react";
import {
  SendWhatsappMessageSchema,
  type CreditWalletDto,
  type WhatsappConversationDto,
  type WhatsappMessageDto,
} from "@business-expand/shared";
import { useAuth } from "@/components/auth/AuthProvider";
import { apiClient } from "@/lib/api-client";

const QUICK_REPLY_TEMPLATES = [
  {
    label: "Points Balance",
    build: (name: string, points: number, store: string) =>
      `Hi ${name}, you currently have ${points} loyalty points at ${store}! Show your phone number on your next visit to redeem.`,
  },
  {
    label: "Reward Ready",
    build: (name: string, points: number, store: string) =>
      `Great news ${name}! With ${points} points at ${store}, you can unlock a reward on your next order.`,
  },
  {
    label: "We're Open Today",
    build: (name: string, _points: number, store: string) =>
      `Hi ${name}, yes! ${store} is open today and ready to serve you. Let us know if you'd like us to reserve anything.`,
  },
  {
    label: "Thank You",
    build: (name: string, _points: number, store: string) =>
      `Thank you for reaching out to ${store}, ${name}! Let us know if there's anything else we can help with.`,
  },
];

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

  const [loadingList, setLoadingList] = useState(true);
  const [loadingThread, setLoadingThread] = useState(false);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement>(null);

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
    threadEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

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

        <button
          type="button"
          onClick={() => void loadConversations()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Inbox
        </button>
      </div>

      {/* Two-Column Inbox */}
      <div className="grid h-[640px] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs md:grid-cols-12">
        {/* Left: Conversation List */}
        <div className="flex flex-col border-r border-slate-200 md:col-span-4">
          <div className="border-b border-slate-100 p-3">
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

          <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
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
        <div className="flex flex-col bg-[#F5F7F9] md:col-span-8">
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
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-50 text-teal-700">
                    <User className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {activeConversation.customer.name ||
                        activeConversation.customer.phone}
                    </p>
                    <p className="font-mono text-[11px] text-slate-500">
                      {activeConversation.customer.phone} ·{" "}
                      <span className="font-sans font-medium text-teal-700">
                        {activeConversation.customer.pointsBalance} pts
                      </span>{" "}
                      · {activeConversation.customer.visitCount} visits
                    </p>
                  </div>
                </div>

                <Link
                  href="/customer-insights"
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Customer Profile
                </Link>
              </div>

              {/* Messages */}
              <div className="flex-1 space-y-3 overflow-y-auto p-5">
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
                <div ref={threadEndRef} />
              </div>

              {/* Quick-Reply Templates Strip */}
              {showTemplates && (
                <div className="border-t border-slate-200 bg-white px-4 py-2.5">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Quick-Reply Templates
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {QUICK_REPLY_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => {
                          setComposerText(
                            tpl.build(
                              activeConversation.customer.name || "there",
                              activeConversation.customer.pointsBalance,
                              storeName
                            )
                          );
                          setShowTemplates(false);
                        }}
                        className="rounded-lg border border-teal-200 bg-teal-50/60 px-2.5 py-1 text-xs font-medium text-teal-800 hover:bg-teal-100"
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Composer */}
              <form
                onSubmit={handleSend}
                className="border-t border-slate-200 bg-white p-3.5 space-y-2"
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
    </div>
  );
}
