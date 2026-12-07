import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { GoogleGenAI, Type } from '@google/genai';
import type { z } from 'zod';
import {
  analyzeBody, editBody, humanizeBody, metaBody, portalSyncBody, researchBody, researchChatBody,
  sessionLoginBody, slugBody, tradeNewsBody, validateAioBody, workspaceBody,
} from './server/apiSchemas';
import { jsonLimits, requireNoBody, validateJsonBody } from './server/apiValidation';
import { assignRequestId, logServerFailure, RequestFailure, respondToError } from './server/httpErrors';
import { apiCors, securityHeaders, trustedProxyHops } from './server/httpSecurity';
import { createRateLimits } from './server/rateLimits';
import { createSessionService } from './server/session';
import { createWorkspaceHandlers } from './server/workspace';
import { validateAioArticle } from './src/services/aioValidator';
import { validatePortalSync } from './src/services/portalSyncValidator';
import {
  isTradeMarketHeadline,
  normalizeTradeMarketCategory,
  TRADE_MARKET_CATEGORIES,
} from './src/services/tradeNewsFilter';
import { buildPageSlug, buildPostSlug, ensureSlugFromTitle } from './src/utils/slugify';
import { normalizeHttpUrl } from './src/utils/renderUrls';

dotenv.config({ quiet: true });

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const firebaseConfigPath = path.resolve(__dirname, 'firebase-applet-config.json');

const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
if (!geminiApiKey || geminiApiKey === 'MY_GEMINI_API_KEY') {
  throw new Error('Set GEMINI_API_KEY in the server environment before starting NewsPulse AI.');
}

const portSetting = process.env.PORT?.trim() || '3000';
const port = Number(portSetting);
if (!/^\d+$/.test(portSetting) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer from 1 to 65535.');
}

const isProduction = process.argv.includes('--production') || process.env.NODE_ENV === 'production';
if (isProduction && (process.env.FIREBASE_AUTH_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_HOST)) {
  throw new Error('Unset Firebase emulator hosts before starting a production server.');
}
const host = process.env.HOST?.trim() || (isProduction ? '0.0.0.0' : '127.0.0.1');
const app = express();
if (isProduction) app.set('env', 'production');
app.disable('x-powered-by');
app.set('trust proxy', trustedProxyHops());
const sessions = createSessionService(firebaseConfigPath, isProduction);
const requireSession = sessions.requireSession();
const corsMiddleware = apiCors();
const limits = await createRateLimits().catch((error: unknown) => {
  logServerFailure('rate-limit.startup', error);
  process.exit(1);
});
const requireGeminiAccess = (schema: z.ZodType, size: typeof jsonLimits[keyof typeof jsonLimits]) => [
  limits.geminiAdmission, requireSession, sessions.requireOrigin, validateJsonBody(schema, size), limits.geminiUser,
];
const workspace = createWorkspaceHandlers(() => sessions.services().db);
const adminRouter = express.Router();

app.use(assignRequestId, securityHeaders(firebaseConfigPath, isProduction));
app.use('/api', corsMiddleware, limits.global, (req, res, next) => {
  if (req.method === 'OPTIONS' && req.get('Access-Control-Request-Method') && res.hasHeader('Access-Control-Allow-Origin')) {
    res.status(204).end();
    return;
  }
  next();
});

const privateSegments = [
  /^(?:\.env(?:\..*)?|\.git|\.impeccable|\.npmrc|\.yarnrc(?:\.yml)?|id_(?:rsa|dsa|ecdsa|ed25519)|secrets?|backups?|logs?|server)$/i,
  /^(?:server\.(?:ts|[cm]?js)|firebase-(?:applet-config|blueprint)\.json|firestore\.rules(?:\.test\.ts)?)$/i,
  /^(?:(?:package(?:-lock)?|tsconfig(?:\.[^/]+)?)\.json|(?:bun|yarn|pnpm)\.lockb?)$/i,
  /\.config\.[^.]+$|service[-_]?account[^/]*\.json$/i,
  /(?:\.(?:pem|key|p12|pfx|jks|bak|backup|orig|old|sql|zip|tgz|tar|gz)|~)$/i,
  /\.log(?:\.[^.]+)*$/i,
];
app.use((req, res, next) => {
  let pathname: string;
  try {
    pathname = decodeURIComponent(req.path).replace(/\\/g, '/');
  } catch {
    if (/^\/api(?:\/|$)/i.test(req.path)) res.status(400).json({ error: 'Invalid request path.' });
    else res.sendStatus(400);
    return;
  }

  const privatePath = pathname.split('/').some((segment) =>
    privateSegments.some((pattern) => pattern.test(segment)) ||
    (isProduction && (segment.startsWith('.') || /\.map$/i.test(segment)))
  );
  if (privatePath) {
    if (/^\/api(?:\/|$)/i.test(pathname)) res.status(404).json({ error: 'API route not found.' });
    else res.sendStatus(404);
    return;
  }

  next();
});

app.use(sessions.adminApiPrefix, sessions.requireSession(true), sessions.requireAdmin, limits.admin, adminRouter);
app.post('/api/session/login', sessions.requireOrigin, limits.login, validateJsonBody(sessionLoginBody), sessions.login);
app.get('/api/session', limits.session, requireSession, requireNoBody, sessions.status);
app.post('/api/session/logout', limits.session, sessions.requireOrigin, requireNoBody, sessions.logout);
app.get('/api/workspace', limits.workspace, requireSession, requireNoBody, workspace.requireAccount, workspace.read);
app.put('/api/workspace', limits.workspace, requireSession, sessions.requireOrigin, workspace.requireAccount, validateJsonBody(workspaceBody, jsonLimits.workspace), workspace.write);

function getGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: geminiApiKey,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

const MODEL_ID = 'gemini-4-hydrogen';

app.post('/api/ai/edit', ...requireGeminiAccess(editBody, jsonLimits.article), async (req, res) => {
  try {
    const { action, headline, body, prompt, newsType, tone, provider } = req.body as z.output<typeof editBody>;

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
  } catch (error) {
    throw new RequestFailure(500, 'gemini.edit', 'AI generation failed.', error);
  }
});

app.post('/api/ai/research', ...requireGeminiAccess(researchBody, jsonLimits.research), async (req, res) => {
  try {
    const { source, query, provider } = req.body as z.output<typeof researchBody>;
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
  } catch (error) {
    throw new RequestFailure(500, 'gemini.research', 'Research verification failed.', error);
  }
});

app.post('/api/ai/meta', ...requireGeminiAccess(metaBody, jsonLimits.article), async (req, res) => {
  try {
    const { headline, body, categories, catalogs } = req.body as z.output<typeof metaBody>;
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
  } catch (error) {
    throw new RequestFailure(500, 'gemini.meta', 'SEO metadata generation failed.', error);
  }
});

app.post('/api/ai/analyze', ...requireGeminiAccess(analyzeBody, jsonLimits.article), async (req, res) => {
  try {
    const { timeframe, totalStories, desksSummary } = req.body as z.output<typeof analyzeBody>;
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
  } catch (error) {
    throw new RequestFailure(500, 'gemini.analyze', 'Diagnostic analysis failed.', error);
  }
});

const CHAT_ROLE_INSTRUCTIONS: Record<NonNullable<z.output<typeof researchChatBody>['roleKey']>, string> = {
  analyst:
    'You are NewsPulse AI\'s Senior Investigative Research Analyst in the Research Room. Help journalists evaluate story angles, cross-check primary sources, identify key stakeholders, flag unsupported assertions, and structure crisp editorial briefs. Be concise, rigorous, and clear about what still requires primary verification.',
  verifier:
    'You are NewsPulse AI\'s Fact-Checking & Verification Specialist. Scrutinize claims, timelines, statistics, and source URLs supplied by reporters. Distinguish established consensus facts from unverified claims, suggest concrete primary records to check (regulatory filings, court dockets, official releases, peer-reviewed papers), and flag contradictions.',
  strategist:
    'You are NewsPulse AI\'s Policy, Markets & Data Research Strategist. Distill complex regulations, macro trends, and technical reports into sharp editorial angles, tough interview questions, and structured reporting outlines.',
  wire:
    'You are NewsPulse AI\'s Rapid Wire & Breaking Brief Desk. Deliver fast, scannable summaries, 3-bullet backgrounders, headline options, and immediate follow-up angles for time-sensitive coverage.',
};

app.post('/api/ai/research-chat', ...requireGeminiAccess(researchChatBody, jsonLimits.large), async (req, res) => {
  try {
    const { message, history = [], model = MODEL_ID, roleKey = 'analyst', roomContext } = req.body as z.output<typeof researchChatBody>;
    const baseInstruction = CHAT_ROLE_INSTRUCTIONS[roleKey];

    const contextLines: string[] = [];
    if (roomContext?.desk) contextLines.push(`Active Desk: ${roomContext.desk}`);
    if (roomContext?.topic) contextLines.push(`Draft Brief Topic: ${roomContext.topic}`);
    if (roomContext?.sourceUrls) {
      contextLines.push(`Draft Reference URLs:\n${roomContext.sourceUrls}`);
    }
    if (roomContext?.queuedTopics?.length) {
      contextLines.push(
        `Tomorrow's Scheduled Queue:\n- ${roomContext.queuedTopics.join('\n- ')}`
      );
    }

    const systemInstruction =
      contextLines.length > 0
        ? `${baseInstruction}\n\nCurrent Research Room Context:\n${contextLines.join('\n')}`
        : baseInstruction;

    const normalizedHistory = history
      .filter(({ text }) => text.trim().length > 0)
      .map(({ role, text }) => ({ role, parts: [{ text }] }));

    const ai = getGeminiClient();

    const chat = ai.chats.create({
      model,
      config: {
        systemInstruction,
      },
      history: normalizedHistory,
    });

    const stream = await chat.sendMessageStream({
      message: message.trim(),
    });

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store, no-transform');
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
    const rawMessage = err instanceof Error ? err.message : '';
    let friendlyMessage = 'Research chat request failed.';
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
      logServerFailure('gemini.chat-stream', err, res, 500);
      if (!res.destroyed && !res.writableEnded) res.end(`data: ${JSON.stringify({ error: friendlyMessage })}\n\n`);
    } else {
      throw new RequestFailure(500, 'gemini.chat', friendlyMessage, err);
    }
  }
});

app.post('/api/ai/validate-aio', limits.publicValidation, validateJsonBody(validateAioBody, jsonLimits.article), (req, res) => {
  const { headline, body, tone, newsType, companyName } = req.body as z.output<typeof validateAioBody>;
  res.json(validateAioArticle({
    headline: headline || '',
    body: body || '',
    tone: tone || 'Objective',
    newsType: newsType || 'Breaking News',
    companyName: companyName || 'NewsPulse Media Group',
  }));
});

app.post('/api/ai/humanize-aio', ...requireGeminiAccess(humanizeBody, jsonLimits.article), async (req, res) => {
  try {
    const { headline, body, tone, companyName, flaggedPhrases } = req.body as z.output<typeof humanizeBody>;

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
  } catch (error) {
    throw new RequestFailure(500, 'gemini.humanize', 'AI humanize rewrite failed.', error);
  }
});

app.get('/api/health', requireNoBody, (_req, res) => {
  res.json({
    ok: true,
    service: 'newspulse-editorial-os',
    timestamp: new Date().toISOString(),
  });
});

app.get('/api/config/status', requireNoBody, (_req, res) => {
  let ssoConfigured = false;
  try {
    const config = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));
    ssoConfigured = Boolean(config.projectId && config.projectId !== 'remixed-project-id' && config.authDomain);
  } catch {
    // The public readiness response contains only service flags.
  }
  res.set('Cache-Control', 'no-store').json({ ok: true, geminiConfigured: true, ssoConfigured });
});

adminRouter.get('/config/status', requireNoBody, (_req, res) => {
  const appUrl = (process.env.APP_URL || '').trim();
  const rawAllowedDomains = (process.env.SSO_ALLOWED_DOMAINS || '').trim();
  const ssoAllowedDomains = rawAllowedDomains
    ? rawAllowedDomains
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean)
    : [];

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

  if (!fs.existsSync(firebaseConfigPath)) {
    configIssues.push({
      code: 'FIREBASE_CONFIG_MISSING',
      severity: 'error',
      title: 'Firebase configuration file missing',
      detail: 'firebase-applet-config.json was not found on the server.',
      remediation: 'Provision Firebase Authentication and Firestore so firebase-applet-config.json is generated.',
    });
  } else {
    try {
      const raw = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf-8')) as {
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
    geminiConfigured: true,
    appUrlConfigured,
    ssoConfigured,
    databaseConfigured,
    ssoAllowedDomains,
    configIssues,
    routesCount: 18,
    serverTimestamp: new Date().toISOString(),
  });
});

app.post('/api/utils/slug', limits.publicValidation, validateJsonBody(slugBody), (req, res) => {
  const { title, category, type, currentSlug } = req.body as z.output<typeof slugBody>;
  const trimmedTitle = title.trim();
  const trimmedCategory = category?.trim();

  let slug: string;
  if (currentSlug) {
    slug = ensureSlugFromTitle(currentSlug, trimmedTitle, type === 'page' ? undefined : trimmedCategory);
  } else if (type === 'page') {
    slug = buildPageSlug(trimmedTitle);
  } else {
    slug = buildPostSlug(trimmedTitle, trimmedCategory);
  }

  res.json({ slug });
});

app.post('/api/ai/trade-news', ...requireGeminiAccess(tradeNewsBody, jsonLimits.small), async (req, res) => {
  try {
    const { markets, count: targetCount = 8 } = req.body as z.output<typeof tradeNewsBody>;
    const selectedMarkets = markets?.length ? markets : TRADE_MARKET_CATEGORIES;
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
      const uri = normalizeHttpUrl(chunk.web?.uri);
      const title = chunk.web?.title || 'Market Source';
      if (uri && !seenUrls.has(uri)) {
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
    const rawMessage = err instanceof Error ? err.message : '';
    let friendlyMessage = 'AI trade news discovery failed.';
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
    throw new RequestFailure(500, 'gemini.trade-news', friendlyMessage, err);
  }
});

app.post('/api/validate-portal-sync', limits.publicValidation, validateJsonBody(portalSyncBody, jsonLimits.large), (req, res) => {
  res.json(validatePortalSync(req.body as z.output<typeof portalSyncBody>));
});

app.all(['/api', '/api/{*splat}'], (_req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    const staticOptions = { dotfiles: 'deny' as const, index: false as const, redirect: false };
    app.use('/assets', (req, res, next) => {
      if (!/\.(?:[cm]?js|css|svg|png|jpe?g|webp|avif|gif|ico|woff2?|ttf|otf)$/i.test(req.path)) {
        res.sendStatus(404);
        return;
      }
      next();
    }, express.static(path.join(distDir, 'assets'), staticOptions));
    app.use('/src/assets/images', (req, res, next) => {
      if (!/\.(?:png|jpe?g|webp|avif|gif)$/i.test(req.path)) {
        res.sendStatus(404);
        return;
      }
      next();
    }, express.static(path.join(distDir, 'src/assets/images'), staticOptions));
    app.get('/{*splat}', (req, res) => {
      if (req.path !== '/index.html' && path.posix.extname(req.path)) {
        res.sendStatus(404);
        return;
      }
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.use(respondToError);

  app.listen(port, host, (error) => {
    if (error) {
      logServerFailure('http.listen', error);
      process.exit(1);
    }
    console.log(`NewsPulse AI Editorial OS listening on http://${host}:${port}`);
  });
}

void startServer().catch((error: unknown) => {
  logServerFailure('http.startup', error);
  process.exit(1);
});
