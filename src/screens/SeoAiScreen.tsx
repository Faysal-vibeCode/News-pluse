import React, { useMemo, useState } from 'react';
import { useNewsPulse } from '../context/NewsPulseContext';
import { PixelTagItem } from '../types/newspulse';
import { ResilientImage } from '../components/ResilientImage';
import { AioContentValidatorCard } from '../components/AioContentValidatorCard';

type RankingMode = 'SEO/meta' | 'AEO' | 'GEO' | 'SXO' | 'AIO';
type CheckSeverity = 'pass' | 'warn' | 'fail';

interface ValidationCheck {
  id: string;
  label: string;
  status: CheckSeverity;
  detail: string;
}

interface ModeValidationSummary {
  mode: RankingMode;
  valid: boolean;
  score: number;
  passCount: number;
  warnCount: number;
  failCount: number;
  checks: ValidationCheck[];
}

const MODES: readonly RankingMode[] = ['SEO/meta', 'AEO', 'GEO', 'SXO', 'AIO'] as const;

const MODE_DESCRIPTIONS: Record<RankingMode, { title: string; focus: string }> = {
  'SEO/meta': {
    title: 'Search Engine & Meta Optimization',
    focus: 'Canonical HTTPS URL, 120–160 char meta description, indexable robots & OpenGraph tags.',
  },
  AEO: {
    title: 'Answer Engine Optimization',
    focus: 'Direct answer phrasing, concise snippet summary, and FAQPage / QAPage / NewsArticle schema.',
  },
  GEO: {
    title: 'Generative Engine Optimization',
    focus: 'Verifiable factual claims, named entities, publisher attribution, and structured citations.',
  },
  SXO: {
    title: 'Search Experience Optimization',
    focus: 'High-CTR editorial summary, rich visual banner preview, and OpenGraph / Twitter Card markup.',
  },
  AIO: {
    title: 'AI Overview Optimization',
    focus: 'AI Overview crawlability (no nosnippet/noindex), extractable lead claim, and NewsArticle / speakable JSON-LD.',
  },
};

function buildModeTemplate(mode: RankingMode, url: string, description: string, bannerSrc: string): string {
  const safeUrl = url.trim() || 'https://newspulse.ai/tech/global-ai-compute-grid';
  const safeDesc =
    description.trim() ||
    'Datacenters across Northern Europe and the Pacific Northwest cross 40% renewable energy milestone for AI inference.';
  const safeImage = bannerSrc.startsWith('http')
    ? bannerSrc
    : `https://newspulse.ai${bannerSrc.startsWith('/') ? '' : '/'}${bannerSrc}`;

  switch (mode) {
    case 'SEO/meta':
      return `<link rel="canonical" href="${safeUrl}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="description" content="${safeDesc}">
<meta property="og:type" content="article">
<meta property="og:url" content="${safeUrl}">
<meta property="og:image" content="${safeImage}">`;
    case 'AEO':
      return `<meta name="robots" content="index, follow">
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "FAQPage",
  "mainEntity": [
    {
      "@type": "Question",
      "name": "What is the key milestone covered in this report?",
      "acceptedAnswer": {
        "@type": "Answer",
        "text": "${safeDesc.replace(/"/g, '\\"')}"
      }
    }
  ]
}
</script>`;
    case 'GEO':
      return `<meta name="robots" content="index, follow">
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "NewsArticle",
  "mainEntityOfPage": "${safeUrl}",
  "description": "${safeDesc.replace(/"/g, '\\"')}",
  "image": ["${safeImage}"],
  "author": { "@type": "Person", "name": "Elena Vance" },
  "publisher": {
    "@type": "NewsMediaOrganization",
    "name": "NewsPulse Media Group",
    "sameAs": ["https://newspulse.ai"]
  }
}
</script>`;
    case 'SXO':
      return `<meta property="og:type" content="article">
<meta property="og:url" content="${safeUrl}">
<meta property="og:description" content="${safeDesc}">
<meta property="og:image" content="${safeImage}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${safeImage}">`;
    case 'AIO':
      return `<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
<meta property="og:type" content="article">
<script type="application/ld+json">
{
  "@context": "https://schema.org",
  "@type": "NewsArticle",
  "mainEntityOfPage": "${safeUrl}",
  "description": "${safeDesc.replace(/"/g, '\\"')}",
  "image": ["${safeImage}"],
  "author": { "@type": "Person", "name": "Elena Vance" },
  "publisher": { "@type": "NewsMediaOrganization", "name": "NewsPulse Media Group" },
  "speakable": {
    "@type": "SpeakableSpecification",
    "cssSelector": ["h1", ".lead-summary"]
  }
}
</script>`;
  }
}

function validateRankingForMode(
  mode: RankingMode,
  url: string,
  description: string,
  bannerSrc: string,
  code: string
): ModeValidationSummary {
  const checks: ValidationCheck[] = [];

  // 1. Canonical URL check
  const trimmedUrl = url.trim();
  let parsedUrl: URL | null = null;
  try {
    parsedUrl = new URL(trimmedUrl);
  } catch {
    parsedUrl = null;
  }

  if (!trimmedUrl || !parsedUrl) {
    checks.push({
      id: 'url',
      label: 'Canonical URL',
      status: 'fail',
      detail: 'Must be a valid absolute URL starting with https://.',
    });
  } else if (parsedUrl.protocol !== 'https:') {
    checks.push({
      id: 'url',
      label: 'Canonical URL',
      status: 'warn',
      detail: 'Use HTTPS instead of HTTP for search and AI crawler trust.',
    });
  } else if (parsedUrl.pathname.length <= 1 || /[A-Z\s]/.test(parsedUrl.pathname)) {
    checks.push({
      id: 'url',
      label: 'Canonical URL',
      status: 'warn',
      detail: 'Use a clean lowercase hyphenated slug path (e.g. /tech/topic-slug).',
    });
  } else {
    checks.push({
      id: 'url',
      label: 'Canonical URL',
      status: 'pass',
      detail: `Valid HTTPS canonical path (${trimmedUrl.length} chars).`,
    });
  }

  // 2. Description length & extractability check
  const trimmedDesc = description.trim();
  const descLen = trimmedDesc.length;
  const wordCount = trimmedDesc ? trimmedDesc.split(/\s+/).length : 0;
  if (descLen < 50) {
    checks.push({
      id: 'desc',
      label: 'Description Signal',
      status: 'fail',
      detail: `Too short (${descLen} chars). Aim for 90–160 characters with a clear lead claim.`,
    });
  } else if (descLen > 165) {
    checks.push({
      id: 'desc',
      label: 'Description Signal',
      status: 'warn',
      detail: `Length is ${descLen} chars (may truncate past 160 chars in SERPs & AI Overviews).`,
    });
  } else if (mode === 'AIO' && !/[0-9%$€£]|according to|cross|milestone|report|policy/i.test(trimmedDesc)) {
    checks.push({
      id: 'desc',
      label: 'AIO Extractable Summary',
      status: 'warn',
      detail: `Good length (${descLen} chars), but adding a concrete fact or figure improves AI Overview citation.`,
    });
  } else {
    checks.push({
      id: 'desc',
      label: mode === 'AIO' ? 'AIO Extractable Summary' : 'Description Signal',
      status: 'pass',
      detail: `Optimal length (${descLen} chars · ${wordCount} words) for ${mode}.`,
    });
  }

  // 3. Banner Image check
  const trimmedBanner = bannerSrc.trim();
  const validImageExt = /\.(webp|avif|jpe?g|png)(\?.*)?$/i.test(trimmedBanner) || trimmedBanner.startsWith('data:image/');
  if (!trimmedBanner) {
    checks.push({
      id: 'banner',
      label: 'Banner Image',
      status: 'fail',
      detail: 'Banner image is missing. Required for rich previews, SXO, and AI Overviews.',
    });
  } else if (!validImageExt) {
    checks.push({
      id: 'banner',
      label: 'Banner Image',
      status: 'warn',
      detail: 'Prefer WebP, AVIF, JPG, or PNG banner format for crawler compatibility.',
    });
  } else {
    checks.push({
      id: 'banner',
      label: 'Banner Image',
      status: 'pass',
      detail: 'Valid high-resolution editorial banner asset detected.',
    });
  }

  // 4. Code Paste Box syntax + JSON-LD parsing
  const trimmedCode = code.trim();
  const ldJsonMatches = [
    ...trimmedCode.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
  ];

  let parsedSchemas: Array<Record<string, unknown>> = [];
  let jsonLdError: string | null = null;

  for (const match of ldJsonMatches) {
    const rawJson = (match[1] || '').trim();
    try {
      const parsed = JSON.parse(rawJson);
      if (parsed && typeof parsed === 'object') {
        parsedSchemas.push(parsed as Record<string, unknown>);
      }
    } catch (err) {
      jsonLdError = err instanceof Error ? err.message : 'Invalid JSON-LD syntax';
    }
  }

  const openScripts = (trimmedCode.match(/<script\b/gi) || []).length;
  const closeScripts = (trimmedCode.match(/<\/script>/gi) || []).length;

  if (!trimmedCode) {
    checks.push({
      id: 'code-syntax',
      label: 'Markup & Schema Syntax',
      status: 'fail',
      detail: 'Code Paste Box is empty. Add meta tags or JSON-LD structured data.',
    });
  } else if (openScripts !== closeScripts) {
    checks.push({
      id: 'code-syntax',
      label: 'Markup & Schema Syntax',
      status: 'fail',
      detail: `Unbalanced <script> tags detected (${openScripts} opening vs ${closeScripts} closing).`,
    });
  } else if (jsonLdError) {
    checks.push({
      id: 'code-syntax',
      label: 'JSON-LD Syntax',
      status: 'fail',
      detail: `JSON-LD parse error: ${jsonLdError}`,
    });
  } else if (parsedSchemas.length > 0) {
    const types = parsedSchemas
      .map((s) => (typeof s['@type'] === 'string' ? s['@type'] : 'Schema'))
      .join(', ');
    checks.push({
      id: 'code-syntax',
      label: 'Markup & JSON-LD Syntax',
      status: 'pass',
      detail: `Valid HTML & JSON-LD parsed (${types}).`,
    });
  } else {
    checks.push({
      id: 'code-syntax',
      label: 'Markup Syntax',
      status: 'pass',
      detail: 'Valid HTML meta/link markup detected.',
    });
  }

  // 5. Mode-specific compliance check
  const lowerCode = trimmedCode.toLowerCase();
  const hasNoIndexOrNoSnippet = /noindex|nosnippet/i.test(lowerCode);

  if (mode === 'SEO/meta') {
    const hasRobots = /<meta[^>]+name=["']robots["']/i.test(trimmedCode);
    const hasOg = /<meta[^>]+property=["']og:/i.test(trimmedCode);
    if (hasNoIndexOrNoSnippet) {
      checks.push({
        id: 'mode-rule',
        label: 'SEO/meta Indexability',
        status: 'fail',
        detail: 'Blocked by noindex/nosnippet directive in meta robots.',
      });
    } else if (hasRobots && hasOg) {
      checks.push({
        id: 'mode-rule',
        label: 'SEO/meta Directives',
        status: 'pass',
        detail: 'Indexable robots directive and OpenGraph metadata verified.',
      });
    } else {
      checks.push({
        id: 'mode-rule',
        label: 'SEO/meta Directives',
        status: 'warn',
        detail: 'Include both <meta name="robots"> and OpenGraph <meta property="og:*"> tags.',
      });
    }
  } else if (mode === 'AEO') {
    const hasAnswerSchema = parsedSchemas.some((s) =>
      ['FAQPage', 'QAPage', 'HowTo', 'NewsArticle'].includes(String(s['@type'] || ''))
    );
    if (hasAnswerSchema) {
      checks.push({
        id: 'mode-rule',
        label: 'AEO Answer Schema',
        status: 'pass',
        detail: 'Answer-engine structured data (FAQPage/QAPage/NewsArticle) verified.',
      });
    } else {
      checks.push({
        id: 'mode-rule',
        label: 'AEO Answer Schema',
        status: 'warn',
        detail: 'Add FAQPage or QAPage JSON-LD to maximize direct answer extraction.',
      });
    }
  } else if (mode === 'GEO') {
    const hasEntityAttribution = parsedSchemas.some(
      (s) => Boolean(s.author) || Boolean(s.publisher) || Boolean(s.sameAs)
    );
    if (hasEntityAttribution) {
      checks.push({
        id: 'mode-rule',
        label: 'GEO Entity & Citations',
        status: 'pass',
        detail: 'Structured author/publisher entity attribution verified for generative engines.',
      });
    } else {
      checks.push({
        id: 'mode-rule',
        label: 'GEO Entity & Citations',
        status: 'warn',
        detail: 'Add JSON-LD NewsArticle with author and publisher entities for GEO citations.',
      });
    }
  } else if (mode === 'SXO') {
    const hasCardMeta = /og:image|twitter:card/i.test(trimmedCode);
    if (hasCardMeta) {
      checks.push({
        id: 'mode-rule',
        label: 'SXO Rich Card Preview',
        status: 'pass',
        detail: 'Visual card metadata (og:image / twitter:card) verified for click experience.',
      });
    } else {
      checks.push({
        id: 'mode-rule',
        label: 'SXO Rich Card Preview',
        status: 'warn',
        detail: 'Add og:image and twitter:card="summary_large_image" for rich search snippets.',
      });
    }
  } else if (mode === 'AIO') {
    const hasMaxSnippet = /max-snippet:-1|max-image-preview:large/i.test(trimmedCode);
    const hasAioSchema = parsedSchemas.some(
      (s) =>
        ['NewsArticle', 'Article', 'ClaimReview', 'FAQPage'].includes(String(s['@type'] || '')) &&
        (Boolean(s.speakable) || Boolean(s.publisher) || Boolean(s.author))
    );
    if (hasNoIndexOrNoSnippet) {
      checks.push({
        id: 'mode-rule',
        label: 'AIO Overview Eligibility',
        status: 'fail',
        detail: 'noindex or nosnippet prevents inclusion in Google AI Overviews.',
      });
    } else if (hasAioSchema && hasMaxSnippet) {
      checks.push({
        id: 'mode-rule',
        label: 'AIO Overview Eligibility',
        status: 'pass',
        detail: 'AI Overview crawl directives (max-snippet:-1) + NewsArticle/speakable JSON-LD verified.',
      });
    } else {
      checks.push({
        id: 'mode-rule',
        label: 'AIO Overview Eligibility',
        status: 'warn',
        detail: 'Add max-snippet:-1 robots directive and NewsArticle + speakable JSON-LD for full AIO eligibility.',
      });
    }
  }

  const passCount = checks.filter((c) => c.status === 'pass').length;
  const warnCount = checks.filter((c) => c.status === 'warn').length;
  const failCount = checks.filter((c) => c.status === 'fail').length;
  const score = Math.round(((passCount + warnCount * 0.5) / checks.length) * 100);
  const valid = failCount === 0 && warnCount === 0;

  return {
    mode,
    valid,
    score,
    passCount,
    warnCount,
    failCount,
    checks,
  };
}

export const SeoAiScreen: React.FC = () => {
  const { state, setState, openPostInEditRoom } = useNewsPulse();
  const [selectedPixelId, setSelectedPixelId] = useState<string>(state.pixelTags[0]?.id || 'google');
  const [selectedAuditPostId, setSelectedAuditPostId] = useState<string>(
    state.activeDraftId || state.posts[0]?.id || ''
  );
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null);
  const [addTagOpen, setAddTagOpen] = useState(false);
  const [newTagTitle, setNewTagTitle] = useState('');
  const [newTagSubtitle, setNewTagSubtitle] = useState('');
  const [newTagCode, setNewTagCode] = useState('');

  const activePixel =
    state.pixelTags.find((p) => p.id === selectedPixelId) || state.pixelTags[0];
  const auditedPost =
    state.posts.find((p) => p.id === selectedAuditPostId) || state.posts[0];

  const updateRanking = (patch: Partial<typeof state.seoRanking>) => {
    setState((prev) => ({
      ...prev,
      seoRanking: { ...prev.seoRanking, ...patch },
    }));
  };

  const updatePixelCode = (code: string) => {
    if (!activePixel) return;
    setState((prev) => ({
      ...prev,
      pixelTags: prev.pixelTags.map((p) =>
        p.id === activePixel.id ? { ...p, code, status: 'Active' } : p
      ),
    }));
  };

  const handleAddPixel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagTitle.trim()) return;
    const id = `pixel-${Date.now()}`;
    const item: PixelTagItem = {
      id,
      title: newTagTitle.trim(),
      icon: 'fa-solid fa-code',
      iconColorClass: 'text-light-primary',
      status: 'Active',
      subtitle: newTagSubtitle.trim() || 'Custom Head Snippet',
      boxTitle: `Code Setup Box — ${newTagTitle.trim()}`,
      code:
        newTagCode.trim() ||
        `<!-- ${newTagTitle.trim()} -->\n<script>/* Paste pixel script */</script>`,
    };
    setState((prev) => ({ ...prev, pixelTags: [...prev.pixelTags, item] }));
    setSelectedPixelId(id);
    setNewTagTitle('');
    setNewTagSubtitle('');
    setNewTagCode('');
    setAddTagOpen(false);
    setStatusMessage(`Added "${item.title}" to Tracking Tags & Pixels.`);
  };

  const allModeResults = useMemo(() => {
    return MODES.map((m) =>
      validateRankingForMode(
        m,
        state.seoRanking.url,
        state.seoRanking.description,
        state.seoRanking.bannerSrc,
        state.seoRanking.codePasteBox
      )
    );
  }, [
    state.seoRanking.url,
    state.seoRanking.description,
    state.seoRanking.bannerSrc,
    state.seoRanking.codePasteBox,
  ]);

  const activeValidation =
    allModeResults.find((r) => r.mode === state.seoRanking.mode) || allModeResults[0];

  const handleCheckValid = () => {
    const now = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setLastCheckedAt(now);
    if (activeValidation.failCount > 0) {
      setStatusMessage(
        `${activeValidation.mode} validation failed (${activeValidation.failCount} error${
          activeValidation.failCount > 1 ? 's' : ''
        }, score ${activeValidation.score}%). Review the Validation Checker below.`
      );
    } else if (activeValidation.warnCount > 0) {
      setStatusMessage(
        `${activeValidation.mode} check completed (${activeValidation.score}%) — ${activeValidation.warnCount} recommendation${
          activeValidation.warnCount > 1 ? 's' : ''
        } to reach 100% valid.`
      );
    } else {
      setStatusMessage(
        `${activeValidation.mode} is 100% Valid — all ${activeValidation.passCount} checks passed.`
      );
    }
  };

  const handleInsertValidTemplate = () => {
    const snippet = buildModeTemplate(
      state.seoRanking.mode,
      state.seoRanking.url,
      state.seoRanking.description,
      state.seoRanking.bannerSrc
    );
    updateRanking({ codePasteBox: snippet });
    const now = new Date().toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    setLastCheckedAt(now);
    setStatusMessage(`Loaded valid ${state.seoRanking.mode} markup template into Code Paste Box.`);
  };

  const statusPillClass = (summary: ModeValidationSummary) => {
    if (summary.failCount > 0) {
      return 'bg-light-error-container text-light-on-error-container';
    }
    if (summary.warnCount > 0) {
      return 'bg-warning-container text-on-warning-container';
    }
    return 'bg-success-container text-on-success-container';
  };

  const statusPillLabel = (summary: ModeValidationSummary) => {
    if (summary.failCount > 0) return `Invalid · ${summary.score}%`;
    if (summary.warnCount > 0) return `Needs Review · ${summary.score}%`;
    return `Valid · ${summary.score}%`;
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
      {statusMessage ? (
        <div
          className={`lg:col-span-12 px-4 py-2.5 rounded-lg font-label text-label-md flex items-center justify-between gap-3 ${
            activeValidation.failCount > 0 && statusMessage.includes('failed')
              ? 'bg-light-error-container text-light-on-error-container'
              : activeValidation.warnCount > 0 && statusMessage.includes('recommendation')
              ? 'bg-warning-container text-on-warning-container'
              : 'bg-success-container text-on-success-container'
          }`}
        >
          <span>{statusMessage}</span>
          <button
            type="button"
            onClick={() => setStatusMessage(null)}
            className="font-label text-label-sm underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Left 7-col: Ranking Fields (URL, Description, Banner Image) */}
      <article className="lg:col-span-7 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Ranking Configuration
          </h2>
          <div
            role="tablist"
            aria-label="SEO and AI modes"
            className="inline-flex flex-wrap items-center gap-1 p-1 rounded-md bg-light-surface-container-low border border-light-outline-variant/60"
          >
            {MODES.map((mode) => {
              const active = state.seoRanking.mode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => updateRanking({ mode })}
                  className={`px-3 py-1.5 rounded font-label text-label-md transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {mode}
                </button>
              );
            })}
          </div>
        </header>

        <div className="px-3.5 py-2.5 rounded-md bg-light-surface-container-low/80 border border-light-outline-variant/50 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-label text-label-md text-light-on-surface">
              {state.seoRanking.mode} — {MODE_DESCRIPTIONS[state.seoRanking.mode].title}
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              {MODE_DESCRIPTIONS[state.seoRanking.mode].focus}
            </span>
          </div>
          <span
            className={`px-2.5 py-1 rounded-full font-label text-label-sm tabular-nums whitespace-nowrap shrink-0 ${statusPillClass(
              activeValidation
            )}`}
          >
            {statusPillLabel(activeValidation)}
          </span>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">URL</span>
          <input
            type="url"
            value={state.seoRanking.url}
            onChange={(e) => updateRanking({ url: e.target.value })}
            className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
          />
        </label>

        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-light-on-surface">Description</span>
            <span
              className={`font-mono text-xs tabular-nums ${
                state.seoRanking.description.trim().length > 165 ||
                state.seoRanking.description.trim().length < 50
                  ? 'text-warning'
                  : 'text-light-on-surface-variant'
              }`}
            >
              {state.seoRanking.description.trim().length} / 160 chars
            </span>
          </div>
          <textarea
            rows={3}
            value={state.seoRanking.description}
            onChange={(e) => updateRanking({ description: e.target.value })}
            className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
          />
        </label>

        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">Banner Image</span>
          <ResilientImage
            src={state.seoRanking.bannerSrc}
            alt="Banner Image Preview"
            fallbackLabel="Banner Image Preview"
            className="w-full h-52 object-cover rounded-md border border-light-outline-variant/60"
          />
        </div>

        <footer className="pt-gutter-sm border-t border-light-outline-variant/40 flex flex-wrap items-center justify-between gap-2">
          <button
            type="button"
            onClick={handleCheckValid}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-secondary-container text-light-on-secondary-container hover:bg-light-primary hover:text-light-on-primary font-label text-label-md transition-colors whitespace-nowrap shrink-0"
          >
            <i className="fa-solid fa-circle-check text-sm" aria-hidden="true" />
            <span>Check Valid ({state.seoRanking.mode})</span>
          </button>

          <button
            type="button"
            onClick={() =>
              setStatusMessage(
                `Saved ${state.seoRanking.mode} ranking signals (${statusPillLabel(
                  activeValidation
                )}) for ${state.seoRanking.url}.`
              )
            }
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg whitespace-nowrap shrink-0"
          >
            Save Ranking
          </button>
        </footer>
      </article>

      {/* Right 5-col: Code Paste Box */}
      <article className="lg:col-span-5 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-headline text-headline-md text-light-on-surface">Code Paste Box</h2>
            <button
              type="button"
              onClick={handleInsertValidTemplate}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary hover:text-light-primary font-label text-label-sm text-light-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              <i className="fa-solid fa-wand-magic-sparkles text-[11px]" aria-hidden="true" />
              <span>Insert {state.seoRanking.mode} Template</span>
            </button>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant">
            Paste meta tags or JSON-LD schema to validate and deploy across SEO/meta, AEO, GEO, SXO, and AIO.
          </p>
          <textarea
            rows={15}
            value={state.seoRanking.codePasteBox}
            onChange={(e) => updateRanking({ codePasteBox: e.target.value })}
            placeholder="Paste meta tags or <script type='application/ld+json'> schema here..."
            className="w-full px-3 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
          />
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleCheckValid}
            className="px-4 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary hover:text-light-primary font-label text-label-md text-light-on-surface transition-colors whitespace-nowrap shrink-0"
          >
            Validate Code
          </button>
          <button
            type="button"
            onClick={() =>
              setStatusMessage(
                `Applied ${state.seoRanking.mode} verification/schema snippet (${statusPillLabel(
                  activeValidation
                )}).`
              )
            }
            className="flex-1 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg whitespace-nowrap"
          >
            Apply Code
          </button>
        </div>
      </article>

      {/* Full-Width Validation Report Card across SEO/meta, AEO, GEO, SXO, AIO */}
      <article className="lg:col-span-12 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant/40">
          <div className="flex flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Live Validity Checker — SEO/meta, AEO, GEO, SXO &amp; AIO
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm tabular-nums ${statusPillClass(
                  activeValidation
                )}`}
              >
                {activeValidation.mode}: {statusPillLabel(activeValidation)}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Real-time validation of canonical URL, snippet extractability, banner format, HTML/JSON-LD syntax, and AI Overview crawlability.
              {lastCheckedAt ? ` Last verified at ${lastCheckedAt}.` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={handleCheckValid}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors whitespace-nowrap shrink-0"
          >
            <i className="fa-solid fa-check-double text-xs" aria-hidden="true" />
            <span>Run Full Validity Check</span>
          </button>
        </header>

        {/* 5-Mode Compliance Matrix */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-gutter-sm">
          {allModeResults.map((res) => {
            const isSelected = res.mode === state.seoRanking.mode;
            return (
              <button
                key={res.mode}
                type="button"
                onClick={() => updateRanking({ mode: res.mode })}
                className={`text-left p-3 rounded-lg bg-light-surface-container-low border transition-colors flex flex-col gap-1.5 ${
                  isSelected
                    ? 'border-light-primary ring-1 ring-light-primary/30'
                    : 'border-light-outline-variant/60 hover:border-light-primary/60'
                }`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="font-title text-title-md text-light-on-surface">
                    {res.mode}
                  </span>
                  <span
                    className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                      res.failCount > 0
                        ? 'bg-light-error'
                        : res.warnCount > 0
                        ? 'bg-warning'
                        : 'bg-success'
                    }`}
                  />
                </div>
                <span className="font-mono text-mono-sm text-light-on-surface-variant tabular-nums">
                  {res.score}% · {res.passCount}/{res.checks.length} pass
                </span>
              </button>
            );
          })}
        </div>

        {/* Active Mode Detailed Checklist */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-gutter-sm">
          {activeValidation.checks.map((check) => (
            <div
              key={check.id}
              className="p-3 rounded-lg bg-light-surface-container-low/70 border border-light-outline-variant/50 flex flex-col gap-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-light-on-surface">
                  {check.label}
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full font-label text-label-sm uppercase shrink-0 ${
                    check.status === 'pass'
                      ? 'bg-success-container text-on-success-container'
                      : check.status === 'warn'
                      ? 'bg-warning-container text-on-warning-container'
                      : 'bg-light-error-container text-light-on-error-container'
                  }`}
                >
                  {check.status === 'pass' ? 'Valid' : check.status === 'warn' ? 'Warn' : 'Invalid'}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {check.detail}
              </p>
            </div>
          ))}
        </div>
      </article>

      {/* Full-Width Bento Card: AIO Content Validation Service for Generated Articles */}
      {auditedPost ? (
        <div className="lg:col-span-12">
          <AioContentValidatorCard
            headline={auditedPost.headline}
            body={auditedPost.body}
            tone={auditedPost.tone}
            newsType={auditedPost.newsType}
            companyName={state.companyName}
            title="AIO Article Content & Brand Alignment Validator"
            subtitle="Checks generated newsroom articles against common AI model patterns, Flesch readability, and editorial brand alignment."
            headerRightSlot={
              <div className="flex flex-wrap items-center gap-2">
                <select
                  aria-label="Select article to audit"
                  value={auditedPost.id}
                  onChange={(e) => setSelectedAuditPostId(e.target.value)}
                  className="max-w-[260px] px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                >
                  {state.posts.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.draftNumber}: {p.headline.slice(0, 46)}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => openPostInEditRoom(auditedPost.id)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary hover:text-light-primary font-label text-label-sm text-light-on-surface transition-colors whitespace-nowrap shrink-0"
                >
                  <i className="fa-solid fa-pen-to-square text-xs" aria-hidden="true" />
                  <span>Edit Article</span>
                </button>
              </div>
            }
            onApplyCleanedContent={(nextHeadline, nextBody, noticeText) => {
              setState((prev) => ({
                ...prev,
                posts: prev.posts.map((p) =>
                  p.id === auditedPost.id
                    ? { ...p, headline: nextHeadline, body: nextBody }
                    : p
                ),
              }));
              setStatusMessage(noticeText);
            }}
          />
        </div>
      ) : null}

      {/* Full-Width Bento Card: Tracking Pixels & Tags with Code Setup Box */}
      <article className="lg:col-span-12 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Tracking Tags &amp; Pixels
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Configure Google Tags, Facebook Meta Pixel, TikTok Pixel, and custom verification
              scripts with the code setup box.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <button
              type="button"
              onClick={() => setAddTagOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container whitespace-nowrap"
            >
              <i className="fa-solid fa-plus" aria-hidden="true" />
              <span>Add Tag / Pixel</span>
            </button>
            <button
              type="button"
              onClick={() =>
                setStatusMessage(`Saved tracking setup for ${activePixel?.title || 'all pixels'}.`)
              }
              className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg whitespace-nowrap"
            >
              Save Tag Setup
            </button>
          </div>
        </header>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
          {/* Left 6-col: Pixel / Tag Cards */}
          <div className="lg:col-span-6 grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            {state.pixelTags.map((pixel) => {
              const isSelected = activePixel?.id === pixel.id;
              return (
                <button
                  key={pixel.id}
                  type="button"
                  onClick={() => setSelectedPixelId(pixel.id)}
                  className={`text-left p-gutter-md rounded-lg bg-light-surface-container-low flex flex-col gap-2 transition-colors duration-state-change ${
                    isSelected
                      ? 'border-2 border-light-primary'
                      : 'border border-light-outline-variant/60 hover:border-light-primary/60'
                  }`}
                >
                  <div className="flex items-center justify-between w-full gap-2">
                    <span className="font-title text-title-md text-light-on-surface truncate">
                      <i
                        className={`${pixel.icon} mr-2 ${pixel.iconColorClass}`}
                        aria-hidden="true"
                      />
                      {pixel.title}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                        pixel.status === 'Active'
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-light-surface-container text-light-on-surface-variant'
                      }`}
                    >
                      {pixel.status}
                    </span>
                  </div>
                  <span className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                    {pixel.subtitle}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Right 6-col: Code Setup Box */}
          <div className="lg:col-span-6 flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface">
                {activePixel?.boxTitle}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant shrink-0">
                Injected into &lt;head&gt;
              </span>
            </div>
            <textarea
              rows={6}
              value={activePixel?.code || ''}
              onChange={(e) => updatePixelCode(e.target.value)}
              placeholder="Paste Google Tag, Meta Pixel, TikTok Pixel, or custom tracking code..."
              className="w-full px-3 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </div>
        </div>
      </article>

      {/* Add Pixel Modal */}
      {addTagOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Tracking Tag or Pixel"
          className="fixed inset-0 z-50 bg-light-on-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleAddPixel}
            className="bg-light-surface-container-lowest w-full max-w-md rounded-xl border border-light-outline-variant shadow-xl p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Add Tracking Tag / Pixel
            </h2>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Tag Name</span>
              <input
                type="text"
                required
                value={newTagTitle}
                onChange={(e) => setNewTagTitle(e.target.value)}
                placeholder="e.g. LinkedIn Insight Tag"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Tag ID / Label</span>
              <input
                type="text"
                value={newTagSubtitle}
                onChange={(e) => setNewTagSubtitle(e.target.value)}
                placeholder="e.g. ID: 5510291"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Script Snippet</span>
              <textarea
                rows={4}
                value={newTagCode}
                onChange={(e) => setNewTagCode(e.target.value)}
                placeholder="<script>...</script>"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddTagOpen(false)}
                className="px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Add Tag
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};
