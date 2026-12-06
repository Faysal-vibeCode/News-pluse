import {
  AdSlotItem,
  AIProviderItem,
  CMSCatalog,
  CMSCategory,
  CMSMenuItem,
  DiagnosticFinding,
  FooterSocialLink,
  LegalPageItem,
  NewsPost,
  PixelTagItem,
  ResearchQueueItem,
  RoleDefaultRule,
  ScheduleSlot,
  SocialPageConfig,
  TeamMember,
} from '../types/newspulse';

export const EDITOR_AVATAR = '/src/assets/images/avatar_elena_vance_1796596258069.jpg';
export const DEFAULT_BANNER_SRC = '/src/assets/images/banner_ai_grid_1796596257695.jpg';

export const AI_POSTER_CANDIDATES = [
  {
    id: 'poster-1',
    label: 'AI Datacenter Aisle',
    matchPct: '98%',
    src: '/src/assets/images/poster_datacenter_aisle_1796596257548.jpg',
    alt: 'Liquid-cooled AI datacenter aisle',
  },
  {
    id: 'poster-2',
    label: 'Offshore Wind Array',
    matchPct: '94%',
    src: '/src/assets/images/poster_offshore_wind_1796596257698.jpg',
    alt: 'Offshore wind turbines in the North Sea',
  },
  {
    id: 'poster-3',
    label: 'Grid Control Center',
    matchPct: '91%',
    src: '/src/assets/images/poster_grid_control_1796596258252.jpg',
    alt: 'Renewable grid operations center',
  },
  {
    id: 'poster-4',
    label: 'Default Banner',
    displayLabel: 'Editorial Feature Banner',
    matchPct: '88%',
    src: '/src/assets/images/banner_ai_grid_1796596257695.jpg',
    alt: 'Editorial feature banner',
  },
];

export const INITIAL_POSTS: NewsPost[] = [
  {
    id: 'post-409',
    draftNumber: 'Draft #409',
    headline: 'Global AI Compute Grid Reaches 40% Renewable Milestone',
    body: `Datacenters across Northern Europe and the Pacific Northwest have crossed a major energy threshold this quarter, pairing liquid-cooled inference clusters with dedicated hydro and offshore wind contracts.\n\nGrid operators report that dynamic workload shifting between regional hubs reduced peak fossil-fuel draw by 18% during high-demand evening windows while keeping inference latency below 45 milliseconds.`,
    newsType: 'Breaking News',
    desk: 'Technology & AI',
    author: 'Elena Vance',
    timestampLabel: '45m ago',
    views: 18920,
    status: 'Live',
    slug: '/tech/global-ai-compute-grid-renewable-milestone',
    category: 'Tech & AI',
    catalog: 'Top Breaking',
    tags: '#AI-Compute, #RenewableGrid, #CleanEnergy, #Datacenters',
    metaTitle: 'Global AI Compute Grid Reaches 40% Renewable Milestone',
    metaDescription:
      'AI datacenters across Northern Europe and the Pacific Northwest hit 40% renewable energy, cutting peak fossil-fuel draw by 18% with sub-45ms latency.',
    bannerSrc: DEFAULT_BANNER_SRC,
    bannerLabel: 'Default Banner',
    tone: 'Objective',
    factCheckConfidence: 96,
    factCheckNote: '3 grid operator filings matched. Ready to cite primary source.',
  },
  {
    id: 'post-408',
    draftNumber: 'Draft #408',
    headline: 'Semiconductor Supply Chains Shift Toward Regional Hubs',
    body: `Major foundry operators are accelerating localized packaging and substrate assembly hubs across North America and Central Europe to trim cross-oceanic lead times.\n\nSupply chain disclosures show sub-3nm wafer allocations stabilizing for 2027 automotive and edge-AI deployments.`,
    newsType: 'Tech & AI Brief',
    desk: 'Technology & AI',
    author: 'Marcus Kroll',
    timestampLabel: '2h ago',
    views: 12480,
    status: 'Live',
    slug: '/tech/semiconductor-supply-chains-regional-hubs',
    category: 'Tech & AI',
    catalog: 'AI & Future Tech',
    tags: '#Semiconductors, #Foundries, #SupplyChain',
    metaTitle: 'Semiconductor Supply Chains Shift Toward Regional Hubs',
    metaDescription:
      'Foundry operators accelerate regional packaging hubs to trim lead times and stabilize sub-3nm wafer allocations.',
    bannerSrc: '/src/assets/images/poster_datacenter_aisle_1796596257548.jpg',
    bannerLabel: 'AI Datacenter Aisle',
    tone: 'Analytical',
    factCheckConfidence: 94,
    factCheckNote: '4 quarterly foundry filings verified.',
  },
  {
    id: 'post-407',
    draftNumber: 'Draft #407',
    headline: 'Central Banks Weigh Real-Time Settlement Pilots',
    body: `Monetary authorities across twelve clearing corridors completed initial stress testing for programmable wholesale settlement rails this week.\n\nCross-border liquidity clearing dropped from T+1 windows to sub-4-second finality under peak treasury simulation volumes.`,
    newsType: 'Market Analysis',
    desk: 'Markets & Finance',
    author: 'Priya Nair',
    timestampLabel: '5h ago',
    views: 9112,
    status: 'In Review',
    slug: '/markets/central-banks-real-time-settlement-pilots',
    category: 'Markets & Energy',
    catalog: 'Morning Dispatch',
    tags: '#CentralBanks, #Settlement, #Liquidity',
    metaTitle: 'Central Banks Weigh Real-Time Settlement Pilots',
    metaDescription:
      'Monetary authorities test real-time wholesale clearing rails achieving sub-4-second cross-border finality.',
    bannerSrc: '/src/assets/images/poster_grid_control_1796596258252.jpg',
    bannerLabel: 'Grid Control Center',
    tone: 'Objective',
    factCheckConfidence: 92,
    factCheckNote: 'Awaiting second BIS working group confirmation.',
  },
  {
    id: 'post-410',
    draftNumber: 'Draft #410',
    headline: 'Morning Market Brief: Asian Equities & Tech Futures',
    body: `Tokyo and Seoul semiconductor indexes opened higher following resilient clean-grid capital expenditure guidance from major hyperscalers.\n\nRegional bond yields steadied ahead of central bank rate guidance while renewable infrastructure equities led early institutional inflows.`,
    newsType: 'Market Analysis',
    desk: 'Markets & Finance',
    author: 'Research Room',
    timestampLabel: 'Tomorrow 06:00 AM',
    views: 0,
    status: 'Scheduled',
    slug: '/markets/morning-market-brief-asian-equities',
    category: 'Markets & Energy',
    catalog: 'Morning Dispatch',
    tags: '#MorningBrief, #AsianEquities, #TechFutures',
    metaTitle: 'Morning Market Brief: Asian Equities & Tech Futures',
    metaDescription:
      'Tokyo and Seoul tech futures edge higher on resilient clean-grid AI infrastructure guidance.',
    bannerSrc: '/src/assets/images/poster_offshore_wind_1796596257698.jpg',
    bannerLabel: 'Offshore Wind Array',
    tone: 'Objective',
    factCheckConfidence: 98,
    factCheckNote: '4 verified exchange feeds matched.',
  },
];

export const INITIAL_SCHEDULE_SLOTS: ScheduleSlot[] = [
  {
    id: 'sched-1',
    dayKey: 'today',
    dateLabel: 'Dec 6 · 02:30 PM',
    dateValue: '2026-12-06',
    timeValue: '14:30',
    headline: 'Global AI Compute Grid Reaches 40% Renewable Milestone',
    desk: 'Tech & AI',
    catalog: 'Top Breaking',
    status: 'Scheduled',
  },
  {
    id: 'sched-2',
    dayKey: 'today',
    dateLabel: 'Dec 6 · 06:00 PM',
    dateValue: '2026-12-06',
    timeValue: '18:00',
    headline: 'Evening Markets Wrap: Semiconductor & Clean Utility Leaders',
    desk: 'Markets',
    catalog: 'Morning Dispatch',
    status: 'Auto-Queue',
  },
  {
    id: 'sched-3',
    dayKey: 'tomorrow',
    dateLabel: 'Dec 7 · 06:00 AM',
    dateValue: '2026-12-07',
    timeValue: '06:00',
    headline: 'Morning Market Brief: Asian Equities & Tech Futures',
    desk: 'Markets',
    catalog: 'Morning Dispatch',
    status: 'Scheduled',
  },
];

export const INITIAL_RESEARCH_QUEUE: ResearchQueueItem[] = [
  {
    id: 'rq-1',
    timeLabel: '06:00 AM',
    topic: 'Morning Market Brief: Asian Equities & Tech Futures',
    desk: 'Markets',
    sourcesText: '4 verified sources · 98% authentic',
    sourceUrls: 'https://www.reuters.com/markets/asia',
    status: 'Ready',
  },
  {
    id: 'rq-2',
    timeLabel: '08:30 AM',
    topic: 'Deep Dive: Open-Weight Reasoning Models in Journalism',
    desk: 'Tech & AI',
    sourcesText: '6 verified sources · 95% authentic',
    sourceUrls: 'https://arxiv.org/list/cs.CL/recent',
    status: 'AI Drafting',
  },
  {
    id: 'rq-3',
    timeLabel: '11:00 AM',
    topic: 'Grid Storage Auctions Expand Across Nordic Utilities',
    desk: 'World & Policy',
    sourcesText: '3 verified sources · 96% authentic',
    sourceUrls: 'https://energy.ec.europa.eu/topics/grids',
    status: 'Ready',
  },
];

export const INITIAL_AI_PROVIDERS: AIProviderItem[] = [
  {
    id: 'prov-apikey',
    key: 'API Key',
    title: 'API Key',
    icon: 'fa-solid fa-lock',
    badgeText: 'Active',
    badgeVariant: 'success',
    field1Label: 'Secret Key',
    field1Value: 'sk-np-99281726354',
    field1Type: 'password',
    field2Label: 'Organization ID',
    field2Value: 'org_newspulse_prod',
  },
  {
    id: 'prov-local',
    key: 'Local',
    title: 'Local',
    icon: 'fa-solid fa-server',
    badgeText: 'Standby',
    badgeVariant: 'neutral',
    field1Label: 'Inference Endpoint',
    field1Value: 'http://localhost:11434/v1',
    field1Type: 'url',
    field2Label: 'Local Model',
    field2Value: 'llama-3.3-70b-instruct',
  },
  {
    id: 'prov-sso',
    key: 'SSO Login',
    title: 'SSO Login',
    icon: 'fa-solid fa-user-shield',
    badgeText: 'Verified',
    badgeVariant: 'success',
    field1Label: 'Identity Provider URL',
    field1Value: 'sso.newspulse.internal',
    field1Type: 'text',
    field2Label: 'Default Role Scope',
    field2Value: 'newsroom:editor, ai:invoke',
  },
  {
    id: 'prov-openrouter',
    key: 'Open Router',
    title: 'Open Router',
    icon: 'fa-solid fa-route',
    badgeText: 'Primary',
    badgeVariant: 'success',
    field1Label: 'Base URL',
    field1Value: 'https://openrouter.ai/api/v1',
    field1Type: 'url',
    field2Label: 'Preferred Model',
    field2Value: 'anthropic/claude-3.7-sonnet',
  },
  {
    id: 'prov-omini',
    key: 'Omini router',
    title: 'Omini router',
    icon: 'fa-solid fa-network-wired',
    badgeText: 'Connected',
    badgeVariant: 'success',
    field1Label: 'Gateway Endpoint',
    field1Value: 'https://omini.router.internal/v2',
    field1Type: 'text',
    field2Label: 'Routing Strategy',
    field2Value: 'Cost + Latency Balanced',
  },
  {
    id: 'prov-custom',
    key: 'Custom config',
    title: 'Custom config',
    icon: 'fa-solid fa-code',
    badgeText: 'JSON',
    badgeVariant: 'neutral',
    field1Label: 'Custom Parameters',
    field1Value: '',
    field2Label: '',
    field2Value: '',
    isJsonConfig: true,
    jsonValue: `{
  "temperature": 0.35,
  "max_tokens": 4096,
  "citation_strict": true
}`,
  },
];

export const INITIAL_SOCIAL_PAGES: SocialPageConfig[] = [
  {
    id: 'social-x',
    title: 'X / Twitter Page',
    icon: 'fa-brands fa-x-twitter',
    iconColorClass: 'text-light-on-surface',
    status: 'API Active',
    pageUrl: 'https://x.com/newspulse_live',
    apiKey: 'x-api-live-918273',
  },
  {
    id: 'social-linkedin',
    title: 'LinkedIn News Page',
    icon: 'fa-brands fa-linkedin',
    iconColorClass: 'text-light-primary',
    status: 'API Active',
    pageUrl: 'https://linkedin.com/company/newspulse-ai',
    apiKey: 'li-api-live-33910',
  },
  {
    id: 'social-facebook',
    title: 'Facebook / Meta Page',
    icon: 'fa-brands fa-facebook',
    iconColorClass: 'text-light-primary',
    status: 'API Active',
    pageUrl: 'https://facebook.com/newspulse.global',
    apiKey: 'fb-api-live-88412',
  },
  {
    id: 'social-instagram',
    title: 'Instagram News Feed',
    icon: 'fa-brands fa-instagram',
    iconColorClass: 'text-light-primary',
    status: 'Setup Pending',
    pageUrl: '',
    apiKey: '',
  },
];

export const INITIAL_PIXEL_TAGS: PixelTagItem[] = [
  {
    id: 'google',
    title: 'Google Tags',
    icon: 'fa-brands fa-google',
    iconColorClass: 'text-light-primary',
    status: 'Active',
    subtitle: 'G-NP940281X · GTM',
    boxTitle: 'Code Setup Box — Google Tags (GA4 / GTM)',
    code: `<!-- Google Tag (gtag.js) -->
<script async src="https://www.googletagmanager.com/gtag/js?id=G-NP940281X"></script>
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  gtag('js', new Date());
  gtag('config', 'G-NP940281X');
</script>`,
  },
  {
    id: 'meta',
    title: 'Meta Pixel',
    icon: 'fa-brands fa-facebook',
    iconColorClass: 'text-light-primary',
    status: 'Active',
    subtitle: 'ID: 88412039411',
    boxTitle: 'Code Setup Box — Facebook Meta Pixel',
    code: `<!-- Meta Pixel Code -->
<script>
  fbq('init', '88412039411');
  fbq('track', 'PageView');
</script>`,
  },
  {
    id: 'tiktok',
    title: 'TikTok Pixel',
    icon: 'fa-brands fa-tiktok',
    iconColorClass: 'text-light-on-surface',
    status: 'Standby',
    subtitle: 'ID: C982104A77',
    boxTitle: 'Code Setup Box — TikTok Pixel',
    code: `<!-- TikTok Pixel Code -->
<script>
  ttq.load('C982104A77');
  ttq.page();
</script>`,
  },
  {
    id: 'other',
    title: 'Other / Custom',
    icon: 'fa-solid fa-code',
    iconColorClass: 'text-light-primary',
    status: 'Snippet',
    subtitle: 'LinkedIn · X · Custom',
    boxTitle: 'Code Setup Box — Custom / Other Tracking Tags',
    code: `<!-- Paste LinkedIn Insight, X Pixel, or custom verification code -->
<meta name="verify-v1" content="newspulse-ai-verified">`,
  },
];

export const AD_NETWORK_PRESETS: Record<
  string,
  { label: string; name: string; id: string; code: string }
> = {
  AdSense: {
    label: 'Google AdSense',
    name: 'Google AdSense',
    id: 'ca-pub-8841203941102948',
    code: `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-8841203941102948" crossorigin="anonymous"></script>
<ins class="adsbygoogle" style="display:block" data-ad-slot="4928173021" data-ad-format="auto"></ins>`,
  },
  GAM: {
    label: 'Google Ad Manager',
    name: 'Google Ad Manager',
    id: '/21849201/newspulse_header_728x90',
    code: `<script async src="https://securepubads.g.doubleclick.net/tag/js/gpt.js"></script>
<script>window.googletag = window.googletag || {cmd: []};</script>`,
  },
  'Media.net': {
    label: 'Media.net',
    name: 'Media.net',
    id: '8CU492018',
    code: `<script id="mNCC" language="javascript">medianet_width="728";medianet_height="90";medianet_crid="8CU492018";</script>
<script src="https://contextual.media.net/nmedianet.js?cid=8CU492018"></script>`,
  },
  Ezoic: {
    label: 'Ezoic',
    name: 'Ezoic',
    id: 'ezoic-pub-id-40192',
    code: `<div id="ezoic-pub-ad-placeholder-101"></div>
<script>ezstandalone.cmd.push(function(){ ezstandalone.showAds(101); });</script>`,
  },
  Taboola: {
    label: 'Taboola / Outbrain',
    name: 'Taboola / Outbrain',
    id: 'newspulse-network-1429',
    code: `<div id="taboola-below-article-thumbnails"></div>
<script>window._taboola = window._taboola || []; _taboola.push({mode:"thumbnails-a", container:"taboola-below-article-thumbnails"});</script>`,
  },
  Adsterra: {
    label: 'Adsterra / Monetag',
    name: 'Adsterra / Monetag',
    id: 'zone-9482710',
    code: `<script type="text/javascript">atOptions = { "key": "zone-9482710", "format": "iframe", "height": 90, "width": 728 };</script>
<script type="text/javascript" src="https://www.topcreativeformat.com/zone-9482710/invoke.js"></script>`,
  },
  Direct: {
    label: 'Direct Sponsor',
    name: 'Direct Sponsor',
    id: 'sponsor-fintech-q4-2026',
    code: `<a href="https://partner.newspulse.ai/click" class="sponsor-banner">
  <img src="/assets/sponsors/fintech-leaderboard.jpg" alt="Sponsored Partner">
</a>`,
  },
  Custom: {
    label: 'Custom Ad Company',
    name: '',
    id: '',
    code: '',
  },
};

export const INITIAL_AD_SLOTS: AdSlotItem[] = [
  {
    id: 'ad-1',
    name: 'Header Leaderboard (728×90)',
    meta: 'Top Banner · Google AdSense · 142,800 impressions',
    status: 'Active',
    network: 'Google AdSense',
    placement: 'Header (728x90)',
  },
  {
    id: 'ad-2',
    name: 'In-Article Native Card',
    meta: 'After Paragraph 3 · Direct Sponsor · 98,410 impressions',
    status: 'Active',
    network: 'Direct Sponsor',
    placement: 'In-Article Native',
  },
  {
    id: 'ad-3',
    name: 'Sidebar Sticky Skyscraper (300×600)',
    meta: 'Article Right Rail · Google Ad Manager · 76,120 impressions',
    status: 'Active',
    network: 'Google Ad Manager',
    placement: 'Sidebar (300x600)',
  },
  {
    id: 'ad-4',
    name: 'Morning Brief Sponsor Block',
    meta: 'Newsletter Header · FinTech Partner · Scheduled 06:00 AM',
    status: 'Paused',
    network: 'Direct Sponsor',
    placement: 'Newsletter Block',
  },
];

export const INITIAL_CMS_CATEGORIES: CMSCategory[] = [
  { id: 'cat-1', name: 'World & Policy', slug: '/world-policy', postCount: 148 },
  { id: 'cat-2', name: 'Tech & AI', slug: '/tech-ai', postCount: 214 },
  { id: 'cat-3', name: 'Markets & Finance', slug: '/markets', postCount: 96 },
  { id: 'cat-4', name: 'Climate & Energy', slug: '/climate-energy', postCount: 74 },
  { id: 'cat-5', name: 'Opinion & Analysis', slug: '/opinion', postCount: 52 },
];

export const INITIAL_CMS_CATALOGS: CMSCatalog[] = [
  { id: 'catlog-1', name: 'AI Policy & Regulation 2026', typeLabel: 'Featured Dossier', storyCount: 18 },
  { id: 'catlog-2', name: 'Clean Grid Transition', typeLabel: 'Special Series', storyCount: 12 },
  { id: 'catlog-3', name: 'Morning Market Briefs', typeLabel: 'Daily Digest', storyCount: 45 },
  { id: 'catlog-4', name: 'Weekend Longreads', typeLabel: 'Editorial Pick', storyCount: 24 },
];

export const INITIAL_CMS_MENUS: CMSMenuItem[] = [
  { id: 'menu-1', label: 'Top Headlines', placement: 'Header Nav', slug: '/headlines' },
  { id: 'menu-2', label: 'World & Policy', placement: 'Header Nav', slug: '/world-policy' },
  { id: 'menu-3', label: 'Tech & AI', placement: 'Header Nav', slug: '/tech-ai' },
  { id: 'menu-4', label: 'Special Dossiers', placement: 'Header Dropdown', slug: '/catalogs' },
  { id: 'menu-5', label: 'Editorial Ethics', placement: 'Footer Legal', slug: '/ethics' },
];

export const INITIAL_TEAM_MEMBERS: TeamMember[] = [
  {
    id: 'tm-1',
    name: 'Elena Vance',
    initials: 'EV',
    avatarSrc: EDITOR_AVATAR,
    subtitle: 'Managing Editor · All Rooms + AI Config',
    role: 'Admin',
  },
  {
    id: 'tm-2',
    name: 'Marcus Kroll',
    initials: 'MK',
    subtitle: 'SEO & AI Lead · SEO/AEO/GEO/SXO/AIO + Social',
    role: 'Editor',
  },
  {
    id: 'tm-3',
    name: 'Priya Nair',
    initials: 'PN',
    subtitle: 'Research Lead · Research Room + Edit Room',
    role: 'Researcher',
  },
  {
    id: 'tm-4',
    name: 'David Chen',
    initials: 'DC',
    subtitle: 'AI Systems · Open Router + Omini Router',
    role: 'AI Admin',
  },
];

export const INITIAL_ROLE_DEFAULTS: RoleDefaultRule[] = [
  { id: 'rd-1', area: 'Edit & Research Room', accessLabel: 'All Editors', variant: 'success' },
  { id: 'rd-2', area: 'AI Config & Keys', accessLabel: 'Admins Only', variant: 'primary' },
  { id: 'rd-3', area: 'Social Share API', accessLabel: 'Leads & Admins', variant: 'primary' },
  { id: 'rd-4', area: 'SEO & AI Code Box', accessLabel: 'SEO & Admins', variant: 'primary' },
];

export const INITIAL_LEGAL_PAGES: LegalPageItem[] = [
  {
    key: 'about',
    label: 'About',
    title: 'About NewsPulse Media Group',
    slug: '/about',
    content:
      'NewsPulse Media Group delivers independent, AI-assisted journalism with strict editorial verification across global policy, technology, and markets.',
  },
  {
    key: 'contact',
    label: 'Contact Us',
    title: 'Contact NewsPulse Editorial Desk',
    slug: '/contact',
    content:
      'Reach our newsroom, corrections desk, or partnerships team at editorial@newspulse.media or visit our headquarters in New York and London.',
  },
  {
    key: 'privacy',
    label: 'Privacy Policy',
    title: 'Privacy Policy & Data Protection',
    slug: '/privacy-policy',
    content:
      'We respect reader privacy and comply with GDPR and CCPA standards. Analytics are anonymized and we never sell personal subscriber data.',
  },
  {
    key: 'terms',
    label: 'Terms & Conditions',
    title: 'Terms & Conditions of Use',
    slug: '/terms-and-conditions',
    content:
      'By accessing NewsPulse AI, you agree to our content licensing terms, editorial ethics guidelines, and fair-use syndication policies.',
  },
];

export const INITIAL_FOOTER_SOCIALS: FooterSocialLink[] = [
  { id: 'fs-1', platform: 'X / Twitter', url: 'https://x.com/newspulse_live', faClass: 'fa-brands fa-x-twitter' },
  { id: 'fs-2', platform: 'Facebook', url: 'https://facebook.com/newspulse.global', faClass: 'fa-brands fa-facebook' },
  { id: 'fs-3', platform: 'Instagram', url: 'https://instagram.com/newspulse.ai', faClass: 'fa-brands fa-instagram' },
  { id: 'fs-4', platform: 'LinkedIn', url: 'https://linkedin.com/company/newspulse-ai', faClass: 'fa-brands fa-linkedin' },
];

export const INITIAL_DIAGNOSTICS: DiagnosticFinding[] = [
  {
    id: 'diag-1',
    categoryLabel: 'Top Growth Driver',
    badgeText: '+2.6x Lift',
    badgeVariant: 'success',
    title: 'GEO Answer Citations',
    description:
      'Articles with concise 150-character descriptions and clean URLs earned 2.6x more LLM search referrals this month.',
  },
  {
    id: 'diag-2',
    categoryLabel: 'Scheduling Window',
    badgeText: '+31% CTR',
    badgeVariant: 'success',
    title: 'Morning Edition Timing',
    description:
      'Next-day posts scheduled from the Research Room at 06:00 AM outperform 09:00 AM drops by 31% click-through rate.',
  },
  {
    id: 'diag-3',
    categoryLabel: 'Distribution Channel',
    badgeText: '24% Share',
    badgeVariant: 'secondary',
    title: 'Social Share API Velocity',
    description:
      'Automated LinkedIn and X page posts drive 24% of first-hour traffic on breaking technology stories.',
  },
  {
    id: 'diag-4',
    categoryLabel: 'Visual Signal',
    badgeText: '+19% Dwell',
    badgeVariant: 'success',
    title: 'SXO Banner Image Impact',
    description:
      'Stories paired with high-contrast 16:9 banner images in SEO & AI hold 19% longer reader dwell time.',
  },
];

export const DESK_REPORTS = [
  { desk: 'Technology & AI', published: 428, pageviews: 341600, citations: 29110, trend: '+24.1%', positive: true },
  { desk: 'World & Policy', published: 312, pageviews: 284190, citations: 14820, trend: '+18.4%', positive: true },
  { desk: 'Markets & Finance', published: 296, pageviews: 152430, citations: 9440, trend: '+4.2%', positive: false },
  { desk: 'Science & Climate', published: 218, pageviews: 63780, citations: 5120, trend: '+11.9%', positive: true },
];
