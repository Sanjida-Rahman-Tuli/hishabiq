import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Check,
  Mic,
  MicOff,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import { AIBadge } from '../components/shared/BadgesAndDialogs';
import { GeminiClientError, parseVoiceTransactionWithAI } from '../services/geminiService';
import {
  createBanglaSpeechRecognizer,
  isSpeechRecognitionSupported,
} from '../services/voiceService';
import { useBusiness } from '../store/businessStore';
import { formatBDT } from '../utils/currency';

const SAMPLE_PHRASES = [
  'আজ ৫টা লিপস্টিক বিক্রি হয়েছে ৪৫০ টাকা করে',
  'দোকান ভাড়া ২৫,০০০ টাকা দিলাম',
  'Sold 3 Vitamin C Serum at 890 taka each',
];

const EXPENSE_CATEGORIES = [
  'Shop rent',
  'Staff salary',
  'Electricity',
  'Transport & delivery',
  'Packaging',
  'Other expenses',
];

export const VoiceAccountantPage: React.FC = () => {
  const { products, recordSale, recordExpense, sales, expenses } = useBusiness();

  const speechSupported = isSpeechRecognitionSupported();
  const recognizerRef = useRef<{ start: () => void; stop: () => void } | null>(null);

  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimText, setInterimText] = useState('');
  const [speechError, setSpeechError] = useState<string | null>(null);

  const [isAnalysing, setIsAnalysing] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);

  // Editable confirmation state (never auto-saved!)
  const [draft, setDraft] = useState<{
    type: 'sale' | 'expense';
    item: string;
    quantity: number;
    unit_price: number;
    amount: number;
    category: string;
    uncertainFields: string[];
  } | null>(null);
  const [confirmWarning, setConfirmWarning] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      recognizerRef.current?.stop();
    };
  }, []);

  const startRecording = () => {
    setSpeechError(null);
    setAiError(null);
    const rec = createBanglaSpeechRecognizer({
      onTranscript: (finalChunk, interim) => {
        if (finalChunk) {
          setTranscript(finalChunk);
        }
        setInterimText(interim);
      },
      onError: (msg) => {
        setSpeechError(msg);
        setIsRecording(false);
        setInterimText('');
      },
      onEnd: () => {
        setIsRecording(false);
        setInterimText('');
      },
    });

    if (!rec) {
      setSpeechError(
        'Browser speech recognition (bn-BD) is unavailable in this browser. Type or tap a sample Bangla phrase below.',
      );
      return;
    }

    recognizerRef.current = rec;
    try {
      rec.start();
      setIsRecording(true);
    } catch {
      setSpeechError('Could not start microphone recording. Check browser microphone permissions.');
      setIsRecording(false);
    }
  };

  const stopRecording = () => {
    recognizerRef.current?.stop();
    setIsRecording(false);
    setInterimText('');
  };

  const handleAnalyzeTranscript = async (textOverride?: string) => {
    const textToParse = (textOverride ?? transcript).trim();
    if (!textToParse) {
      setAiError('Please record or enter a Bangla or English transaction phrase first.');
      return;
    }

    setIsAnalysing(true);
    setAiError(null);
    setConfirmWarning(null);

    try {
      const parsed = await parseVoiceTransactionWithAI({
        transcript: textToParse,
        productCatalog: products.map((p) => ({
          name: p.name,
          sellingPrice: p.sellingPrice,
          category: p.category,
        })),
        expenseCategories: EXPENSE_CATEGORIES,
      });

      setDraft({
        type: parsed.type,
        item: parsed.item,
        quantity: parsed.quantity,
        unit_price: parsed.unit_price,
        amount: parsed.amount,
        category: parsed.category,
        uncertainFields: parsed.uncertainFields || [],
      });
    } catch (err) {
      setAiError(
        err instanceof GeminiClientError
          ? err.message
          : 'Failed to interpret voice transcript with Gemini AI. Please retry.',
      );
    } finally {
      setIsAnalysing(false);
    }
  };

  const handleConfirmSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    setConfirmWarning(null);

    if (!draft.item.trim() || draft.amount <= 0) {
      setConfirmWarning('Please provide a valid item description and positive Taka amount.');
      return;
    }

    if (draft.type === 'sale') {
      const res = recordSale({
        productName: draft.item.trim(),
        quantity: Math.max(1, Math.round(draft.quantity)),
        unitPrice: draft.unit_price > 0 ? draft.unit_price : Math.round(draft.amount / Math.max(1, draft.quantity)),
        source: 'voice',
      });
      if (!res.ok && res.warning) {
        setConfirmWarning(res.warning);
        return;
      }
    } else {
      recordExpense({
        category: draft.category || 'Other expenses',
        description: draft.item.trim(),
        amount: draft.amount,
        source: 'voice',
      });
    }

    setDraft(null);
    setTranscript('');
  };

  const recentVoiceEntries = [
    ...sales
      .filter((s) => s.source === 'voice')
      .map((s) => ({
        id: s.id,
        type: 'Sale' as const,
        label: `${s.quantity} × ${s.productName}`,
        amount: s.totalAmount,
        createdAt: s.createdAt,
      })),
    ...expenses
      .filter((e) => e.source === 'voice')
      .map((e) => ({
        id: e.id,
        type: 'Expense' as const,
        label: `${e.category}: ${e.description}`,
        amount: e.amount,
        createdAt: e.createdAt,
      })),
  ]
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Voice Capture & Transcript Card */}
        <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E1E7F0] pb-4 dark:border-slate-800">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                  Bangla voice accountant
                </h2>
                <AIBadge label="AI" />
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Speak in Bangla (<span className="font-mono">bn-BD</span>) or English, review the AI extraction, and confirm before saving.
              </p>
            </div>
          </div>

          {!speechSupported && (
            <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-[#C97619] dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
              Web Speech API is not supported in this browser. You can still type Bangla/English transactions directly or click a sample phrase chip below.
            </div>
          )}

          {speechError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-[#C97619] dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{speechError}</span>
            </div>
          )}

          {/* Microphone Controls */}
          <div className="mt-5 flex flex-col items-center rounded-xl border border-[#E1E7F0] bg-[#F4F7FB] p-6 text-center dark:border-slate-800 dark:bg-slate-950">
            <button
              type="button"
              onClick={isRecording ? stopRecording : startRecording}
              disabled={!speechSupported && !isRecording}
              aria-label={isRecording ? 'Stop voice recording' : 'Start Bangla voice recording'}
              className={`flex h-16 w-16 items-center justify-center rounded-full text-white shadow-md transition-transform focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E9F92] disabled:opacity-45 ${
                isRecording
                  ? 'bg-[#C93C3C] hover:bg-red-700 scale-105'
                  : 'bg-[#0E9F92] hover:bg-[#0c8b80]'
              }`}
            >
              {isRecording ? <MicOff className="h-7 w-7" /> : <Mic className="h-7 w-7" />}
            </button>

            <p className="mt-3 text-sm font-semibold text-[#0B1F3A] dark:text-white">
              {isRecording ? 'Listening in Bangla (bn-BD)... Tap to stop' : 'Tap microphone to speak'}
            </p>
            {isRecording && interimText && (
              <p className="mt-2 text-xs italic text-slate-500 dark:text-slate-400">
                {interimText}
              </p>
            )}
          </div>

          {/* Sample Phrase Chips */}
          <div className="mt-5">
            <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              Sample phrases (tap to populate):
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {SAMPLE_PHRASES.map((phrase) => (
                <button
                  key={phrase}
                  type="button"
                  onClick={() => {
                    setTranscript(phrase);
                    setAiError(null);
                  }}
                  className="rounded-lg border border-[#E1E7F0] bg-white px-3 py-1.5 text-left text-xs font-medium text-[#0B1F3A] hover:border-[#0E9F92] hover:bg-[#0E9F92]/5 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  {phrase}
                </button>
              ))}
            </div>
          </div>

          {/* Editable Transcript */}
          <div className="mt-5">
            <label htmlFor="voice-transcript" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
              Transcript (editable)
            </label>
            <textarea
              id="voice-transcript"
              rows={3}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="উদাহরণ: আজ ৫টা লিপস্টিক বিক্রি হয়েছে ৪৫০ টাকা করে"
              className="mt-1.5 w-full rounded-lg border border-[#E1E7F0] bg-white px-3.5 py-2.5 text-sm text-[#0B1F3A] focus:border-[#0E9F92] focus:outline-none dark:border-slate-700 dark:bg-slate-950 dark:text-white"
            />
            <div className="mt-3 flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => {
                  setTranscript('');
                  setDraft(null);
                  setAiError(null);
                }}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white"
              >
                Clear transcript
              </button>
              <button
                type="button"
                onClick={() => void handleAnalyzeTranscript()}
                disabled={isAnalysing || !transcript.trim()}
                className="inline-flex items-center gap-2 rounded-lg bg-[#0B1F3A] px-4 py-2 text-xs font-semibold text-white hover:bg-[#132d52] disabled:opacity-50 dark:bg-[#0E9F92] dark:hover:bg-[#0c8b80]"
              >
                {isAnalysing ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Send className="h-3.5 w-3.5" />
                )}
                <span>{isAnalysing ? 'Extracting...' : 'Extract transaction'}</span>
              </button>
            </div>
          </div>

          {aiError && (
            <div
              role="alert"
              className="mt-4 flex flex-col gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#C93C3C] dark:border-red-900 dark:bg-red-950/40 dark:text-red-300 sm:flex-row sm:items-center sm:justify-between"
            >
              <span>{aiError}</span>
              <button
                type="button"
                onClick={() => void handleAnalyzeTranscript()}
                className="self-start rounded-md border border-red-300 bg-white px-2.5 py-1 font-semibold text-[#C93C3C] dark:border-red-800 dark:bg-slate-900"
              >
                Retry
              </button>
            </div>
          )}
        </section>

        {/* Editable Confirmation Card */}
        <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900 lg:col-span-6">
          <div className="flex items-center justify-between border-b border-[#E1E7F0] pb-4 dark:border-slate-800">
            <div>
              <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
                Transaction confirmation
              </h2>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                AI extractions are never saved automatically. Verify and confirm below.
              </p>
            </div>
            {draft && <AIBadge label="AI" />}
          </div>

          {!draft ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <Mic className="h-8 w-8 text-slate-300 dark:text-slate-600" />
              <p className="mt-3 text-sm font-semibold text-[#0B1F3A] dark:text-white">
                Waiting for a transcript to extract
              </p>
              <p className="mt-1 max-w-xs text-xs text-slate-500 dark:text-slate-400">
                Record your voice or click one of the Bangla sample phrases, then press Extract transaction.
              </p>
            </div>
          ) : (
            <form onSubmit={handleConfirmSave} className="mt-5 space-y-4">
              {confirmWarning && (
                <div
                  role="alert"
                  className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-[#C93C3C] dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
                >
                  {confirmWarning}
                </div>
              )}

              {draft.uncertainFields.length > 0 && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-[#C97619] dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-300">
                  Please double-check: {draft.uncertainFields.join(', ')}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2">
                {(['sale', 'expense'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() =>
                      setDraft((prev) =>
                        prev
                          ? {
                              ...prev,
                              type: t,
                              category: t === 'expense' ? 'Other expenses' : 'Retail Sale',
                            }
                          : prev,
                      )
                    }
                    className={`rounded-lg border py-2 text-xs font-semibold capitalize transition-colors ${
                      draft.type === t
                        ? 'border-[#0E9F92] bg-[#0E9F92]/10 text-[#0E9F92]'
                        : 'border-[#E1E7F0] text-slate-600 dark:border-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div>
                <label htmlFor="vc-item" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {draft.type === 'sale' ? 'Product / item name' : 'Expense description'}
                </label>
                <input
                  id="vc-item"
                  type="text"
                  list="voice-products-list"
                  value={draft.item}
                  onChange={(e) => setDraft({ ...draft, item: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  required
                />
                <datalist id="voice-products-list">
                  {products.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
              </div>

              {draft.type === 'sale' ? (
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label htmlFor="vc-qty" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Quantity
                    </label>
                    <input
                      id="vc-qty"
                      type="number"
                      min={1}
                      value={draft.quantity}
                      onChange={(e) => {
                        const qty = Math.max(1, Number(e.target.value) || 1);
                        setDraft({ ...draft, quantity: qty, amount: qty * draft.unit_price });
                      }}
                      className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 font-mono text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="vc-rate" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Unit price (৳)
                    </label>
                    <input
                      id="vc-rate"
                      type="number"
                      min={1}
                      value={draft.unit_price}
                      onChange={(e) => {
                        const rate = Math.max(0, Number(e.target.value) || 0);
                        setDraft({ ...draft, unit_price: rate, amount: draft.quantity * rate });
                      }}
                      className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 font-mono text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      required
                    />
                  </div>
                  <div>
                    <label htmlFor="vc-total" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Total (৳)
                    </label>
                    <input
                      id="vc-total"
                      type="number"
                      min={1}
                      value={draft.amount}
                      onChange={(e) => setDraft({ ...draft, amount: Math.max(0, Number(e.target.value) || 0) })}
                      className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 font-mono text-sm font-bold text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      required
                    />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="vc-cat" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Expense category
                    </label>
                    <select
                      id="vc-cat"
                      value={draft.category}
                      onChange={(e) => setDraft({ ...draft, category: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 text-sm text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                    >
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="vc-exp-amt" className="block text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Amount (৳)
                    </label>
                    <input
                      id="vc-exp-amt"
                      type="number"
                      min={1}
                      value={draft.amount}
                      onChange={(e) => setDraft({ ...draft, amount: Math.max(0, Number(e.target.value) || 0) })}
                      className="mt-1 w-full rounded-lg border border-[#E1E7F0] bg-white px-3 py-2 font-mono text-sm font-bold text-[#0B1F3A] dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="flex items-center justify-between border-t border-[#E1E7F0] pt-4 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setDraft(null)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#E1E7F0] px-3.5 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Discard</span>
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#0E9F92] px-5 py-2 text-xs font-semibold text-white hover:bg-[#0c8b80]"
                >
                  <Check className="h-4 w-4" />
                  <span>
                    Confirm &amp; post {draft.type} ({formatBDT(draft.amount)})
                  </span>
                </button>
              </div>
            </form>
          )}
        </section>
      </div>

      {/* Recent Voice-Posted Transactions */}
      <section className="rounded-xl border border-[#E1E7F0] bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="text-base font-bold text-[#0B1F3A] dark:text-white">
          Recently confirmed voice transactions
        </h2>
        {recentVoiceEntries.length === 0 ? (
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            Confirmed Bangla voice sales and expenses will appear here and immediately update your dashboard KPIs.
          </p>
        ) : (
          <div className="mt-3 divide-y divide-[#E1E7F0] dark:divide-slate-800">
            {recentVoiceEntries.map((entry) => (
              <div key={entry.id} className="flex items-center justify-between py-2.5 text-sm">
                <div>
                  <span className="font-semibold text-[#0B1F3A] dark:text-white">{entry.label}</span>
                  <span className="ml-2 text-xs text-slate-500 dark:text-slate-400">
                    · {entry.type}
                  </span>
                </div>
                <span className="font-mono font-semibold tabular-nums text-[#0B1F3A] dark:text-white">
                  {formatBDT(entry.amount)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
