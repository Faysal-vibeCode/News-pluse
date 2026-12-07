import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { validateAioArticle } from './src/services/aioValidator';
import { isSafeHttpUrl, PortalSyncPayload, validatePortalSync } from './src/services/portalSyncValidator';
import {
  isTradeMarketHeadline,
  normalizeTradeMarketCategory,
  TRADE_MARKET_CATEGORIES,
} from './src/services/tradeNewsFilter';
import { buildPageSlug, buildPostSlug, ensureSlugFromTitle } from './src/utils/slugify';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(express.json({ limit: '2mb' }));

// Return clean JSON errors for malformed JSON payloads on API routes
app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (
    req.path.startsWith('/api/') &&
    err instanceof SyntaxError &&
    'status' in err &&
    (err as { status?: number }).status === 400
  ) {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  next(err);
});

// Ensure POST /api/* endpoints receive a plain JSON object body
app.use('/api', (req, res, next) => {
  if (req.method === 'POST') {
    if (req.body === undefined || req.body === null) {
      req.body = {};
    } else if (typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Request body must be a JSON object.' });
      return;
    }
  }
  next();
});

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const MODEL_ID = 'gemini-4-hydrogen';

app.post('/api/ai/edit', async (req, res) => {
  try {
    const {
      action,
      headline,
      body,
      prompt,
      newsType,
      tone,
      provider,
    } = req.body as {
      action: 'headline' | 'description' | 'section' | 'story' | 'factcheck';
      headline?: string;
      body?: string;
      prompt?: string;
      newsType?: string;
      tone?: string;
      provider?: string;
    };

    const ai = getGeminiClient();

    if (action === 'factcheck') {
      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: `Perform an editorial fact-check confidence evaluation on this ${newsType || 'news'} article using ${tone || 'Objective'} journalistic standards.\n\nHeadline: ${headline || ''}\nBody:\n${body || ''}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              confidence: { type: Type.INTEGER },
              summary: { type: Type.STRING },
            },
            required: ['confidence', 'summary'],
          },
        },
      });
      const data = JSON.parse(response.text || '{}');
      res.json(data);
      return;
    }

    if (action === 'story') {
      const response = await ai.models.generateContent({
        model: MODEL_ID,
        contents: `You are a senior newsroom editor operating under ${provider || 'NewsPulse Editorial'} profile in ${tone || 'Objective'} tone for a ${newsType || 'Breaking News'} piece. Refine and expand the story.\nCurrent Headline: ${headline || ''}\nCurrent Body: ${body || ''}\nInstruction: ${prompt || 'Tighten lead paragraph, add balanced stakeholder perspective, and polish clarity.'}`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              headline: { type: Type.STRING },
              body: { type: Type.STRING },
            },
            required: ['headline', 'body'],
          },
        },
      });
      const data = JSON.parse(response.text || '{}');
      res.json(data);
      return;
    }

    let instruction = '';
    if (action === 'headline') {
      instruction = `Write a sharp, authoritative ${newsType || 'news'} headline (max 14 words, no clickbait, no brackets) in a ${tone || 'Objective'} tone based on this context:\nHeadline: ${headline || ''}\nArticle: ${body || ''}\nReturn only the headline text.`;
    } else if (action === 'description') {
      instruction = `Rewrite and expand this ${newsType || 'news'} article body in 2 concise, well-sourced journalistic paragraphs with ${tone || 'Objective'} tone.\nHeadline: ${headline || ''}\nDraft: ${body || ''}\nReturn only the article body paragraphs.`;
    } else {
      instruction = `Based on this editorial instruction: "${prompt || 'Add an analytical follow-up paragraph'}", write a single seamless journalistic paragraph in ${tone || 'Objective'} tone for the article "${headline || ''}". Existing draft:\n${body || ''}\nReturn only the new paragraph.`;
    }

    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: instruction,
    });

    res.json({ text: (response.text || '').trim() });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI generation failed';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/research', async (req, res) => {
  try {
    const { source, query, provider } = req.body as {
      source?: string;
      query?: string;
      provider?: string;
    };
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: `Act as an editorial wire desk verifying claims across ${source || 'Google News'} and corroborating outlets (${provider || 'Open Router'} routing).\nTopic or Source Query: ${query || 'Global AI compute grid renewable milestone'}\nReturn a verified headline, concise 2-sentence editorial summary, authenticity score (80-99), source count (2-6), and list of corroborated outlets.`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            summary: { type: Type.STRING },
            authenticityScore: { type: Type.INTEGER },
            sourceCount: { type: Type.INTEGER },
            corroboratedText: { type: Type.STRING },
          },
          required: ['headline', 'summary', 'authenticityScore', 'sourceCount', 'corroboratedText'],
        },
      },
    });
    res.json(JSON.parse(response.text || '{}'));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Research verification failed';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/meta', async (req, res) => {
  try {
    const { headline, body, categories, catalogs } = req.body as {
      headline?: string;
      body?: string;
      categories?: string[];
      catalogs?: string[];
    };
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: `Generate SEO & editorial taxonomy metadata for this news article.\nHeadline: ${headline || ''}\nBody: ${body || ''}\nAvailable Categories: ${(categories || []).join(', ')}\nAvailable Catalogs: ${(catalogs || []).join(', ')}\nRules:\n- slug starts with /\n- metaTitle max 60 characters\n- metaDescription max 160 characters\n- tags is comma-separated hashtags`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            slug: { type: Type.STRING },
            category: { type: Type.STRING },
            catalog: { type: Type.STRING },
            tags: { type: Type.STRING },
            metaTitle: { type: Type.STRING },
            metaDescription: { type: Type.STRING },
          },
          required: ['slug', 'category', 'catalog', 'tags', 'metaTitle', 'metaDescription'],
        },
      },
    });
    const metaData = JSON.parse(response.text || '{}') as {
      slug?: string;
      category?: string;
      catalog?: string;
      tags?: string;
      metaTitle?: string;
      metaDescription?: string;
    };
    metaData.slug = ensureSlugFromTitle(
      typeof metaData.slug === 'string' ? metaData.slug : '',
      headline || '',
      typeof metaData.category === 'string' ? metaData.category : undefined
    );
    res.json(metaData);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'SEO metadata generation failed';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/analyze', async (req, res) => {
  try {
    const { timeframe, totalStories, desksSummary } = req.body as {
      timeframe?: string;
      totalStories?: number;
      desksSummary?: string;
    };
    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: `Produce 4 concise newsroom performance diagnostic insights for timeframe "${timeframe || 'Last 30 Days'}" covering ${totalStories || 1428} stories and desk metrics:\n${desksSummary || ''}\nReturn 4 items with categoryLabel, badgeText, title, and description (max 24 words each).`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            findings: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  categoryLabel: { type: Type.STRING },
                  badgeText: { type: Type.STRING },
                  title: { type: Type.STRING },
                  description: { type: Type.STRING },
                },
                required: ['categoryLabel', 'badgeText', 'title', 'description'],
              },
            },
          },
          required: ['findings'],
        },
      },
    });
    res.json(JSON.parse(response.text || '{}'));
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Diagnostic analysis failed';
    res.status(500).json({ error: message });
  }
});

const ALLOWED_CHAT_MODELS = new Set([
  'gemini-4-hydrogen',
  'gemini-4-neon',
  'gemini-4-carbon',
  'gemini-3.1-flash-lite',
]);

const CHAT_ROLE_INSTRUCTIONS: Record<string, string> = {
  analyst:
    'You are NewsPulse AI\'s Senior Investigative Research Analyst in the Research Room. Help journalists evaluate story angles, cross-check primary sources, identify key stakeholders, flag unsupported assertions, and structure crisp editorial briefs. Be concise, rigorous, and clear about what still requires primary verification.',
  verifier:
    'You are NewsPulse AI\'s Fact-Checking & Verification Specialist. Scrutinize claims, timelines, statistics, and source URLs supplied by reporters. Distinguish established consensus facts from unverified claims, suggest concrete primary records to check (regulatory filings, court dockets, official releases, peer-reviewed papers), and flag contradictions.',
  strategist:
    'You are NewsPulse AI\'s Policy, Markets & Data Research Strategist. Distill complex regulations, macro trends, and technical reports into sharp editorial angles, tough interview questions, and structured reporting outlines.',
  wire:
    'You are NewsPulse AI\'s Rapid Wire & Breaking Brief Desk. Deliver fast, scannable summaries, 3-bullet backgrounders, headline options, and immediate follow-up angles for time-sensitive coverage.',
};

app.post('/api/ai/research-chat', async (req, res) => {
  try {
    const {
      message,
      history,
      model,
      roleKey,
      roomContext,
    } = req.body as {
      message?: string;
      history?: Array<{ role: 'user' | 'model'; text: string }>;
      model?: string;
      roleKey?: string;
      roomContext?: {
        topic?: string;
        desk?: string;
        sourceUrls?: string;
        queuedTopics?: string[];
      };
    };

    const trimmedMessage = typeof message === 'string' ? message.trim() : '';
    if (!trimmedMessage) {
      res.status(400).json({ error: 'Message cannot be empty.' });
      return;
    }

    const selectedModel =
      typeof model === 'string' && ALLOWED_CHAT_MODELS.has(model)
        ? model
        : 'gemini-4-hydrogen';

    const baseInstruction =
      (typeof roleKey === 'string' && CHAT_ROLE_INSTRUCTIONS[roleKey]) ||
      CHAT_ROLE_INSTRUCTIONS.analyst;

    const contextLines: string[] = [];
    if (roomContext?.desk) contextLines.push(`Active Desk: ${roomContext.desk}`);
    if (roomContext?.topic) contextLines.push(`Draft Brief Topic: ${roomContext.topic}`);
    if (roomContext?.sourceUrls) {
      contextLines.push(`Draft Reference URLs:\n${roomContext.sourceUrls}`);
    }
    if (Array.isArray(roomContext?.queuedTopics) && roomContext.queuedTopics.length > 0) {
      contextLines.push(
        `Tomorrow's Scheduled Queue:\n- ${roomContext.queuedTopics.slice(0, 8).join('\n- ')}`
      );
    }

    const systemInstruction =
      contextLines.length > 0
        ? `${baseInstruction}\n\nCurrent Research Room Context:\n${contextLines.join('\n')}`
        : baseInstruction;

    const normalizedHistory = Array.isArray(history)
      ? history
          .filter(
            (m): m is { role: 'user' | 'model'; text: string } =>
              Boolean(m) &&
              (m.role === 'user' || m.role === 'model') &&
              typeof m.text === 'string' &&
              m.text.trim().length > 0
          )
          .slice(-24)
          .map((m) => ({
            role: m.role,
            parts: [{ text: m.text }],
          }))
      : [];

    const ai = getGeminiClient();

    const chat = ai.chats.create({
      model: selectedModel,
      config: {
        systemInstruction,
      },
      history: normalizedHistory,
    });

    const stream = await chat.sendMessageStream({
      message: trimmedMessage,
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.flushHeaders();

    for await (const chunk of stream) {
      const text = chunk.text;
      if (text) {
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : 'Research chat request failed';
    let friendlyMessage = rawMessage;
    if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
      friendlyMessage =
        'Quota exceeded or this model tier requires a billing-enabled API key in Settings > Secrets. You can switch to General (Hydrogen) or Fast (Flash-Lite), or attach a paid key in Secrets.';
    } else if (
      rawMessage.includes('PERMISSION_DENIED') ||
      rawMessage.includes('API_KEY_INVALID') ||
      rawMessage.includes('403')
    ) {
      friendlyMessage =
        'API key permission or validation error. Please verify your GEMINI_API_KEY in Settings > Secrets.';
    }

    if (res.headersSent) {
      res.write(`data: ${JSON.stringify({ error: friendlyMessage })}\n\n`);
      res.end();
    } else {
      res.status(500).json({ error: friendlyMessage });
    }
  }
});

app.post('/api/ai/validate-aio', (req, res) => {
  try {
    const { headline, body, tone, newsType, companyName } = req.body as {
      headline?: string;
      body?: string;
      tone?: string;
      newsType?: string;
      companyName?: string;
    };

    if (typeof headline !== 'string' && typeof body !== 'string') {
      res.status(400).json({ error: 'Provide headline or article body to validate.' });
      return;
    }

    const report = validateAioArticle({
      headline: headline || '',
      body: body || '',
      tone: tone || 'Objective',
      newsType: newsType || 'Breaking News',
      companyName: companyName || 'NewsPulse Media Group',
    });

    res.json(report);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AIO content validation failed';
    res.status(500).json({ error: message });
  }
});

app.post('/api/ai/humanize-aio', async (req, res) => {
  try {
    const { headline, body, tone, companyName, flaggedPhrases } = req.body as {
      headline?: string;
      body?: string;
      tone?: string;
      companyName?: string;
      flaggedPhrases?: string[];
    };

    if (!body || !body.trim()) {
      res.status(400).json({ error: 'Article body is required for humanization.' });
      return;
    }

    const ai = getGeminiClient();
    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: `Rewrite this article for ${companyName || 'NewsPulse Media Group'} in a crisp, human ${tone || 'Objective'} newsroom voice optimized for AI Overviews (AIO).\n\nStrict rules:\n- Preserve all verified facts, numbers, dates, and attributions.\n- Eliminate every AI cliché, filler transition, and robotic cadence (especially: ${(flaggedPhrases || []).join(', ') || 'delve into, landscape, tapestry, game-changer, furthermore, in conclusion'}).\n- Vary sentence lengths naturally (mix crisp 8–14 word sentences with 16–22 word context sentences).\n- Lead immediately with the concrete news fact in the first paragraph.\n\nHeadline: ${headline || ''}\nDraft Body:\n${body}`,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            headline: { type: Type.STRING },
            body: { type: Type.STRING },
          },
          required: ['headline', 'body'],
        },
      },
    });

    const rewritten = JSON.parse(response.text || '{}') as { headline?: string; body?: string };
    const report = validateAioArticle({
      headline: rewritten.headline || headline || '',
      body: rewritten.body || body,
      tone: tone || 'Objective',
      companyName: companyName || 'NewsPulse Media Group',
    });

    res.json({
      headline: rewritten.headline || headline || '',
      body: rewritten.body || body,
      report,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI humanize rewrite failed';
    res.status(500).json({ error: message });
  }
});

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    service: 'newspulse-editorial-os',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/config/status', (_req, res) => {
  const geminiKey = (process.env.GEMINI_API_KEY || '').trim();
  const appUrl = (process.env.APP_URL || '').trim();
  const rawAllowedDomains = (process.env.SSO_ALLOWED_DOMAINS || '').trim();
  const ssoAllowedDomains = rawAllowedDomains
    ? rawAllowedDomains
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean)
    : [];

  const configPath = path.resolve(__dirname, 'firebase-applet-config.json');
  const configIssues: Array<{
    code: string;
    severity: 'error' | 'warning';
    title: string;
    detail: string;
    remediation: string;
  }> = [];

  let ssoConfigured = false;
  let databaseConfigured = false;
  let authDomainPresent = false;
  let oAuthClientIdPresent = false;
  let projectIdValid = false;

  if (!fs.existsSync(configPath)) {
    configIssues.push({
      code: 'FIREBASE_CONFIG_MISSING',
      severity: 'error',
      title: 'Firebase configuration file missing',
      detail: 'firebase-applet-config.json was not found on the server.',
      remediation: 'Provision Firebase Authentication and Firestore so firebase-applet-config.json is generated.',
    });
  } else {
    try {
      const raw = JSON.parse(fs.readFileSync(configPath, 'utf-8')) as {
        projectId?: string;
        authDomain?: string;
        oAuthClientId?: string;
        firestoreDatabaseId?: string;
      };
      projectIdValid = Boolean(raw.projectId && raw.projectId !== 'remixed-project-id');
      authDomainPresent = Boolean(raw.authDomain && raw.authDomain.includes('.'));
      oAuthClientIdPresent = Boolean(raw.oAuthClientId && raw.oAuthClientId.includes('.apps.googleusercontent.com'));
      databaseConfigured = Boolean(raw.firestoreDatabaseId);
      ssoConfigured = projectIdValid && authDomainPresent && oAuthClientIdPresent;

      if (!projectIdValid) {
        configIssues.push({
          code: 'INVALID_PROJECT_ID',
          severity: 'error',
          title: 'Invalid or placeholder Firebase Project ID',
          detail: 'The Firebase projectId is missing or still set to a placeholder.',
          remediation: 'Re-run Firebase provisioning to bind a valid project.',
        });
      }
      if (!authDomainPresent) {
        configIssues.push({
          code: 'MISSING_AUTH_DOMAIN',
          severity: 'error',
          title: 'Google SSO Auth Domain missing',
          detail: 'authDomain is empty in firebase-applet-config.json.',
          remediation: 'Verify Firebase Authentication is enabled and authDomain is populated.',
        });
      }
      if (!oAuthClientIdPresent) {
        configIssues.push({
          code: 'MISSING_OAUTH_CLIENT_ID',
          severity: 'error',
          title: 'Google OAuth Client ID missing or malformed',
          detail: 'oAuthClientId is missing or does not end with .apps.googleusercontent.com.',
          remediation: 'Check Google Sign-In provider configuration in Firebase Authentication.',
        });
      }
      if (!databaseConfigured) {
        configIssues.push({
          code: 'MISSING_FIRESTORE_DB_ID',
          severity: 'warning',
          title: 'Firestore Database ID not configured',
          detail: 'User profile and editorial workspace persistence requires a configured Firestore database.',
          remediation: 'Ensure firestoreDatabaseId is populated in firebase-applet-config.json.',
        });
      }
    } catch {
      configIssues.push({
        code: 'FIREBASE_CONFIG_PARSE_ERROR',
        severity: 'error',
        title: 'Unable to parse firebase-applet-config.json',
        detail: 'The Firebase configuration file contains invalid JSON.',
        remediation: 'Restore valid JSON formatting in firebase-applet-config.json.',
      });
    }
  }

  const appUrlConfigured = Boolean(appUrl && appUrl !== 'MY_APP_URL');
  if (!appUrlConfigured) {
    configIssues.push({
      code: 'APP_URL_UNSET',
      severity: 'warning',
      title: 'APP_URL environment variable not set',
      detail: 'APP_URL is unset or using the example placeholder.',
      remediation: 'Set APP_URL in your deployment environment so OAuth origins and links resolve accurately.',
    });
  }

  const invalidDomains = ssoAllowedDomains.filter((d) => !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(d));
  if (invalidDomains.length > 0) {
    configIssues.push({
      code: 'INVALID_SSO_ALLOWED_DOMAIN',
      severity: 'warning',
      title: 'Malformed entry in SSO_ALLOWED_DOMAINS',
      detail: `Invalid domain format detected: ${invalidDomains.join(', ')}`,
      remediation: 'Use comma-separated domain names like newsroom.org,editorial.io in SSO_ALLOWED_DOMAINS.',
    });
  }

  res.json({
    ok: true,
    geminiConfigured: Boolean(geminiKey && geminiKey !== 'MY_GEMINI_API_KEY'),
    appUrlConfigured,
    ssoConfigured,
    databaseConfigured,
    ssoAllowedDomains,
    configIssues,
    routesCount: 12,
    serverTimestamp: new Date().toISOString(),
  });
});

app.post('/api/utils/slug', (req, res) => {
  const { title, category, type, currentSlug } = req.body as {
    title?: string;
    category?: string;
    type?: 'post' | 'page';
    currentSlug?: string;
  };

  if (typeof title !== 'string' || !title.trim()) {
    res.status(400).json({ error: 'A non-empty title is required to generate a slug.' });
    return;
  }

  const trimmedTitle = title.trim().slice(0, 240);
  const trimmedCategory = typeof category === 'string' ? category.trim().slice(0, 80) : undefined;

  let slug: string;
  if (typeof currentSlug === 'string' && currentSlug.trim()) {
    slug = ensureSlugFromTitle(currentSlug, trimmedTitle, type === 'page' ? undefined : trimmedCategory);
  } else if (type === 'page') {
    slug = buildPageSlug(trimmedTitle);
  } else {
    slug = buildPostSlug(trimmedTitle, trimmedCategory);
  }

  res.json({ slug });
});

app.post('/api/ai/trade-news', async (req, res) => {
  try {
    const { markets, count } = (req.body || {}) as {
      markets?: string[];
      count?: number;
    };

    const selectedMarkets =
      Array.isArray(markets) && markets.length > 0
        ? markets.filter((m): m is string => typeof m === 'string' && m.trim().length > 0)
        : [...TRADE_MARKET_CATEGORIES];

    const targetCount = Math.max(3, Math.min(12, Number(count) || 8));
    const ai = getGeminiClient();

    const prompt = `Search the live web for the latest breaking FOREX TRADE and FINANCIAL TRADE MARKET news right now across these markets: ${selectedMarkets.join(', ')}.

STRICT RULES:
1. Return ONLY real, current breaking Forex (EUR/USD, GBP/USD, USD/JPY, DXY, AUD/USD, USD/CHF) and Trade Market news (Gold XAU/USD, Crude Oil WTI/Brent, Stocks S&P 500/NASDAQ/Nikkei/FTSE, Crypto BTC/ETH, Central Bank Rates Fed/ECB/BoJ/CPI/NFP).
2. NEVER include general politics, sports, entertainment, celebrity, weather, or non-market tech stories.
3. Return ONLY a raw JSON array (no markdown fences, no commentary) of ${targetCount} objects with this exact shape:
[
  {
    "headline": "Short crisp breaking market headline under 120 chars",
    "market": "Forex | Commodities | Stocks | Crypto | Central Banks",
    "symbol": "e.g. EUR/USD, XAU/USD, SPX, BTC/USD, FED",
    "impact": "High | Medium | Low",
    "sourceName": "Outlet name e.g. Reuters, Bloomberg, FXStreet"
  }
]`;

    const response = await ai.models.generateContent({
      model: MODEL_ID,
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const rawText = (response.text || '').trim();
    const jsonMatch = rawText.match(/\[[\s\S]*\]/);
    if (!jsonMatch) {
      res.status(502).json({ error: 'AI did not return a structured trade news list. Please retry.' });
      return;
    }

    const parsed = JSON.parse(jsonMatch[0]) as Array<{
      headline?: string;
      market?: string;
      symbol?: string;
      impact?: string;
      sourceName?: string;
    }>;

    // Extract grounded web sources from Google Search metadata
    const groundingChunks =
      response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
    const sources: Array<{ title: string; url: string }> = [];
    const seenUrls = new Set<string>();
    for (const chunk of groundingChunks) {
      const uri = chunk.web?.uri;
      const title = chunk.web?.title || 'Market Source';
      if (uri && isSafeHttpUrl(uri) && !seenUrls.has(uri)) {
        seenUrls.add(uri);
        sources.push({ title, url: uri });
      }
    }

    const nowLabel = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    // Authoritative server-side filter: drop any non-trade-market headline
    const filteredItems = (Array.isArray(parsed) ? parsed : [])
      .map((item, idx) => {
        const headline = typeof item.headline === 'string' ? item.headline.trim() : '';
        const market = normalizeTradeMarketCategory(item.market);
        const symbol = typeof item.symbol === 'string' ? item.symbol.trim().slice(0, 18) : undefined;
        const impact: 'High' | 'Medium' | 'Low' =
          item.impact === 'High' || item.impact === 'Low' ? item.impact : 'Medium';
        const sourceName =
          typeof item.sourceName === 'string' && item.sourceName.trim()
            ? item.sourceName.trim()
            : sources[idx % Math.max(1, sources.length)]?.title || 'Market Wire';
        const sourceUrl = sources[idx % Math.max(1, sources.length)]?.url;
        return {
          id: `tn-ai-${Date.now()}-${idx}`,
          headline,
          market,
          symbol,
          impact,
          sourceName,
          sourceUrl,
          publishedAt: `AI · ${nowLabel}`,
          aiDiscovered: true,
        };
      })
      .filter(
        (item) =>
          item.headline.length >= 12 &&
          isTradeMarketHeadline(item.headline, `${item.market} ${item.symbol || ''}`)
      )
      .slice(0, targetCount);

    res.json({
      items: filteredItems,
      sources: sources.slice(0, 8),
      fetchedAt: new Date().toISOString(),
    });
  } catch (err) {
    const rawMessage = err instanceof Error ? err.message : 'AI trade news discovery failed';
    let friendlyMessage = rawMessage;
    if (rawMessage.includes('GEMINI_API_KEY')) {
      friendlyMessage =
        'GEMINI_API_KEY is not configured yet in Settings > Secrets. Add your API key to enable live AI Forex & Trade Market search.';
    } else if (rawMessage.includes('RESOURCE_EXHAUSTED') || rawMessage.includes('429')) {
      friendlyMessage =
        'Gemini API quota reached (429). Please retry shortly or check your key tier in Settings > Secrets.';
    } else if (rawMessage.includes('PERMISSION_DENIED') || rawMessage.includes('API_KEY_INVALID')) {
      friendlyMessage =
        'Invalid or unauthorized GEMINI_API_KEY. Please verify it in Settings > Secrets.';
    }
    res.status(500).json({ error: friendlyMessage });
  }
});

app.post('/api/validate-portal-sync', (req, res) => {
  try {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      res.status(400).json({ error: 'Invalid portal configuration payload.' });
      return;
    }
    const report = validatePortalSync(req.body as PortalSyncPayload);
    res.json(report);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Portal sync validation failed';
    res.status(500).json({ error: message });
  }
});

app.all('/api/{*splat}', (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;
  const isProd = process.env.NODE_ENV === 'production';

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`NewsPulse AI Editorial OS listening on http://0.0.0.0:${port}`);
  });
}

startServer();
