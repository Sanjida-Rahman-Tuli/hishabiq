import React, { useMemo, useRef, useState } from 'react';
import { AlertCircle, RefreshCw, Send, Trash2 } from 'lucide-react';
import { AIBadge } from '../components/shared/BadgesAndDialogs';
import { GeminiClientError, sendChatToHishabIQ } from '../services/geminiService';
import { useBusiness } from '../store/businessStore';
import type { ChatMessage } from '../types/business';
import { buildCompactAIContext } from '../utils/calculations';
import { getTodayISO } from '../utils/date';

const SUGGESTED_QUESTIONS = [
  'How much profit did I make this month?',
  'Which product generates the highest profit?',
  'Which products should I reorder?',
  'Why is my profit decreasing?',
  'Which products are not selling?',
  'How can I reduce my expenses?',
  'এই মাসে আমার লাভ কত হয়েছে?',
];

export const ChatPage: React.FC = () => {
  const {
    user,
    products,
    sales,
    expenses,
    purchases,
    chatHistory,
    appendChatMessage,
    clearChatHistory,
  } = useBusiness();

  const [input, setInput] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [lastFailedPrompt, setLastFailedPrompt] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const businessContext = useMemo(
    () =>
      buildCompactAIContext(
        {
          name: user?.shopName ?? 'Tuli Cosmetics & Lifestyle',
          location: user?.location ?? 'Dhaka, Bangladesh',
          shopType: user?.shopType ?? 'Cosmetics & Lifestyle',
        },
        products,
        sales,
        expenses,
        purchases,
        getTodayISO(),
      ),
    [user, products, sales, expenses, purchases],
  );

  const sendMessage = async (text: string, isRetry = false) => {
    const trimmed = text.trim();
    if (!trimmed || isSending) return;

    setLastFailedPrompt(null);

    if (!isRetry) {
      const userMsg: ChatMessage = {
        id: `msg-u-${Date.now()}`,
        role: 'user',
        text: trimmed,
        timestamp: new Date().toISOString(),
      };
      appendChatMessage(userMsg);
      setInput('');
    }

    setIsSending(true);
    window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);

    try {
      const res = await sendChatToHishabIQ({
        message: trimmed,
        history: chatHistory,
        businessContext,
      });

      appendChatMessage({
        id: `msg-m-${Date.now()}`,
        role: 'model',
        text: res.reply,
        timestamp: res.generatedAt,
      });
    } catch (err) {
      const msg =
        err instanceof GeminiClientError
          ? err.message
          : 'Unable to reach HishabIQ AI right now. Please retry.';
      setLastFailedPrompt(trimmed);
      appendChatMessage({
        id: `msg-err-${Date.now()}`,
        role: 'model',
        text: msg,
        timestamp: new Date().toISOString(),
        isError: true,
      });
    } finally {
      setIsSending(false);
      window.setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 50);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="flex flex-col gap-5">
      {/* Suggested Questions Header */}
      <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                Ask HishabIQ
              </h2>
              <AIBadge label="AI" />
            </div>
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Ask business questions in English or Bangla. Every reply uses only your live shop records.
            </p>
          </div>
          {chatHistory.length > 0 && (
            <button
              type="button"
              onClick={clearChatHistory}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#E1E7F0] px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Clear chat</span>
            </button>
          )}
        </div>

        <div className="mt-4 flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => void sendMessage(q)}
              disabled={isSending}
              className="rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] px-3 py-1.5 text-left text-xs font-medium text-[#0B1F3A] transition-colors hover:border-[#0E9F92] hover:bg-[#0E9F92]/10 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              {q}
            </button>
          ))}
        </div>
      </section>

      {/* Conversation Thread */}
      <section className="flex min-h-[420px] flex-col justify-between rounded-xl border border-[#E1E7F0] bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="flex-1 space-y-4 overflow-y-auto p-5 max-h-[540px]">
          {chatHistory.length === 0 ? (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center">
              <p className="text-sm font-semibold text-[#0B1F3A] dark:text-white">
                Ready to answer questions about {user?.shopName}
              </p>
              <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Choose a suggested question above or ask anything about revenue, product margins, dead stock, expenses, or reorder priorities in Bangla or English.
              </p>
            </div>
          ) : (
            chatHistory.map((msg) => (
              <div
                key={msg.id}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed sm:max-w-[75%] ${
                    msg.role === 'user'
                      ? 'bg-[#0B1F3A] text-white dark:bg-[#0E9F92]'
                      : msg.isError
                        ? 'border border-red-200 bg-red-50 text-[#C93C3C] dark:border-red-900 dark:bg-red-950/40 dark:text-red-300'
                        : 'border border-[#E1E7F0] bg-[#F4F7FB] text-[#0B1F3A] dark:border-slate-800 dark:bg-slate-950 dark:text-slate-100'
                  }`}
                >
                  {msg.role === 'model' && !msg.isError && (
                    <div className="mb-1.5 flex items-center gap-2">
                      <span className="text-xs font-bold text-[#0B1F3A] dark:text-white">HishabIQ</span>
                      <AIBadge label="AI" />
                    </div>
                  )}
                  {msg.isError && (
                    <div className="mb-1 flex items-center gap-1.5 text-xs font-bold">
                      <AlertCircle className="h-3.5 w-3.5" />
                      <span>Could not complete request</span>
                    </div>
                  )}
                  <div className="whitespace-pre-wrap">{msg.text}</div>
                </div>
              </div>
            ))
          )}

          {isSending && (
            <div className="flex justify-start">
              <div
                aria-label="HishabIQ is typing"
                className="flex items-center gap-2 rounded-xl border border-[#E1E7F0] bg-[#F4F7FB] px-4 py-3 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
              >
                <RefreshCw className="h-3.5 w-3.5 animate-spin text-[#6D5BD0]" />
                <span>Analysing your shop records...</span>
              </div>
            </div>
          )}

          {lastFailedPrompt && !isSending && (
            <div className="flex justify-start">
              <button
                type="button"
                onClick={() => void sendMessage(lastFailedPrompt, true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-red-300 bg-white px-3 py-1.5 text-xs font-semibold text-[#C93C3C] hover:bg-red-50 dark:border-red-800 dark:bg-slate-900"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry last question</span>
              </button>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2.5 border-t border-[#E1E7F0] p-4 dark:border-slate-800"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ask in English or বাংলায় প্রশ্ন করুন..."
            aria-label="Ask HishabIQ a business question"
            className="flex-1 rounded-lg border border-[#E1E7F0] bg-[#F4F7FB] px-4 py-2.5 text-sm text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
          />
          <button
            type="submit"
            disabled={isSending || !input.trim()}
            className="inline-flex items-center gap-2 rounded-lg bg-[#0E9F92] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#0c8b80] disabled:opacity-50 whitespace-nowrap shrink-0"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      </section>
    </div>
  );
};
