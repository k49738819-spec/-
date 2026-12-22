import 'dotenv/config';
import express, {type Request, type Response, type NextFunction} from 'express';
import path from 'path';
import fs from 'fs';
import {fileURLToPath} from 'url';
import {GoogleGenAI} from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ALLOWED_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const MAX_IMAGE_BASE64_LENGTH = 8 * 1024 * 1024; // ~6MB raw binary

const ALLOWED_TIMEFRAMES = new Map<string, string>([
  ['5', '5 minutes (M5)'],
  ['15', '15 minutes (M15)'],
  ['60', '1 hour (H1)'],
  ['240', '4 hours (H4)'],
  ['D', 'Daily (D1)'],
  ['unknown', 'Auto-detect from screenshot'],
]);

// Simple in-memory sliding-window rate limiter per IP for AI vision calls
const requestTimestamps = new Map<string, number[]>();
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 15;

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const prev = requestTimestamps.get(ip) ?? [];
  const active = prev.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (active.length >= RATE_LIMIT_MAX_REQUESTS) {
    requestTimestamps.set(ip, active);
    return false;
  }
  active.push(now);
  requestTimestamps.set(ip, active);
  if (requestTimestamps.size > 500) {
    for (const [key, list] of requestTimestamps.entries()) {
      const fresh = list.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
      if (fresh.length === 0) requestTimestamps.delete(key);
      else requestTimestamps.set(key, fresh);
    }
  }
  return true;
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {headers: {'User-Agent': 'aistudio-build'}},
  });
}

const CHART_ANALYSIS_SCHEMA = {
  type: 'object',
  properties: {
    isClearChart: {
      type: 'boolean',
      description: 'True only if the image clearly shows a financial trading chart with readable candles/bars.',
    },
    chartQualityNote: {
      type: 'string',
      description: 'Arabic note describing screenshot clarity, zoom level, and whether the price axis is legible.',
    },
    detectedSymbol: {
      type: 'string',
      description: 'Detected symbol from chart header (e.g. XAU/USD, EUR/USD) or Arabic غير محدد if unreadable.',
    },
    detectedTimeframe: {
      type: 'string',
      description: 'Detected timeframe from chart header (e.g. M15, H1, H4, D1) or Arabic غير محدد if unreadable.',
    },
    priceVisibility: {
      type: 'string',
      enum: ['clear', 'partial', 'unreadable'],
      description: 'Whether numeric prices on the right/left axis are clearly legible.',
    },
    signal: {
      type: 'string',
      enum: ['BUY', 'SELL', 'WAIT'],
      description: 'Must be WAIT if chart is unclear, conflicting, or lacks confirmation.',
    },
    trendDirection: {
      type: 'string',
      enum: ['bullish', 'bearish', 'sideways', 'unclear'],
      description: 'Overall visible market structure trend.',
    },
    trendSummary: {
      type: 'string',
      description: 'Concise Arabic explanation of visible trend structure (higher highs/lows, range, breakouts).',
    },
    candlestickPatterns: {
      type: 'array',
      items: {type: 'string'},
      description: 'Visible candlestick or chart patterns described in Arabic (empty array if none clear).',
    },
    supportLevels: {
      type: 'array',
      items: {type: 'string'},
      description: 'Clearly readable support prices from the chart axis only. Empty array if prices are unreadable.',
    },
    resistanceLevels: {
      type: 'array',
      items: {type: 'string'},
      description: 'Clearly readable resistance prices from the chart axis only. Empty array if prices are unreadable.',
    },
    entryPrice: {
      type: 'string',
      description: 'Suggested entry price ONLY if clearly legible on chart axis. Return empty string "" if unreadable or WAIT.',
    },
    stopLoss: {
      type: 'string',
      description: 'Suggested stop loss price ONLY if clearly legible on chart axis. Return empty string "" if unreadable or WAIT.',
    },
    tp1: {
      type: 'string',
      description: 'Take Profit 1 ONLY if clearly legible on chart axis. Return empty string "" if unreadable or WAIT.',
    },
    tp2: {
      type: 'string',
      description: 'Take Profit 2 ONLY if clearly legible on chart axis. Return empty string "" if unreadable or WAIT.',
    },
    tp3: {
      type: 'string',
      description: 'Take Profit 3 ONLY if clearly legible on chart axis. Return empty string "" if unreadable or WAIT.',
    },
    indicatorChecks: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: {type: 'string', description: 'Indicator or structure factor name in Arabic (e.g. هيكل الاتجاه, EMA 20/50/200, RSI, MACD, الدعوم والمقاومات, الشموع اليابانية).'},
          stance: {type: 'string', enum: ['bullish', 'bearish', 'neutral', 'not_visible']},
          detail: {type: 'string', description: 'Short Arabic observation strictly from what is visible in the screenshot.'},
        },
        required: ['name', 'stance', 'detail'],
      },
    },
    reasons: {
      type: 'array',
      items: {type: 'string'},
      description: 'Clear Arabic reasons justifying the BUY, SELL, or WAIT decision based only on visible evidence.',
    },
    riskWarnings: {
      type: 'array',
      items: {type: 'string'},
      description: 'Arabic risk cautions (e.g. news volatility, unclear axis, counter-trend entry, wide stop).',
    },
    summaryArabic: {
      type: 'string',
      description: '2-3 sentence executive summary in Arabic explaining the chart state and recommended caution.',
    },
  },
  required: [
    'isClearChart',
    'chartQualityNote',
    'detectedSymbol',
    'detectedTimeframe',
    'priceVisibility',
    'signal',
    'trendDirection',
    'trendSummary',
    'candlestickPatterns',
    'supportLevels',
    'resistanceLevels',
    'entryPrice',
    'stopLoss',
    'tp1',
    'tp2',
    'tp3',
    'indicatorChecks',
    'reasons',
    'riskWarnings',
    'summaryArabic',
  ],
};

const SYSTEM_INSTRUCTION = `You are a disciplined, conservative technical chart analyst for TRADING KEY (مفتاح تداول).
All explanatory text fields MUST be written in clear, natural, professional Arabic. Keep ticker symbols (e.g. XAU/USD, EUR/USD) and standard indicator abbreviations (RSI, MACD, EMA 20, EMA 50, EMA 200) in standard Latin characters.

STRICT SAFETY & HONESTY RULES (NON-NEGOTIABLE):
1. Analyze ONLY what is genuinely visible in the provided screenshot or photo.
2. NEVER invent, guess, or fabricate live prices or axis numbers. If the numeric price axis is cropped, blurry, glare-covered, tilted, or unreadable, set "priceVisibility" to "unreadable", return empty arrays for supportLevels and resistanceLevels, and set entryPrice, stopLoss, tp1, tp2, tp3 to null.
3. If an indicator (such as RSI, MACD, or EMA 20/50/200) is NOT visibly drawn on the screenshot, mark its stance as "not_visible" and state clearly in Arabic that it is not visible on the chart. Do NOT pretend to know its value.
4. If the image is NOT a trading chart, or is too blurry/conflicting to read reliably, set "isClearChart" to false, "signal" to "WAIT", and explain clearly in Arabic what is missing or needed for a clearer capture.
5. Never promise profits, never claim certainty, and NEVER output win percentages or guaranteed success probabilities.
6. Only report BUY or SELL when visible price action, structure, and available indicators clearly align; otherwise return WAIT.
7. Be concise, objective, and grounded. Keep each array item crisp (1 sentence max).`;

function sanitizeText(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.replace(/[\u0000-\u001F\u007F]/g, ' ').trim().slice(0, maxLen);
}

function classifyGeminiError(err: unknown): {status: number; code: string; message: string} {
  const anyErr = err as {status?: number; message?: string; code?: string} | null;
  const rawMessage = String(anyErr?.message ?? '');
  const status = typeof anyErr?.status === 'number' ? anyErr.status : 0;

  if (status === 401 || status === 403 || /API_KEY_INVALID|PERMISSION_DENIED/i.test(rawMessage)) {
    return {
      status: 503,
      code: 'KEY_INVALID',
      message: 'مفتاح خدمة الذكاء الاصطناعي غير صالح أو لا يملك الصلاحية. يرجى التحقق منه في إعدادات الأسرار على الخادم.',
    };
  }
  if (status === 429 || /RESOURCE_EXHAUSTED|quota/i.test(rawMessage)) {
    return {
      status: 429,
      code: 'RATE_LIMITED',
      message: 'تم الوصول إلى الحد المؤقت لخدمة التحليل الذكي. يرجى الانتظار قليلاً والمحاولة مرة أخرى.',
    };
  }
  if (status === 404 || /NOT_FOUND/i.test(rawMessage)) {
    return {
      status: 502,
      code: 'MODEL_UNAVAILABLE',
      message: 'نموذج تحليل الصور غير متاح حالياً. يرجى المحاولة لاحقاً.',
    };
  }
  if (status === 400 || /INVALID_ARGUMENT/i.test(rawMessage)) {
    return {
      status: 400,
      code: 'BAD_IMAGE',
      message: 'تعذر قراءة الصورة المرسلة. يرجى رفع لقطة شاشة واضحة بصيغة PNG أو JPG أو WebP.',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: 'تعذر الاتصال بخدمة التحليل الذكي حالياً. يرجى التحقق من الاتصال والمحاولة مجدداً.',
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Basic security headers compatible with iframe & TradingView embeds
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ok: true, timestamp: new Date().toISOString()});
  });

  app.get('/api/status', (_req: Request, res: Response) => {
    const aiReady = Boolean(getGeminiClient());
    res.json({
      aiVisionAvailable: aiReady,
      message: aiReady
        ? 'خدمة تحليل الشارت بالذكاء الاصطناعي جاهزة.'
        : 'خدمة التحليل الذكي غير مفعلة حالياً لعدم توفر مفتاح الخادم.',
    });
  });

  // Dedicated JSON parser with size cap only for image analysis endpoint
  app.post(
    '/api/analyze-chart',
    express.json({limit: '10mb'}),
    async (req: Request, res: Response) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (!checkRateLimit(clientIp)) {
        res.status(429).json({
          error: 'TOO_MANY_REQUESTS',
          message: 'تم إرسال عدة طلبات متتالية. يرجى الانتظار دقيقة ثم المحاولة مرة أخرى.',
        });
        return;
      }

      const ai = getGeminiClient();
      if (!ai) {
        res.status(503).json({
          error: 'AI_UNAVAILABLE',
          message:
            'خدمة التحليل الذكي بالرؤية غير متوفرة حالياً لأن مفتاح الخادم غير مضبوط في الإعدادات (Settings > Secrets). يمكنك متابعة استخدام الشارت الحي وحاسبة المخاطر.',
        });
        return;
      }

      const body = req.body as Record<string, unknown> | undefined;
      if (!body || typeof body !== 'object') {
        res.status(400).json({
          error: 'INVALID_BODY',
          message: 'البيانات المرسلة غير صالحة.',
        });
        return;
      }

      const rawImage = typeof body.imageBase64 === 'string' ? body.imageBase64.trim() : '';
      const rawMime = typeof body.mimeType === 'string' ? body.mimeType.trim().toLowerCase() : '';
      const symbolHint = sanitizeText(body.symbol, 24) || 'Auto-detect';
      const timeframeKey = sanitizeText(body.timeframe, 16) || 'unknown';
      const userNote = sanitizeText(body.note, 300);

      if (!ALLOWED_MIME_TYPES.has(rawMime)) {
        res.status(400).json({
          error: 'UNSUPPORTED_MIME',
          message: 'صيغة الصورة غير مدعومة. الصيغ المدعومة هي JPG و PNG و WebP فقط.',
        });
        return;
      }

      // Strip data URL prefix if accidentally included
      const cleanedBase64 = rawImage.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      if (!cleanedBase64 || cleanedBase64.length < 100) {
        res.status(400).json({
          error: 'EMPTY_IMAGE',
          message: 'لم يتم إرفاق صورة صالحة للتحليل.',
        });
        return;
      }
      if (cleanedBase64.length > MAX_IMAGE_BASE64_LENGTH) {
        res.status(413).json({
          error: 'IMAGE_TOO_LARGE',
          message: 'حجم الصورة كبير جداً. يرجى اختيار صورة أصغر من 6 ميجابايت.',
        });
        return;
      }
      if (!/^[A-Za-z0-9+/=\r\n]+$/.test(cleanedBase64)) {
        res.status(400).json({
          error: 'INVALID_BASE64',
          message: 'بيانات الصورة غير صالحة.',
        });
        return;
      }

      const timeframeDesc = ALLOWED_TIMEFRAMES.get(timeframeKey) ?? 'Auto-detect from screenshot';
      const promptLines = [
        'Analyze this trading chart image conservatively for a mobile trader using TRADING KEY.',
        `User-selected market hint: ${symbolHint}`,
        `User-selected timeframe hint: ${timeframeDesc}`,
        userNote ? `Trader focus note: ${userNote}` : '',
        'Check candlestick structure, patterns, trend direction, support/resistance levels ONLY if legible on the price axis, and visible indicators (EMA 20, EMA 50, EMA 200, RSI, MACD).',
        'Include indicatorChecks covering: هيكل الاتجاه العام, المتوسطات المتحركة (EMA 20/50/200), مؤشر RSI, مؤشر MACD, الدعوم والمقاومات, نماذج الشموع اليابانية.',
        'Remember: never invent prices, never promise profits, return WAIT if unclear or conflicting.',
      ]
        .filter(Boolean)
        .join('\n');

      try {
        const interaction = await ai.interactions.create({
          model: 'gemini-helium',
          system_instruction: SYSTEM_INSTRUCTION,
          input: [
            {
              type: 'image',
              mime_type: rawMime,
              data: cleanedBase64,
            },
            {
              type: 'text',
              text: promptLines,
            },
          ],
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: CHART_ANALYSIS_SCHEMA,
          },
          store: false,
        });

        const outputText = interaction.output_text?.trim();
        if (!outputText) {
          res.status(502).json({
            error: 'EMPTY_RESPONSE',
            message: 'لم يرجع نموذج الذكاء الاصطناعي نتيجة قابلة للقراءة. يرجى المحاولة بصورة أوضح.',
          });
          return;
        }

        const parsed = JSON.parse(outputText) as Record<string, unknown>;
        const normalizePrice = (v: unknown): string | null => {
          if (typeof v !== 'string') return null;
          const trimmed = v.trim();
          if (!trimmed || /^null|none|n\/a|غير واضح|غير محدد$/i.test(trimmed)) return null;
          return trimmed;
        };
        const isPriceUnreadable = parsed.priceVisibility === 'unreadable';
        const normalizedAnalysis = {
          ...parsed,
          supportLevels: isPriceUnreadable ? [] : (Array.isArray(parsed.supportLevels) ? parsed.supportLevels : []),
          resistanceLevels: isPriceUnreadable ? [] : (Array.isArray(parsed.resistanceLevels) ? parsed.resistanceLevels : []),
          entryPrice: isPriceUnreadable ? null : normalizePrice(parsed.entryPrice),
          stopLoss: isPriceUnreadable ? null : normalizePrice(parsed.stopLoss),
          tp1: isPriceUnreadable ? null : normalizePrice(parsed.tp1),
          tp2: isPriceUnreadable ? null : normalizePrice(parsed.tp2),
          tp3: isPriceUnreadable ? null : normalizePrice(parsed.tp3),
        };
        res.json({
          analysis: normalizedAnalysis,
          analyzedAt: new Date().toISOString(),
        });
      } catch (err) {
        const classified = classifyGeminiError(err);
        console.error('[analyze-chart] Gemini error:', classified.code, err instanceof Error ? err.message : err);
        res.status(classified.status).json({
          error: classified.code,
          message: classified.message,
        });
      }
    },
  );

  // Return clean JSON for unknown /api routes
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({error: 'NOT_FOUND', message: 'المسار المطلوب غير موجود.'});
  });

  if (!isProduction) {
    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {middlewareMode: true},
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, __dirname.endsWith('dist') ? '.' : 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.use((req: Request, res: Response, next: NextFunction) => {
        if (req.method !== 'GET' || req.path.startsWith('/api')) {
          next();
          return;
        }
        const indexPath = path.join(distDir, 'index.html');
        if (fs.existsSync(indexPath)) {
          res.sendFile(indexPath);
        } else {
          next();
        }
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`TRADING KEY server running on http://0.0.0.0:${PORT} (${isProduction ? 'production' : 'development'})`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
