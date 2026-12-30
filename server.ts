import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import zlib from 'zlib';
import { GoogleGenAI, Type, type Content } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const MODEL_NAME = process.env.GEMINI_MODEL || 'gemini-4-hydrogen';

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function withRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (err: unknown) {
      lastError = err;
      const status = typeof err === 'object' && err !== null && 'status' in err
        ? Number((err as { status?: number }).status)
        : 0;
      const retryable = status === 429 || status >= 500 || status === 0;
      if (!retryable || attempt === maxRetries) {
        break;
      }
      const delayMs = 450 * Math.pow(2, attempt);
      await new Promise((resolve) => setTimeout(resolve, delayMs));
    }
  }
  throw lastError;
}

function formatAiError(err: unknown): { status: number; message: string; code: string } {
  const rawMessage = err instanceof Error ? err.message : 'Unexpected Gemini API error';
  const status = typeof err === 'object' && err !== null && 'status' in err
    ? Number((err as { status?: number }).status) || 500
    : 500;

  if (rawMessage.includes('API_KEY_INVALID') || status === 400) {
    return {
      status: 400,
      code: 'API_KEY_INVALID',
      message: 'The configured Gemini API key appears invalid. Please verify it in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('PERMISSION_DENIED') || status === 403) {
    return {
      status: 403,
      code: 'PERMISSION_DENIED',
      message: 'Permission denied by Gemini API. Check your API key in Settings > Secrets.',
    };
  }
  if (rawMessage.includes('RESOURCE_EXHAUSTED') || status === 429) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Gemini API rate limit reached. Please wait a moment and retry.',
    };
  }
  if (status === 404 || rawMessage.includes('NOT_FOUND')) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: `Gemini model "${MODEL_NAME}" was not found or is unavailable.`,
    };
  }
  return {
    status: status >= 400 && status < 600 ? status : 502,
    code: 'AI_UPSTREAM_ERROR',
    message: rawMessage || 'Could not reach Gemini AI service. Please retry.',
  };
}

const CHAT_SYSTEM_INSTRUCTION = `You are HishabIQ, an intelligent business advisor for small Bangladeshi retailers.

Your role is to help shop owners understand their business using only the supplied business data.

Rules:
1. Never invent sales, expenses, profits, stock levels, or market statistics.
2. Give concise, practical and understandable answers.
3. Use Bangladeshi Taka (৳) for financial values.
4. Reply in Bangla when the user writes in Bangla.
5. Reply in English when the user writes in English.
6. Explain calculations when necessary.
7. If information is missing, clearly say that the available data is insufficient.
8. Give actionable recommendations rather than generic business advice.
9. Distinguish between historical facts, estimates, and predictions.
10. Never claim to have performed an action that was not completed.`;

export function createApp() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const ai = getAiClient();
    res.json({
      ok: true,
      apiKeyConfigured: Boolean(ai),
      model: MODEL_NAME,
    });
  });

  // 1. AI Business Insights (strictly 4 prioritized JSON recommendations)
  app.post('/api/ai/insights', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        message: 'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to run live AI analysis.',
      });
      return;
    }

    const { businessSummary } = req.body ?? {};
    if (!businessSummary) {
      res.status(400).json({ code: 'INVALID_REQUEST', message: 'Missing businessSummary payload.' });
      return;
    }

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Analyze this Bangladeshi retail shop's real-time financial, inventory, and expense dataset and generate EXACTLY 4 prioritized business recommendations grounded strictly in the provided numbers.\n\nDataset:\n${JSON.stringify(businessSummary)}`,
          config: {
            systemInstruction:
              'You are HishabIQ Business Intelligence Engine for Bangladeshi small retailers. Use Bangladeshi Taka (৳) with Indian digit grouping where appropriate. Never fabricate numbers not present in the dataset. Return exactly 4 prioritized recommendations.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                recommendations: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      priority: {
                        type: Type.STRING,
                        description: 'Must be exactly High, Medium, or Low.',
                      },
                      category: {
                        type: Type.STRING,
                        description: 'Short category like Expense Control, Stockout Risk, Dead Stock, Margin Optimization, or Revenue Growth.',
                      },
                      problem: {
                        type: Type.STRING,
                        description: 'Clear 1-sentence statement of the specific problem identified.',
                      },
                      evidence: {
                        type: Type.STRING,
                        description: 'Exact supporting numerical evidence from the supplied dataset.',
                      },
                      action: {
                        type: Type.STRING,
                        description: 'Concrete, practical step the shop owner should take.',
                      },
                      impact: {
                        type: Type.STRING,
                        description: 'Expected financial or operational impact grounded in the numbers.',
                      },
                    },
                    required: ['priority', 'category', 'problem', 'evidence', 'action', 'impact'],
                  },
                },
              },
              required: ['recommendations'],
            },
          },
        }),
      );

      const text = (response.text ?? '').trim();
      const parsed = JSON.parse(text) as { recommendations?: unknown[] };
      if (!Array.isArray(parsed.recommendations) || parsed.recommendations.length === 0) {
        res.status(502).json({
          code: 'INVALID_AI_JSON',
          message: 'Gemini returned an incomplete insights structure. Please retry.',
        });
        return;
      }

      const normalized = parsed.recommendations.slice(0, 4).map((item: unknown) => {
        const rec = item as Record<string, unknown>;
        const rawPriority = String(rec.priority ?? 'Medium');
        const priority = rawPriority === 'High' || rawPriority === 'Low' ? rawPriority : 'Medium';
        return {
          priority,
          category: String(rec.category ?? 'Operations'),
          problem: String(rec.problem ?? ''),
          evidence: String(rec.evidence ?? ''),
          action: String(rec.action ?? ''),
          impact: String(rec.impact ?? ''),
        };
      });

      res.json({
        recommendations: normalized,
        generatedAt: new Date().toISOString(),
        model: MODEL_NAME,
      });
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({ code: formatted.code, message: formatted.message });
    }
  });

  // 2. Ask HishabIQ Business Chatbot
  app.post('/api/ai/chat', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        message: 'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to chat with HishabIQ.',
      });
      return;
    }

    const { message, history = [], businessContext } = req.body ?? {};
    if (!message || typeof message !== 'string') {
      res.status(400).json({ code: 'INVALID_REQUEST', message: 'Message text is required.' });
      return;
    }

    try {
      const contents: Content[] = [];
      if (Array.isArray(history)) {
        for (const turn of history.slice(-10)) {
          if (turn && (turn.role === 'user' || turn.role === 'model') && typeof turn.text === 'string' && turn.text.trim()) {
            contents.push({
              role: turn.role,
              parts: [{ text: turn.text }],
            });
          }
        }
      }
      contents.push({
        role: 'user',
        parts: [{ text: message }],
      });

      const systemWithData = `${CHAT_SYSTEM_INSTRUCTION}\n\nAuthoritative Business Data Snapshot (JSON):\n${JSON.stringify(businessContext ?? {})}`;

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents,
          config: {
            systemInstruction: systemWithData,
          },
        }),
      );

      const reply = (response.text ?? '').trim();
      if (!reply) {
        res.status(502).json({
          code: 'EMPTY_AI_RESPONSE',
          message: 'Gemini returned an empty response. Please try asking again.',
        });
        return;
      }

      res.json({
        reply,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({ code: formatted.code, message: formatted.message });
    }
  });

  // 3. AI Receipt Scanner (multimodal image + optional PDF text)
  app.post('/api/ai/receipt', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        message: 'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to scan invoices.',
      });
      return;
    }

    const { imageBase64, mimeType, extractedText, productCatalog } = req.body ?? {};
    if (!imageBase64 && !extractedText) {
      res.status(400).json({
        code: 'INVALID_REQUEST',
        message: 'Please provide an invoice image or extracted PDF text.',
      });
      return;
    }

    try {
      const parts: Array<{ text: string } | { inlineData: { mimeType: string; data: string } }> = [];
      if (imageBase64 && typeof imageBase64 === 'string') {
        const cleanBase64 = imageBase64.includes(',') ? imageBase64.split(',')[1] : imageBase64;
        parts.push({
          inlineData: {
            mimeType: typeof mimeType === 'string' && mimeType ? mimeType : 'image/png',
            data: cleanBase64,
          },
        });
      }

      const catalogHint = Array.isArray(productCatalog) && productCatalog.length > 0
        ? `Known shop product names for matching when clearly applicable: ${productCatalog.join(', ')}.`
        : '';

      const promptText = [
        'Extract structured supplier invoice fields from this Bangladeshi wholesale/retail receipt or invoice.',
        catalogHint,
        extractedText ? `Extracted document text:\n${String(extractedText)}` : '',
        'If any field (supplier name, invoice number, date, quantity, unit rate, or product name) is illegible or missing, flag uncertain=true on that line item or leave string blank rather than guessing blindly.',
      ]
        .filter(Boolean)
        .join('\n\n');

      parts.push({ text: promptText });

      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: { parts },
          config: {
            systemInstruction:
              'You are an accurate invoice OCR and structured data extraction engine for Bangladeshi retail businesses. Extract exact numerical quantities, rates in BDT, and line totals.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                supplierName: { type: Type.STRING },
                invoiceNumber: { type: Type.STRING },
                invoiceDate: { type: Type.STRING, description: 'ISO YYYY-MM-DD if visible, else raw date string' },
                lineItems: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      productName: { type: Type.STRING },
                      quantity: { type: Type.NUMBER },
                      unitRate: { type: Type.NUMBER },
                      lineTotal: { type: Type.NUMBER },
                      uncertain: { type: Type.BOOLEAN },
                    },
                    required: ['productName', 'quantity', 'unitRate', 'lineTotal', 'uncertain'],
                  },
                },
                grandTotal: { type: Type.NUMBER },
                warnings: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['supplierName', 'invoiceNumber', 'invoiceDate', 'lineItems', 'grandTotal', 'warnings'],
            },
          },
        }),
      );

      const text = (response.text ?? '').trim();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      res.json({
        ...parsed,
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({ code: formatted.code, message: formatted.message });
    }
  });

  // 4. Bangla Voice Accountant Transaction Extraction
  app.post('/api/ai/voice', async (req: Request, res: Response) => {
    const ai = getAiClient();
    if (!ai) {
      res.status(503).json({
        code: 'API_KEY_MISSING',
        message: 'GEMINI_API_KEY is not configured on the server. Add your key in Settings > Secrets to parse voice transactions.',
      });
      return;
    }

    const { transcript, productCatalog, expenseCategories } = req.body ?? {};
    if (!transcript || typeof transcript !== 'string' || !transcript.trim()) {
      res.status(400).json({ code: 'INVALID_REQUEST', message: 'Transcript text is required.' });
      return;
    }

    try {
      const response = await withRetry(() =>
        ai.models.generateContent({
          model: MODEL_NAME,
          contents: `Parse the following Bangla or English shopkeeper voice transcript into a structured business transaction.\n\nTranscript: "${transcript.trim()}"\n\nShop Products Catalog:\n${JSON.stringify(productCatalog ?? [])}\n\nKnown Expense Categories:\n${JSON.stringify(expenseCategories ?? ['Shop rent', 'Staff salary', 'Electricity', 'Other expenses'])}`,
          config: {
            systemInstruction:
              'You parse spoken Bangla, Banglish, or English retail shopkeeper transcripts into structured sale or expense JSON. Convert Bangla digits (০-৯) and Bangla number words (এক, দুই, পাঁচ, দশ, হাজার, etc.) to standard numbers. For sales, if quantity and unit_price are given, calculate amount = quantity * unit_price. If total amount is given with quantity, derive unit_price. Match item to the closest catalog product name if clearly referring to one. For expenses, set quantity=1, unit_price=amount, and choose the closest expense category.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                type: { type: Type.STRING, description: 'Must be "sale" or "expense"' },
                item: { type: Type.STRING },
                quantity: { type: Type.NUMBER },
                unit_price: { type: Type.NUMBER },
                amount: { type: Type.NUMBER },
                category: { type: Type.STRING },
                uncertainFields: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                },
              },
              required: ['type', 'item', 'quantity', 'unit_price', 'amount', 'category', 'uncertainFields'],
            },
          },
        }),
      );

      const text = (response.text ?? '').trim();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const txType = parsed.type === 'expense' ? 'expense' : 'sale';
      const quantity = Math.max(0, Number(parsed.quantity) || 0);
      const unitPrice = Math.max(0, Number(parsed.unit_price) || 0);
      const amount = Math.max(0, Number(parsed.amount) || (quantity * unitPrice));

      res.json({
        type: txType,
        item: String(parsed.item ?? ''),
        quantity: txType === 'expense' ? 1 : Math.max(1, quantity || 1),
        unit_price: txType === 'expense' ? amount : unitPrice,
        amount,
        category: String(parsed.category ?? (txType === 'sale' ? 'General Sale' : 'Other expenses')),
        uncertainFields: Array.isArray(parsed.uncertainFields) ? parsed.uncertainFields : [],
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const formatted = formatAiError(err);
      res.status(formatted.status).json({ code: formatted.code, message: formatted.message });
    }
  });

  // 5. Download complete source code as a ZIP archive (excludes node_modules, dist, .env, .git)
  app.get('/api/download-source', (_req: Request, res: Response) => {
    try {
      const ignoredNames = new Set(['node_modules', 'dist', '.git', '.env', '.aistudio', 'server.js']);
      const collectedFiles: Array<{ relPath: string; data: Buffer }> = [];

      const walkDir = (dir: string, baseRel: string) => {
        const entries = fs.readdirSync(dir, { withFileTypes: true });
        for (const entry of entries) {
          if (ignoredNames.has(entry.name)) continue;
          const full = path.join(dir, entry.name);
          const rel = baseRel ? `${baseRel}/${entry.name}` : entry.name;
          if (entry.isDirectory()) {
            walkDir(full, rel);
          } else if (entry.isFile()) {
            collectedFiles.push({ relPath: rel, data: fs.readFileSync(full) });
          }
        }
      };

      walkDir(__dirname, '');

      const crcTable = new Uint32Array(256);
      for (let i = 0; i < 256; i++) {
        let c = i;
        for (let k = 0; k < 8; k++) {
          c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
        }
        crcTable[i] = c >>> 0;
      }

      const crc32 = (buf: Buffer): number => {
        let crc = 0xffffffff;
        for (let i = 0; i < buf.length; i++) {
          crc = crcTable[(crc ^ buf[i]) & 0xff] ^ (crc >>> 8);
        }
        return (crc ^ 0xffffffff) >>> 0;
      };

      const localParts: Buffer[] = [];
      const centralParts: Buffer[] = [];
      let offset = 0;

      for (const file of collectedFiles) {
        const nameBuf = Buffer.from(file.relPath, 'utf8');
        const compressed = zlib.deflateRawSync(file.data);
        const crc = crc32(file.data);

        const localHeader = Buffer.alloc(30);
        localHeader.writeUInt32LE(0x04034b50, 0);
        localHeader.writeUInt16LE(20, 4);
        localHeader.writeUInt16LE(0x0800, 6); // UTF-8
        localHeader.writeUInt16LE(8, 8); // deflate
        localHeader.writeUInt16LE(0, 10);
        localHeader.writeUInt16LE(0, 12);
        localHeader.writeUInt32LE(crc, 14);
        localHeader.writeUInt32LE(compressed.length, 18);
        localHeader.writeUInt32LE(file.data.length, 22);
        localHeader.writeUInt16LE(nameBuf.length, 26);
        localHeader.writeUInt16LE(0, 28);

        localParts.push(localHeader, nameBuf, compressed);

        const centralHeader = Buffer.alloc(46);
        centralHeader.writeUInt32LE(0x02014b50, 0);
        centralHeader.writeUInt16LE(20, 4);
        centralHeader.writeUInt16LE(20, 6);
        centralHeader.writeUInt16LE(0x0800, 8);
        centralHeader.writeUInt16LE(8, 10);
        centralHeader.writeUInt16LE(0, 12);
        centralHeader.writeUInt16LE(0, 14);
        centralHeader.writeUInt32LE(crc, 16);
        centralHeader.writeUInt32LE(compressed.length, 20);
        centralHeader.writeUInt32LE(file.data.length, 24);
        centralHeader.writeUInt16LE(nameBuf.length, 28);
        centralHeader.writeUInt16LE(0, 30);
        centralHeader.writeUInt16LE(0, 32);
        centralHeader.writeUInt16LE(0, 34);
        centralHeader.writeUInt16LE(0, 36);
        centralHeader.writeUInt32LE(0, 38);
        centralHeader.writeUInt32LE(offset, 42);

        centralParts.push(centralHeader, nameBuf);
        offset += localHeader.length + nameBuf.length + compressed.length;
      }

      const centralDir = Buffer.concat(centralParts);
      const eocd = Buffer.alloc(22);
      eocd.writeUInt32LE(0x06054b50, 0);
      eocd.writeUInt16LE(0, 4);
      eocd.writeUInt16LE(0, 6);
      eocd.writeUInt16LE(collectedFiles.length, 8);
      eocd.writeUInt16LE(collectedFiles.length, 10);
      eocd.writeUInt32LE(centralDir.length, 12);
      eocd.writeUInt32LE(offset, 16);
      eocd.writeUInt16LE(0, 20);

      const zipBuffer = Buffer.concat([...localParts, centralDir, eocd]);
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="hishabiq-source.zip"');
      res.setHeader('Content-Length', String(zipBuffer.length));
      res.send(zipBuffer);
    } catch (err) {
      res.status(500).json({
        code: 'ZIP_EXPORT_FAILED',
        message: err instanceof Error ? err.message : 'Failed to build source archive.',
      });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`HishabIQ server listening on http://0.0.0.0:${PORT}`);
  });
}

// On Vercel the app is served by api/index.ts, so no listener is started.
if (!process.env.VERCEL) {
  startServer().catch((err) => {
    console.error('Failed to start HishabIQ server:', err);
    process.exit(1);
  });
}
