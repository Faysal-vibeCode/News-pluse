import { z } from 'zod';
import { TRADE_MARKET_CATEGORIES } from '../src/services/tradeNewsFilter';
import { MAX_PNG_DATA_URL_LENGTH, normalizeHttpUrl } from '../src/utils/renderUrls';

const text = (max: number) => z.string().max(max);
const requiredText = (max: number) => text(max).refine((value) => value.trim().length > 0);
const nonNegativeCount = z.number().int().min(0).max(1_000_000_000);
const slug = text(240).regex(/^\/[a-z0-9/_-]*$/i);
const tone = z.enum(['Objective', 'Analytical', 'Urgent']);
const headline = text(240);
const articleBody = text(20_000);
const externalUrl = text(2048).refine((value) => normalizeHttpUrl(value) !== undefined);
const optionalExternalUrl = z.union([externalUrl, z.literal('')]).optional();
const market = z.enum(TRADE_MARKET_CATEGORIES);
const impact = z.enum(['High', 'Medium', 'Low']);

const category = z.object({ id: requiredText(128), name: requiredText(120), slug, postCount: nonNegativeCount });
const catalog = z.object({ id: requiredText(128), name: requiredText(120), typeLabel: text(80), storyCount: nonNegativeCount });
const menu = z.object({ id: requiredText(128), label: requiredText(120), placement: text(80), slug });
const footerSocial = z.object({ id: requiredText(128), platform: requiredText(80), url: externalUrl, faClass: text(120) });
const legalPage = z.object({ key: requiredText(128), label: requiredText(120), title: requiredText(240), slug, content: articleBody });

const sliderFields = {
  enabled: z.boolean(),
  speedSeconds: z.number().min(1).max(15),
  mode: z.enum(['slide', 'marquee']),
  pauseOnHover: z.boolean(),
  badgeLabel: text(80),
  autoIncludeLivePosts: z.boolean(),
  customTitles: z.array(z.object({
    id: requiredText(128), text: requiredText(500), category: text(80).optional(), symbol: text(32).optional(),
    impact: impact.optional(), sourceUrl: optionalExternalUrl, publishedAt: text(96).optional(),
    pinned: z.boolean().optional(), isOverride: z.boolean().optional(),
  })).max(100),
  tradeNewsOnly: z.boolean(),
  autoFetchTradeNews: z.boolean(),
  manualOverrideOnly: z.boolean(),
  tradeRefreshMinutes: z.number().int().min(1).max(60),
  tradeMarkets: z.array(market).max(TRADE_MARKET_CATEGORIES.length),
  tradeNewsItems: z.array(z.object({
    id: requiredText(128), headline: requiredText(240), market, symbol: text(32).optional(), impact,
    sourceName: text(240).optional(), sourceUrl: optionalExternalUrl, publishedAt: text(96), aiDiscovered: z.boolean(),
  })).max(100),
  lastTradeFetchAt: text(96).nullable(),
};

export const workspaceFields = {
  companyName: requiredText(120),
  globalLanguage: z.string().min(2).max(16),
  footerTagline: text(240),
  brandFaClass: text(80),
  activeAIProvider: text(64),
  sliderConfig: z.object(sliderFields),
  cmsCategories: z.array(category).max(50),
  cmsCatalogs: z.array(catalog).max(50),
  cmsMenus: z.array(menu).max(50),
  footerSocials: z.array(footerSocial).max(20),
  legalPages: z.array(legalPage).max(20),
};

export const workspaceBody = z.object({
  ...workspaceFields,
  ownerId: z.never().optional(), uid: z.never().optional(),
  createdAt: z.never().optional(), updatedAt: z.never().optional(),
});

export const workspaceAccountHeader = z.string().min(1).max(128).regex(/^[A-Za-z0-9_-]+$/);
export const sessionLoginBody = z.object({ idToken: requiredText(8192) });

export const editBody = z.object({
  action: z.enum(['headline', 'description', 'section', 'story', 'factcheck']),
  headline: headline.optional(), body: articleBody.optional(), prompt: text(4000).optional(),
  newsType: text(80).optional(), tone: tone.optional(), provider: text(120).optional(),
});

export const researchBody = z.object({ source: text(120).optional(), query: text(2400).optional(), provider: text(120).optional() });
export const metaBody = z.object({
  headline: headline.optional(), body: articleBody.optional(),
  categories: z.array(text(120)).max(50).optional(), catalogs: z.array(text(120)).max(50).optional(),
});
export const analyzeBody = z.object({ timeframe: text(80).optional(), totalStories: nonNegativeCount.optional(), desksSummary: text(12_000).optional() });
const chatRoles = ['analyst', 'verifier', 'strategist', 'wire'] as const;
const chatModels = ['gemini-4-hydrogen', 'gemini-4-neon', 'gemini-4-carbon', 'gemini-3.1-flash-lite'] as const;
export const researchChatBody = z.object({
  message: requiredText(8000),
  history: z.array(z.object({ role: z.enum(['user', 'model']), text: text(20_000) })).max(24).optional(),
  model: z.enum(chatModels).optional(), roleKey: z.enum(chatRoles).optional(),
  roomContext: z.object({
    topic: text(500).optional(), desk: text(80).optional(), sourceUrls: text(6000).optional(),
    queuedTopics: z.array(text(500)).max(8).optional(),
  }).optional(),
});

const aioFields = { headline: headline.optional(), tone: tone.optional(), companyName: text(120).optional() };
export const validateAioBody = z.object({ ...aioFields, body: articleBody.optional(), newsType: text(80).optional() })
  .refine((value) => Boolean(value.headline?.trim() || value.body?.trim()));
export const humanizeBody = z.object({ ...aioFields, body: articleBody.refine((value) => value.trim().length > 0), flaggedPhrases: z.array(text(240)).max(50).optional() });

export const slugBody = z.object({
  title: requiredText(240), category: text(80).optional(),
  type: z.enum(['post', 'page']).optional(), currentSlug: text(240).optional(),
});
export const tradeNewsBody = z.object({ markets: z.array(market).max(TRADE_MARKET_CATEGORIES.length).optional(), count: z.number().int().min(3).max(12).optional() });

export const portalSyncBody = z.object({
  companyName: text(120).optional(), footerTagline: text(240).optional(),
  footerLogoDataUrl: text(MAX_PNG_DATA_URL_LENGTH).nullable().optional(), globalLanguage: text(16).optional(),
  sliderConfig: z.object({
    speedSeconds: z.number(), mode: text(24), manualOverrideOnly: z.boolean().optional(),
    tradeNewsItems: z.array(z.object({ headline, market: text(80), symbol: text(32).optional() })).max(100).optional(),
    customTitles: z.array(z.object({ text: text(500) })).max(100).optional(),
  }).optional(),
  cmsCategories: z.array(z.object({ slug: text(240) })).max(50).optional(),
  cmsMenus: z.array(z.object({ slug: text(240), placement: text(80).optional() })).max(50).optional(),
  posts: z.array(z.object({ status: z.enum(['Live', 'Scheduled', 'In Review']), headline, body: articleBody, slug: text(240) })).max(500).optional(),
  footerSocials: z.array(z.object({ url: text(2048), platform: text(80) })).max(20).optional(),
  legalPages: z.array(z.object({ title: text(240), content: articleBody, slug: text(240) })).max(20).optional(),
  locales: z.array(z.object({ code: text(16), name: text(120), dir: z.enum(['ltr', 'rtl']) })).max(100).optional(),
});
