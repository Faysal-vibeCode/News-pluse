import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  AdSlotItem,
  AIProviderItem,
  CMSCatalog,
  CMSCategory,
  CMSMenuItem,
  DiagnosticFinding,
  FooterSocialLink,
  LegalPageItem,
  LocaleMetaEntry,
  NavSectionId,
  NewsPost,
  NewsRoomTabId,
  PixelTagItem,
  ResearchQueueItem,
  RoleDefaultRule,
  ScheduleSlot,
  SliderConfig,
  SocialPageConfig,
  TeamMember,
  TradeNewsItem,
  TradeNewsSource,
} from '../types/newspulse';
import {
  DEFAULT_TRADE_NEWS_ITEMS,
  isTradeMarketHeadline,
  TRADE_MARKET_CATEGORIES,
} from '../services/tradeNewsFilter';
import {
  DEFAULT_BANNER_SRC,
  INITIAL_AD_SLOTS,
  INITIAL_AI_PROVIDERS,
  INITIAL_CMS_CATALOGS,
  INITIAL_CMS_CATEGORIES,
  INITIAL_CMS_MENUS,
  INITIAL_DIAGNOSTICS,
  INITIAL_FOOTER_SOCIALS,
  INITIAL_LEGAL_PAGES,
  INITIAL_PIXEL_TAGS,
  INITIAL_POSTS,
  INITIAL_RESEARCH_QUEUE,
  INITIAL_ROLE_DEFAULTS,
  INITIAL_SCHEDULE_SLOTS,
  INITIAL_SOCIAL_PAGES,
  INITIAL_TEAM_MEMBERS,
} from '../data/initialData';
import { BUILTIN_LOCALES, resolveNestedKey } from '../data/locales';

export interface NewsPulsePersistentState {
  brandFaClass: string;
  companyName: string;
  globalLanguage: string;
  footerTagline: string;
  footerLogoDataUrl: string | null;
  footerLogoFilename: string;
  activeAIProvider: string;
  posts: NewsPost[];
  activeDraftId: string;
  scheduleSlots: ScheduleSlot[];
  researchQueue: ResearchQueueItem[];
  tomorrowScheduledBaseCount: number;
  aiProviders: AIProviderItem[];
  socialPages: SocialPageConfig[];
  seoRanking: {
    mode: 'SEO/meta' | 'AEO' | 'GEO' | 'SXO' | 'AIO';
    url: string;
    description: string;
    bannerSrc: string;
    codePasteBox: string;
  };
  pixelTags: PixelTagItem[];
  adSlots: AdSlotItem[];
  adSetup: {
    networkKey: string;
    placement: string;
    companyName: string;
    publisherId: string;
    code: string;
  };
  cmsCategories: CMSCategory[];
  cmsCatalogs: CMSCatalog[];
  cmsMenus: CMSMenuItem[];
  teamMembers: TeamMember[];
  pendingInvitesCount: number;
  roleDefaults: RoleDefaultRule[];
  legalPages: LegalPageItem[];
  locales: LocaleMetaEntry[];
  footerSocials: FooterSocialLink[];
  diagnostics: DiagnosticFinding[];
  sliderConfig: SliderConfig;
}

const STORAGE_KEY = 'newspulse_editorial_os_v1';

function buildDefaultState(): NewsPulsePersistentState {
  return {
    brandFaClass: 'fa-solid fa-bolt',
    companyName: 'NewsPulse Media Group',
    globalLanguage: 'en',
    footerTagline: 'NewsPulse AI — Independent Digital Journalism',
    footerLogoDataUrl: null,
    footerLogoFilename: 'Default NewsPulse Mark',
    activeAIProvider: 'Open Router',
    posts: INITIAL_POSTS,
    activeDraftId: INITIAL_POSTS[0].id,
    scheduleSlots: INITIAL_SCHEDULE_SLOTS,
    researchQueue: INITIAL_RESEARCH_QUEUE,
    tomorrowScheduledBaseCount: 12,
    aiProviders: INITIAL_AI_PROVIDERS,
    socialPages: INITIAL_SOCIAL_PAGES,
    seoRanking: {
      mode: 'SEO/meta',
      url: 'https://newspulse.ai/tech/global-ai-compute-grid',
      description:
        'Datacenters across Northern Europe and the Pacific Northwest cross 40% renewable energy milestone for AI inference.',
      bannerSrc: DEFAULT_BANNER_SRC,
      codePasteBox: `<meta name="robots" content="index, follow">\n<meta property="og:type" content="article">`,
    },
    pixelTags: INITIAL_PIXEL_TAGS,
    adSlots: INITIAL_AD_SLOTS,
    adSetup: {
      networkKey: 'AdSense',
      placement: 'Header (728x90)',
      companyName: 'Google AdSense',
      publisherId: 'ca-pub-8841203941102948',
      code: `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8841203941102948" crossorigin="anonymous"></script>\n<ins class="adsbygoogle" style="display:block" data-ad-slot="4928173021" data-ad-format="auto"></ins>`,
    },
    cmsCategories: INITIAL_CMS_CATEGORIES,
    cmsCatalogs: INITIAL_CMS_CATALOGS,
    cmsMenus: INITIAL_CMS_MENUS,
    teamMembers: INITIAL_TEAM_MEMBERS,
    pendingInvitesCount: 2,
    roleDefaults: INITIAL_ROLE_DEFAULTS,
    legalPages: INITIAL_LEGAL_PAGES,
    locales: BUILTIN_LOCALES,
    footerSocials: INITIAL_FOOTER_SOCIALS,
    diagnostics: INITIAL_DIAGNOSTICS,
    sliderConfig: {
      enabled: true,
      speedSeconds: 4,
      mode: 'slide',
      pauseOnHover: true,
      badgeLabel: 'BREAKING',
      autoIncludeLivePosts: false,
      customTitles: [],
      tradeNewsOnly: true,
      autoFetchTradeNews: true,
      manualOverrideOnly: false,
      tradeRefreshMinutes: 5,
      tradeMarkets: [...TRADE_MARKET_CATEGORIES],
      tradeNewsItems: DEFAULT_TRADE_NEWS_ITEMS,
      lastTradeFetchAt: null,
    },
  };
}

function loadState(): NewsPulsePersistentState {
  const defaults = buildDefaultState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return defaults;
    const parsed = JSON.parse(raw) as Partial<NewsPulsePersistentState>;
    const rawSlider = parsed.sliderConfig;
    const mergedSlider: SliderConfig = {
      ...defaults.sliderConfig,
      ...(rawSlider || {}),
      // Enforce trade-market-only AI feed while allowing admin-added custom news titles
      tradeNewsOnly: true,
      autoIncludeLivePosts: false,
      manualOverrideOnly: Boolean(rawSlider?.manualOverrideOnly),
      customTitles: Array.isArray(rawSlider?.customTitles)
        ? rawSlider.customTitles.filter((t) => Boolean(t && typeof t.text === 'string' && t.text.trim()))
        : [],
      tradeMarkets:
        Array.isArray(rawSlider?.tradeMarkets) && rawSlider.tradeMarkets.length > 0
          ? rawSlider.tradeMarkets
          : defaults.sliderConfig.tradeMarkets,
      tradeNewsItems:
        Array.isArray(rawSlider?.tradeNewsItems) && rawSlider.tradeNewsItems.length > 0
          ? rawSlider.tradeNewsItems.filter((item) =>
              isTradeMarketHeadline(item.headline, `${item.market} ${item.symbol || ''}`)
            )
          : defaults.sliderConfig.tradeNewsItems,
    };
    return {
      ...defaults,
      ...parsed,
      seoRanking: { ...defaults.seoRanking, ...(parsed.seoRanking || {}) },
      adSetup: { ...defaults.adSetup, ...(parsed.adSetup || {}) },
      sliderConfig: mergedSlider,
    };
  } catch {
    return defaults;
  }
}

export function extractFaClass(raw: string): string {
  let val = raw.trim();
  const match = val.match(/class=["']([^"']+)["']/);
  if (match) val = match[1];
  if (!val.includes('fa-')) return 'fa-solid fa-bolt';
  return val.replace(/["'<>]/g, '');
}

interface NewsPulseContextValue {
  state: NewsPulsePersistentState;
  setState: React.Dispatch<React.SetStateAction<NewsPulsePersistentState>>;
  activeSection: NavSectionId;
  activeNewsRoomTab: NewsRoomTabId;
  navigate: (section: NavSectionId, subtab?: NewsRoomTabId) => void;
  setNewsRoomTab: (tab: NewsRoomTabId) => void;
  openPostInEditRoom: (postId: string) => void;
  openTopicInEditRoom: (headline: string, desk?: string) => void;
  publicPreviewOpen: boolean;
  setPublicPreviewOpen: (open: boolean) => void;
  logoutModalOpen: boolean;
  setLogoutModalOpen: (open: boolean) => void;
  t: (path: string, fallback: string) => string;
  applyLanguage: (code: string) => void;
  liveVisitors: number;
  liveDelta: number;
  tradeNewsLoading: boolean;
  tradeNewsError: string | null;
  tradeNewsSources: TradeNewsSource[];
  fetchTradeNews: (manual?: boolean) => Promise<void>;
}

const NewsPulseContext = createContext<NewsPulseContextValue | null>(null);

export const NewsPulseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<NewsPulsePersistentState>(() => loadState());
  const [activeSection, setActiveSection] = useState<NavSectionId>('statistics');
  const [activeNewsRoomTab, setActiveNewsRoomTab] = useState<NewsRoomTabId>('edit-room');
  const [publicPreviewOpen, setPublicPreviewOpen] = useState(false);
  const [logoutModalOpen, setLogoutModalOpen] = useState(false);
  const [liveVisitors, setLiveVisitors] = useState(1842);
  const [liveDelta, setLiveDelta] = useState(24);
  const [tradeNewsLoading, setTradeNewsLoading] = useState(false);
  const [tradeNewsError, setTradeNewsError] = useState<string | null>(null);
  const [tradeNewsSources, setTradeNewsSources] = useState<TradeNewsSource[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    const locale = state.locales.find((l) => l.code === state.globalLanguage) || state.locales[0];
    if (locale) {
      document.documentElement.lang = locale.code;
      document.documentElement.dir = locale.dir || 'ltr';
    }
  }, [state.globalLanguage, state.locales]);

  useEffect(() => {
    const id = window.setInterval(() => {
      const delta = Math.floor(Math.random() * 11) - 4;
      setLiveVisitors((prev) => Math.max(1200, prev + delta));
      setLiveDelta(Math.max(8, 20 + delta * 2));
    }, 3000);
    return () => window.clearInterval(id);
  }, []);

  const fetchTradeNews = async (manual = false) => {
    setTradeNewsLoading(true);
    if (manual) setTradeNewsError(null);
    try {
      const res = await fetch('/api/ai/trade-news', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          markets: state.sliderConfig.tradeMarkets,
          count: 8,
        }),
      });
      const data = (await res.json()) as {
        items?: TradeNewsItem[];
        sources?: TradeNewsSource[];
        fetchedAt?: string;
        error?: string;
      };
      if (!res.ok) {
        setTradeNewsError(data.error || 'Failed to fetch AI trade market news.');
        return;
      }
      const validItems = Array.isArray(data.items)
        ? data.items.filter((item) =>
            isTradeMarketHeadline(item.headline, `${item.market} ${item.symbol || ''}`)
          )
        : [];
      if (validItems.length > 0) {
        setTradeNewsError(null);
        setTradeNewsSources(Array.isArray(data.sources) ? data.sources : []);
        setState((prev) => ({
          ...prev,
          sliderConfig: {
            ...prev.sliderConfig,
            tradeNewsItems: validItems,
            lastTradeFetchAt: data.fetchedAt || new Date().toISOString(),
          },
        }));
      } else {
        setTradeNewsError('AI search returned no verified trade market headlines. Try refreshing.');
      }
    } catch {
      setTradeNewsError('Unable to reach the AI Trade News endpoint on the server.');
    } finally {
      setTradeNewsLoading(false);
    }
  };

  useEffect(() => {
    if (!state.sliderConfig.autoFetchTradeNews || state.sliderConfig.manualOverrideOnly) return;
    // Automatically run AI Trade News discovery on mount and on the configured interval
    void fetchTradeNews(false);
    const intervalMs = Math.max(1, Number(state.sliderConfig.tradeRefreshMinutes) || 5) * 60 * 1000;
    const timer = window.setInterval(() => {
      void fetchTradeNews(false);
    }, intervalMs);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    state.sliderConfig.autoFetchTradeNews,
    state.sliderConfig.manualOverrideOnly,
    state.sliderConfig.tradeRefreshMinutes,
    state.sliderConfig.tradeMarkets.join(','),
  ]);

  const navigate = (section: NavSectionId, subtab?: NewsRoomTabId) => {
    setActiveSection(section);
    if (subtab) setActiveNewsRoomTab(subtab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openPostInEditRoom = (postId: string) => {
    setState((prev) => ({ ...prev, activeDraftId: postId }));
    setActiveSection('ai-news-room');
    setActiveNewsRoomTab('edit-room');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openTopicInEditRoom = (headline: string, desk?: string) => {
    const slug =
      '/' +
      (desk || 'news')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') +
      '/' +
      headline
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
        .slice(0, 48);

    const existing = state.posts.find(
      (p) => p.headline.toLowerCase() === headline.toLowerCase()
    );
    if (existing) {
      openPostInEditRoom(existing.id);
      return;
    }

    const newId = 'post-' + Date.now();
    const newPost: NewsPost = {
      id: newId,
      draftNumber: `Draft #${411 + state.posts.length}`,
      headline,
      body: `Editorial brief queued from Research Room for ${desk || 'News'} desk. Cross-source verification active.\n\nUse the AI prompt controls or type directly to expand reporting and primary citations.`,
      newsType: 'Tech & AI Brief',
      desk: desk || 'Technology & AI',
      author: 'Elena Vance',
      timestampLabel: 'Just now',
      views: 0,
      status: 'In Review',
      slug,
      category: desk === 'Markets' ? 'Markets & Energy' : 'Tech & AI',
      catalog: 'Morning Dispatch',
      tags: '#NewsPulse, #VerifiedBrief',
      metaTitle: headline.slice(0, 60),
      metaDescription: `${headline} — multi-source verified editorial coverage.`.slice(0, 160),
      bannerSrc: DEFAULT_BANNER_SRC,
      bannerLabel: 'Default Banner',
      tone: 'Objective',
      factCheckConfidence: 95,
      factCheckNote: '3+ corroborating outlets matched via Research Room.',
    };
    setState((prev) => ({
      ...prev,
      posts: [newPost, ...prev.posts],
      activeDraftId: newId,
    }));
    setActiveSection('ai-news-room');
    setActiveNewsRoomTab('edit-room');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const applyLanguage = (code: string) => {
    setState((prev) => ({ ...prev, globalLanguage: code }));
  };

  const t = (path: string, fallback: string): string => {
    const locale = state.locales.find((l) => l.code === state.globalLanguage);
    return resolveNestedKey(locale?.dict, path) || fallback;
  };

  return (
    <NewsPulseContext.Provider
      value={{
        state,
        setState,
        activeSection,
        activeNewsRoomTab,
        navigate,
        setNewsRoomTab: setActiveNewsRoomTab,
        openPostInEditRoom,
        openTopicInEditRoom,
        publicPreviewOpen,
        setPublicPreviewOpen,
        logoutModalOpen,
        setLogoutModalOpen,
        t,
        applyLanguage,
        liveVisitors,
        liveDelta,
        tradeNewsLoading,
        tradeNewsError,
        tradeNewsSources,
        fetchTradeNews,
      }}
    >
      {children}
    </NewsPulseContext.Provider>
  );
};

export function useNewsPulse() {
  const ctx = useContext(NewsPulseContext);
  if (!ctx) throw new Error('useNewsPulse must be used within NewsPulseProvider');
  return ctx;
}
