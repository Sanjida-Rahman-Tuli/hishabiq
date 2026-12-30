import type {
  AIRecommendation,
  ChatMessage,
  ExtractedReceipt,
  ExtractedVoiceTx,
} from '../types/business';

export class GeminiClientError extends Error {
  code: string;
  status: number;
  retryable: boolean;

  constructor(message: string, code = 'AI_ERROR', status = 500, retryable = true) {
    super(message);
    this.name = 'GeminiClientError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
  }
}

async function postAI<T>(endpoint: string, body: unknown, timeoutMs = 28000): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (!res.ok) {
      const code = String(data.code || 'AI_REQUEST_FAILED');
      const message = String(data.message || `Request failed with status ${res.status}`);
      const retryable = res.status !== 400 && res.status !== 403 && code !== 'API_KEY_MISSING';
      throw new GeminiClientError(message, code, res.status, retryable);
    }

    return data as T;
  } catch (err: unknown) {
    if (err instanceof GeminiClientError) {
      throw err;
    }
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new GeminiClientError(
        'The AI request timed out. Please check your connection and retry.',
        'TIMEOUT',
        408,
        true,
      );
    }
    throw new GeminiClientError(
      err instanceof Error ? err.message : 'Network error communicating with HishabIQ AI server.',
      'NETWORK_ERROR',
      0,
      true,
    );
  } finally {
    window.clearTimeout(timer);
  }
}

export async function checkAIHealth(): Promise<{ ok: boolean; apiKeyConfigured: boolean; model: string }> {
  const res = await fetch('/api/health');
  if (!res.ok) {
    return { ok: false, apiKeyConfigured: false, model: 'gemini-4-hydrogen' };
  }
  return res.json();
}

export async function fetchAIInsights(businessSummary: unknown): Promise<{
  recommendations: AIRecommendation[];
  generatedAt: string;
}> {
  return postAI('/api/ai/insights', { businessSummary });
}

export async function sendChatToHishabIQ(params: {
  message: string;
  history: ChatMessage[];
  businessContext: unknown;
}): Promise<{ reply: string; generatedAt: string }> {
  return postAI('/api/ai/chat', {
    message: params.message,
    history: params.history
      .filter((m) => !m.isError)
      .map((m) => ({ role: m.role, text: m.text })),
    businessContext: params.businessContext,
  });
}

export async function extractReceiptWithAI(params: {
  imageBase64?: string;
  mimeType?: string;
  extractedText?: string;
  productCatalog: string[];
}): Promise<ExtractedReceipt & { generatedAt: string }> {
  return postAI('/api/ai/receipt', params, 35000);
}

export async function parseVoiceTransactionWithAI(params: {
  transcript: string;
  productCatalog: { name: string; sellingPrice: number; category: string }[];
  expenseCategories: string[];
}): Promise<ExtractedVoiceTx & { generatedAt: string }> {
  return postAI('/api/ai/voice', params, 25000);
}
