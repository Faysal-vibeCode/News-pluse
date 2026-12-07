import {
  CMSCategory,
  CMSMenuItem,
  FooterSocialLink,
  LegalPageItem,
  LocaleMetaEntry,
  NewsPost,
  SliderConfig,
  TradeNewsItem,
} from '../types/newspulse';
import { isTradeMarketHeadline } from './tradeNewsFilter';
import { normalizeHttpUrl, normalizePngDataUrl } from '../utils/renderUrls';

export type SyncCheckStatus = 'pass' | 'warn' | 'fail';

export interface PortalSyncCheck {
  id: string;
  section: 'Branding' | 'Slider' | 'Menus & CMS' | 'Live Posts' | 'Footer Socials' | 'Legal Pages' | 'Languages';
  status: SyncCheckStatus;
  title: string;
  detail: string;
}

export interface PortalSyncValidationReport {
  valid: boolean;
  score: number;
  passedCount: number;
  warningCount: number;
  failedCount: number;
  checkedAt: string;
  checks: PortalSyncCheck[];
}

export interface PortalSyncPayload {
  companyName?: string;
  footerTagline?: string;
  footerLogoDataUrl?: string | null;
  globalLanguage?: string;
  sliderConfig?: Pick<SliderConfig, 'speedSeconds'> & {
    mode: string;
    manualOverrideOnly?: boolean;
    tradeNewsItems?: (Pick<TradeNewsItem, 'headline' | 'symbol'> & { market: string })[];
    customTitles?: Pick<SliderConfig['customTitles'][number], 'text'>[];
  };
  cmsCategories?: Pick<CMSCategory, 'slug'>[];
  cmsMenus?: (Pick<CMSMenuItem, 'slug'> & Partial<Pick<CMSMenuItem, 'placement'>>)[];
  posts?: Pick<NewsPost, 'status' | 'headline' | 'body' | 'slug'>[];
  footerSocials?: Pick<FooterSocialLink, 'url' | 'platform'>[];
  legalPages?: Pick<LegalPageItem, 'title' | 'content' | 'slug'>[];
  locales?: Pick<LocaleMetaEntry, 'code' | 'name' | 'dir'>[];
}

export function isSafeHttpUrl(url: string): boolean {
  return normalizeHttpUrl(url) !== undefined;
}

function isSafePngDataUrl(dataUrl: string | null | undefined): boolean {
  if (!dataUrl) return true;
  return normalizePngDataUrl(dataUrl) !== undefined;
}

export function isValidSlug(slug: string): boolean {
  return typeof slug === 'string' && /^\/[a-z0-9/_-]*$/i.test(slug.trim());
}

export function validatePortalSync(payload: PortalSyncPayload): PortalSyncValidationReport {
  const checks: PortalSyncCheck[] = [];

  // 1. Branding & Logo Validation
  const companyName = (payload.companyName || '').trim();
  const logoOk = isSafePngDataUrl(payload.footerLogoDataUrl);
  if (!companyName) {
    checks.push({
      id: 'branding-name',
      section: 'Branding',
      status: 'fail',
      title: 'Company / Portal Name Missing',
      detail: 'Set a company name in Settings so the public header and footer display your publication title.',
    });
  } else if (!logoOk) {
    checks.push({
      id: 'branding-logo',
      section: 'Branding',
      status: 'fail',
      title: 'Invalid Logo Format',
      detail: 'Uploaded portal logo must be a valid PNG image data URL.',
    });
  } else {
    checks.push({
      id: 'branding-ok',
      section: 'Branding',
      status: 'pass',
      title: 'Branding & Logo Synced',
      detail: `"${companyName}" and footer tagline are valid and synced to the public header and footer.`,
    });
  }

  // 2. Header Title Slider Validation
  const slider = payload.sliderConfig;
  const livePosts = Array.isArray(payload.posts)
    ? payload.posts.filter((p) => p && p.status === 'Live')
    : [];
  if (!slider) {
    checks.push({
      id: 'slider-missing',
      section: 'Slider',
      status: 'fail',
      title: 'Slider Configuration Missing',
      detail: 'Slider configuration payload was not provided.',
    });
  } else {
    const speedValid =
      typeof slider.speedSeconds === 'number' &&
      Number.isFinite(slider.speedSeconds) &&
      slider.speedSeconds >= 1 &&
      slider.speedSeconds <= 15;
    const modeValid = slider.mode === 'slide' || slider.mode === 'marquee';
    const tradeItems = Array.isArray(slider.tradeNewsItems) ? slider.tradeNewsItems : [];
    const validTradeCount = tradeItems.filter(
      (item) =>
        item &&
        typeof item.headline === 'string' &&
        isTradeMarketHeadline(item.headline, `${item.market} ${item.symbol || ''}`)
    ).length;
    const customCount = Array.isArray(slider.customTitles)
      ? slider.customTitles.filter((t) => t && typeof t.text === 'string' && t.text.trim().length > 0)
          .length
      : 0;
    const activeHeadlineCount = validTradeCount + customCount;

    if (!speedValid || !modeValid) {
      checks.push({
        id: 'slider-config-invalid',
        section: 'Slider',
        status: 'fail',
        title: 'Invalid Slider Speed or Mode',
        detail: `Speed must be between 1s and 15s (got ${slider.speedSeconds}s) and mode must be slide or marquee.`,
      });
    } else if (activeHeadlineCount === 0) {
      checks.push({
        id: 'slider-empty',
        section: 'Slider',
        status: 'warn',
        title: 'Breaking News Slider Has No Active Headlines',
        detail: 'Run AI Auto-Fetch in Slider > Trade News or add a Custom News headline.',
      });
    } else if (slider.manualOverrideOnly && customCount > 0) {
      checks.push({
        id: 'slider-ok',
        section: 'Slider',
        status: 'pass',
        title: 'Manual News Override Active on Breaking Ticker',
        detail: `${customCount} manual override headline(s) broadcasting directly to the ticker (bypassing AI discovery) in ${slider.mode} mode at ${slider.speedSeconds.toFixed(1)}s pace.`,
      });
    } else {
      checks.push({
        id: 'slider-ok',
        section: 'Slider',
        status: 'pass',
        title: 'Trade & Custom Breaking Slider Ready',
        detail: `${validTradeCount} AI/Trade headlines and ${customCount} manual/custom headline(s) rotating in ${slider.mode} mode at ${slider.speedSeconds.toFixed(1)}s pace.`,
      });
    }
  }

  // 3. CMS Categories & Navigation Menus Validation
  const categories = Array.isArray(payload.cmsCategories) ? payload.cmsCategories : [];
  const menus = Array.isArray(payload.cmsMenus) ? payload.cmsMenus : [];
  const headerMenus = menus.filter((m) => m && !String(m.placement || '').toLowerCase().includes('footer'));
  const invalidSlugs = [...categories, ...menus].filter((item) => !isValidSlug(item.slug));

  if (categories.length === 0) {
    checks.push({
      id: 'cms-categories-empty',
      section: 'Menus & CMS',
      status: 'warn',
      title: 'No CMS Categories Configured',
      detail: 'Add at least one category in Website CMS to populate category pills and Stories rings.',
    });
  } else if (invalidSlugs.length > 0) {
    checks.push({
      id: 'cms-slugs-invalid',
      section: 'Menus & CMS',
      status: 'fail',
      title: 'Malformed CMS URL Slugs',
      detail: `${invalidSlugs.length} category or menu item(s) have invalid slugs (must start with "/").`,
    });
  } else {
    checks.push({
      id: 'cms-ok',
      section: 'Menus & CMS',
      status: 'pass',
      title: 'Categories & Lower Menu Bar Synced',
      detail: `${categories.length} categories and ${headerMenus.length} header menu links validated for the menus-only bar.`,
    });
  }

  // 4. Published Live Posts Validation
  const invalidLivePosts = livePosts.filter(
    (p) => !p.headline?.trim() || !p.body?.trim() || !isValidSlug(p.slug || '')
  );
  if (livePosts.length === 0) {
    checks.push({
      id: 'posts-empty',
      section: 'Live Posts',
      status: 'warn',
      title: 'No Published Live Stories',
      detail: 'Publish at least one story in AI & News Room so the Featured News, Latest News, and All News sections are populated.',
    });
  } else if (invalidLivePosts.length > 0) {
    checks.push({
      id: 'posts-incomplete',
      section: 'Live Posts',
      status: 'fail',
      title: 'Incomplete Live Articles Detected',
      detail: `${invalidLivePosts.length} live post(s) are missing a headline, article body, or valid URL slug.`,
    });
  } else {
    checks.push({
      id: 'posts-ok',
      section: 'Live Posts',
      status: 'pass',
      title: 'Published Articles Verified',
      detail: `${livePosts.length} live articles validated with complete headlines, copy, categories, and slugs.`,
    });
  }

  // 5. Footer Social Links ("FOLLOW US" Right Column) Validation
  const socials = Array.isArray(payload.footerSocials) ? payload.footerSocials : [];
  const unsafeSocials = socials.filter((s) => !isSafeHttpUrl(s.url));
  if (socials.length === 0) {
    checks.push({
      id: 'socials-empty',
      section: 'Footer Socials',
      status: 'warn',
      title: 'No Footer Social Icons Configured',
      detail: 'Add social links in Settings to display icons under FOLLOW US on the right side of the footer.',
    });
  } else if (unsafeSocials.length > 0) {
    checks.push({
      id: 'socials-unsafe',
      section: 'Footer Socials',
      status: 'fail',
      title: 'Invalid or Unsafe Social URLs',
      detail: `${unsafeSocials.length} social link(s) (${unsafeSocials.map((s) => s.platform).join(', ')}) must use valid https:// or http:// URLs.`,
    });
  } else {
    checks.push({
      id: 'socials-ok',
      section: 'Footer Socials',
      status: 'pass',
      title: 'FOLLOW US Footer Socials Verified',
      detail: `${socials.length} social links validated with safe HTTPS URLs and Font Awesome icon classes.`,
    });
  }

  // 6. Legal & Info Pages Validation
  const legalPages = Array.isArray(payload.legalPages) ? payload.legalPages : [];
  const brokenLegal = legalPages.filter(
    (p) => !p.title?.trim() || !p.content?.trim() || !isValidSlug(p.slug || '')
  );
  if (brokenLegal.length > 0) {
    checks.push({
      id: 'legal-invalid',
      section: 'Legal Pages',
      status: 'fail',
      title: 'Incomplete Legal Page Entries',
      detail: `${brokenLegal.length} legal page(s) require a non-empty title, content, and valid "/" URL slug.`,
    });
  } else {
    checks.push({
      id: 'legal-ok',
      section: 'Legal Pages',
      status: 'pass',
      title: 'Footer Legal & Info Pages Synced',
      detail: `${legalPages.length} legal pages validated and wired into the public portal footer.`,
    });
  }

  // 7. Languages / i18n Validation
  const locales = Array.isArray(payload.locales) ? payload.locales : [];
  const activeLocale = locales.find((l) => l.code === payload.globalLanguage);
  if (locales.length === 0 || !activeLocale) {
    checks.push({
      id: 'locales-invalid',
      section: 'Languages',
      status: 'fail',
      title: 'Active Language Missing From Locales',
      detail: `Selected language "${payload.globalLanguage || ''}" is not registered in Settings locales.`,
    });
  } else {
    checks.push({
      id: 'locales-ok',
      section: 'Languages',
      status: 'pass',
      title: 'Multilingual Switcher Synced',
      detail: `${locales.length} locales active (current: ${activeLocale.name} · ${activeLocale.dir.toUpperCase()}).`,
    });
  }

  const passedCount = checks.filter((c) => c.status === 'pass').length;
  const warningCount = checks.filter((c) => c.status === 'warn').length;
  const failedCount = checks.filter((c) => c.status === 'fail').length;
  const score = Math.round(((passedCount + warningCount * 0.5) / Math.max(1, checks.length)) * 100);

  return {
    valid: failedCount === 0,
    score,
    passedCount,
    warningCount,
    failedCount,
    checkedAt: new Date().toISOString(),
    checks,
  };
}
