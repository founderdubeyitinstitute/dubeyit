"use client";

import React, { useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  MessageSquare,
  X,
  Send,
  Sparkles,
  ExternalLink,
  UserCheck,
  Loader2,
  CheckCircle2,
  PhoneCall,
} from "lucide-react";
import { BUSINESS } from "@/config/business";
import { useToast } from "@/components/ui/toast";
import { trackEvent } from "@/lib/analytics";
import { getStoredReferralCode } from "@/components/providers/referral-tracker";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

interface ChatMessage {
  id: string;
  sender: "bot" | "user";
  text: string;
  confident?: boolean;
  actionLinks?: { label: string; href: string }[];
}

function renderFormattedText(text: string) {
  return text.split("\n").map((line, i) => {
    const parts = line.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
    return (
      <p key={i} className={i > 0 ? "mt-1" : ""}>
        {parts.map((part, idx) => {
          if (part.startsWith("**") && part.endsWith("**")) {
            return (
              <strong key={idx} className="font-semibold">
                {part.slice(2, -2)}
              </strong>
            );
          }
          if (part.startsWith("`") && part.endsWith("`")) {
            return (
              <code key={idx} className="rounded bg-black/10 px-1 py-0.5 font-mono text-[11px]">
                {part.slice(1, -1)}
              </code>
            );
          }
          return <React.Fragment key={idx}>{part}</React.Fragment>;
        })}
      </p>
    );
  });
}

export function SmartChatbot() {
  const pathname = usePathname();
  const { toast } = useToast();
  const endRef = useRef<HTMLDivElement | null>(null);

  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [handoffOpen, setHandoffOpen] = useState(false);
  const [handoffSubmitted, setHandoffSubmitted] = useState(false);
  const [handoffForm, setHandoffForm] = useState({ name: "", email: "", phone: "" });
  const [suggestions, setSuggestions] = useState<string[]>([
    "What courses & fees do you offer?",
    "Tell me about Hardware Kits",
    "How does the Referral Program work?",
    "Location & Contact details",
  ]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "bot",
      text: "Hi! I'm the **Dubey IT Assistant**. Ask me about courses, standard fees, hardware kits, IT services, college workshops, or referrals. Need personal help? I can connect you directly to **Vikas sir** with our chat summary!",
      confident: true,
    },
  ]);

  const conversationSummary = useMemo(() => {
    const refCode = getStoredReferralCode();
    const lines = [
      `Page: ${pathname}`,
      ...(refCode ? [`Referral Code: ${refCode}`] : []),
      "--- Chat Summary ---",
      ...messages
        .filter((m) => m.id !== "welcome")
        .map((m) => `${m.sender === "user" ? "Visitor" : "Bot"}: ${m.text.replace(/\n/g, " | ").slice(0, 220)}`),
    ];
    return lines.join("\n").slice(0, 2400);
  }, [messages, pathname]);

  async function sendMessage(text: string) {
    const trimmed = text.trim();
    if (!trimmed || loading) return;

    if (trimmed.toLowerCase().includes("connect with vikas")) {
      setHandoffOpen(true);
      return;
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      sender: "user",
      text: trimmed,
    };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setLoading(true);
    setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 60);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: trimmed }),
      });
      const data = await res.json();
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: data.reply || "Let me connect you with Vikas sir directly.",
          confident: data.confident !== false,
          actionLinks: Array.isArray(data.actionLinks) ? data.actionLinks : [],
        },
      ]);
      if (Array.isArray(data.suggestions) && data.suggestions.length > 0) {
        setSuggestions(data.suggestions);
      }
      if (data.confident === false) {
        setHandoffOpen(true);
      }
    } catch {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          sender: "bot",
          text: "I couldn't reach the assistant server right now. Connect directly with Vikas sir below with your conversation summary.",
          confident: false,
        },
      ]);
      setHandoffOpen(true);
    } finally {
      setLoading(false);
      setTimeout(() => endRef.current?.scrollIntoView({ behavior: "smooth" }), 80);
    }
  }

  async function submitDirectHandoff(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await fetch("/api/inquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "chatbot",
          name: handoffForm.name,
          email: handoffForm.email,
          phone: handoffForm.phone,
          subject: `Chatbot Handoff (${pathname})`,
          message: conversationSummary,
          referralCode: getStoredReferralCode(),
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        toast({ title: "Check your details", description: d.error, kind: "error" });
        return;
      }
      trackEvent("chatbot_handoff", { channel: "in_app_form", page: pathname });
      setHandoffSubmitted(true);
      toast({
        title: "Sent to Vikas Ashok Dubey!",
        description: "Your chat summary was delivered. Expect a quick WhatsApp / call reply.",
        kind: "success",
      });
    } catch {
      toast({ title: "Could not send request", kind: "error" });
    }
  }

  const whatsappHandoffUrl = BUSINESS.whatsappUrl(
    `Hi Vikas sir, I was chatting with the Dubey IT Assistant and would like to connect directly.\n\n${conversationSummary}`
  );

  // Keep /portal/* dashboards super clean — hide only on admin CMS screens if desired; keeping subtle everywhere
  return (
    <div className="fixed bottom-5 right-5 z-40">
      <AnimatePresence>
        {open ? (
          <motion.div
            initial={{ opacity: 0, y: 18, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.95 }}
            transition={{ duration: 0.2 }}
            className="mb-3 flex h-[540px] max-h-[82vh] w-[360px] max-w-[calc(100vw-2.5rem)] flex-col overflow-hidden rounded-2xl border border-slate-700/80 bg-white shadow-2xl"
          >
            {/* Header */}
            <div className="flex items-center justify-between bg-navy-950 px-4 py-3 text-white">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-cyan-400">
                  <Sparkles className="h-4 w-4 text-white" />
                </div>
                <div>
                  <p className="text-sm font-bold leading-tight">Dubey IT Assistant</p>
                  <p className="text-[10px] text-emerald-300 inline-flex items-center gap-1">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" /> Instant answers · Direct handoff
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close chat"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto bg-slate-50 p-3.5 space-y-3">
              {messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.sender === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed shadow-sm ${
                      m.sender === "user"
                        ? "bg-indigo-600 text-white rounded-br-sm"
                        : "bg-white border border-slate-200 text-slate-800 rounded-bl-sm"
                    }`}
                  >
                    {renderFormattedText(m.text)}
                    {m.actionLinks && m.actionLinks.length > 0 ? (
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {m.actionLinks.map((link) => (
                          <Link
                            key={link.href}
                            href={link.href}
                            onClick={() => setOpen(false)}
                            className="inline-flex items-center gap-1 rounded-md bg-indigo-50 px-2 py-1 text-[10px] font-semibold text-indigo-700 hover:bg-indigo-100"
                          >
                            {link.label}
                          </Link>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>
              ))}

              {loading ? (
                <div className="flex justify-start">
                  <div className="rounded-2xl bg-white border border-slate-200 px-3 py-2 text-xs text-slate-500 inline-flex items-center gap-1.5">
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-indigo-600" /> Thinking...
                  </div>
                </div>
              ) : null}

              {/* Direct Founder Handoff Panel with Conversation Summary */}
              {handoffOpen ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/90 p-3 space-y-2.5 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-900 inline-flex items-center gap-1.5">
                      <UserCheck className="h-4 w-4 text-emerald-600" /> Connect to Vikas Sir
                    </span>
                    <button
                      type="button"
                      onClick={() => setHandoffOpen(false)}
                      className="text-[10px] text-slate-500 hover:text-slate-800"
                    >
                      Hide
                    </button>
                  </div>

                  {handoffSubmitted ? (
                    <p className="text-emerald-800 flex items-center gap-1.5 font-medium">
                      <CheckCircle2 className="h-4 w-4 shrink-0" /> Sent! Your chat summary is in
                      Vikas sir&apos;s inbox.
                    </p>
                  ) : (
                    <>
                      <a
                        href={whatsappHandoffUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() =>
                          trackEvent("chatbot_handoff", { channel: "whatsapp", page: pathname })
                        }
                        className="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 text-white font-semibold hover:bg-emerald-700"
                      >
                        <PhoneCall className="h-3.5 w-3.5" />
                        WhatsApp With Chat Summary
                        <ExternalLink className="h-3 w-3" />
                      </a>

                      <form onSubmit={submitDirectHandoff} className="space-y-1.5 pt-1 border-t border-emerald-200/80">
                        <p className="text-[10px] text-emerald-900 font-medium">
                          Or request a callback with summary attached:
                        </p>
                        <Input
                          required
                          placeholder="Your name"
                          className="h-8 text-xs bg-white"
                          value={handoffForm.name}
                          onChange={(e) => setHandoffForm({ ...handoffForm, name: e.target.value })}
                        />
                        <div className="grid grid-cols-2 gap-1.5">
                          <Input
                            required
                            placeholder="Phone (+91)"
                            className="h-8 text-xs bg-white"
                            value={handoffForm.phone}
                            onChange={(e) => setHandoffForm({ ...handoffForm, phone: e.target.value })}
                          />
                          <Input
                            type="email"
                            required
                            placeholder="Email"
                            className="h-8 text-xs bg-white"
                            value={handoffForm.email}
                            onChange={(e) => setHandoffForm({ ...handoffForm, email: e.target.value })}
                          />
                        </div>
                        <Button type="submit" size="sm" variant="dark" className="w-full h-8 text-xs">
                          Send Summary &amp; Request Callback
                        </Button>
                      </form>
                    </>
                  )}
                </div>
              ) : null}

              <div ref={endRef} />
            </div>

            {/* Quick Replies */}
            <div className="flex gap-1.5 overflow-x-auto border-t border-slate-200 bg-white px-3 py-2">
              {suggestions.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => void sendMessage(s)}
                  className="shrink-0 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-medium text-slate-700 hover:border-indigo-400 hover:text-indigo-700 transition-colors"
                >
                  {s}
                </button>
              ))}
            </div>

            {/* Input Bar */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void sendMessage(input);
              }}
              className="flex items-center gap-2 border-t border-slate-200 bg-white p-2.5"
            >
              <Input
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="Ask about fees, kits, services..."
                className="h-9 flex-1 text-xs"
              />
              <Button type="submit" size="sm" disabled={loading || !input.trim()} className="h-9 px-3">
                <Send className="h-3.5 w-3.5" />
              </Button>
            </form>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {/* Floating Toggle Button */}
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label="Open Dubey IT Assistant"
        className="ml-auto flex h-14 items-center gap-2.5 rounded-full bg-gradient-to-r from-indigo-600 via-indigo-600 to-cyan-500 px-5 text-white shadow-2xl shadow-indigo-600/35 hover:scale-105 transition-transform"
      >
        {open ? (
          <X className="h-5 w-5" />
        ) : (
          <>
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-300 opacity-75" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-400" />
            </span>
            <MessageSquare className="h-5 w-5" />
            <span className="hidden sm:inline text-xs font-bold">Ask AI / Connect</span>
          </>
        )}
      </button>
    </div>
  );
}
