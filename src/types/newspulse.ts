export type NavSectionId =
  | 'statistics'
  | 'reports'
  | 'analyze-report'
  | 'ai-news-room'
  | 'ai-config'
  | 'social-share'
  | 'seo-ai'
  | 'ads'
  | 'website-cms'
  | 'slider'
  | 'user-access'
  | 'settings'
  | 'help';

export type NewsRoomTabId = 'edit-room' | 'all-post' | 'research-room' | 'trade-news';

export type PostStatus = 'Live' | 'In Review' | 'Scheduled';

export interface NewsPost {
  id: string;
  draftNumber: string;
  headline: string;
  body: string;
  newsType: string;
  desk: string;
  author: string;
  timestampLabel: string;
  views: number;
  status: PostStatus;
  slug: string;
  category: string;
  catalog: string;
  tags: string;
  metaTitle: string;
  metaDescription: string;
  bannerSrc: string;
  bannerLabel: string;
  tone: 'Objective' | 'Analytical' | 'Urgent';
  factCheckConfidence: number;
  factCheckNote: string;
}

export interface ScheduleSlot {
  id: string;
  dayKey: 'today' | 'tomorrow';
  dateLabel: string;
  dateValue: string;
  timeValue: string;
  headline: string;
  desk: string;
  catalog: string;
  status: 'Scheduled' | 'Auto-Queue' | 'Paused';
}

export interface ResearchQueueItem {
  id: string;
  timeLabel: string;
  topic: string;
  desk: string;
  sourcesText: string;
  sourceUrls: string;
  status: 'Ready' | 'AI Drafting' | 'Queued';
}

export interface AIProviderItem {
  id: string;
  key: string;
  title: string;
  icon: string;
  badgeText: string;
  badgeVariant: 'success' | 'neutral';
  field1Label: string;
  field1Value: string;
  field1Type?: 'text' | 'server-secret' | 'url';
  field2Label: string;
  field2Value: string;
  isJsonConfig?: boolean;
  parameters?: {
    temperature?: number;
    max_tokens?: number;
    citation_strict?: boolean;
  };
}

export interface SocialPageConfig {
  id: string;
  title: string;
  icon: string;
  iconColorClass: string;
  pageUrl: string;
}

export interface PixelTagItem {
  id: string;
  title: string;
  icon: string;
  iconColorClass: string;
  status: 'Active' | 'Standby' | 'Snippet';
  subtitle: string;
  boxTitle: string;
  code: string;
}

export interface AdSlotItem {
  id: string;
  name: string;
  meta: string;
  status: 'Active' | 'Paused';
  network: string;
  placement: string;
}

export interface CMSCategory {
  id: string;
  name: string;
  slug: string;
  postCount: number;
}

export interface CMSCatalog {
  id: string;
  name: string;
  typeLabel: string;
  storyCount: number;
}

export interface CMSMenuItem {
  id: string;
  label: string;
  placement: string;
  slug: string;
}

export interface TeamMember {
  id: string;
  name: string;
  initials: string;
  avatarSrc?: string;
  subtitle: string;
  role: 'Admin' | 'Editor' | 'Researcher' | 'AI Admin';
}

export interface RoleDefaultRule {
  id: string;
  area: string;
  accessLabel: string;
  variant: 'success' | 'primary';
}

export interface LegalPageItem {
  key: string;
  label: string;
  title: string;
  slug: string;
  content: string;
}

export interface LocaleMetaEntry {
  code: string;
  country: string;
  name: string;
  dir: 'ltr' | 'rtl';
  dict: Record<string, unknown>;
}

export interface FooterSocialLink {
  id: string;
  platform: string;
  url: string;
  faClass: string;
}

export interface DiagnosticFinding {
  id: string;
  categoryLabel: string;
  badgeText: string;
  badgeVariant: 'success' | 'secondary';
  title: string;
  description: string;
}

export type TradeMarketCategory =
  | 'Forex'
  | 'Commodities'
  | 'Stocks'
  | 'Crypto'
  | 'Central Banks';

export interface TradeNewsItem {
  id: string;
  headline: string;
  market: TradeMarketCategory;
  symbol?: string;
  impact: 'High' | 'Medium' | 'Low';
  sourceName?: string;
  sourceUrl?: string;
  publishedAt: string;
  aiDiscovered: boolean;
}

export interface TradeNewsSource {
  title: string;
  url: string;
}

export interface SliderTitleItem {
  id: string;
  text: string;
  category?: string;
  symbol?: string;
  impact?: 'High' | 'Medium' | 'Low';
  sourceUrl?: string;
  publishedAt?: string;
  pinned?: boolean;
  isOverride?: boolean;
}

export interface SliderConfig {
  enabled: boolean;
  speedSeconds: number;
  mode: 'slide' | 'marquee';
  pauseOnHover: boolean;
  badgeLabel: string;
  autoIncludeLivePosts: boolean;
  customTitles: SliderTitleItem[];
  tradeNewsOnly: boolean;
  autoFetchTradeNews: boolean;
  manualOverrideOnly: boolean;
  tradeRefreshMinutes: number;
  tradeMarkets: TradeMarketCategory[];
  tradeNewsItems: TradeNewsItem[];
  lastTradeFetchAt: string | null;
}
