import { DEFAULT_BANNER_SRC } from '../data/initialData';
import { normalizeHttpUrl, normalizeImageSrc } from './renderUrls';

export type RankingMode = 'SEO/meta' | 'AEO' | 'GEO' | 'SXO' | 'AIO';

const SITE_URL = 'https://newspulse.ai';
const DEFAULT_URL = SITE_URL + '/tech/global-ai-compute-grid';
const DEFAULT_DESCRIPTION = 'Datacenters across Northern Europe and the Pacific Northwest cross 40% renewable energy milestone for AI inference.';
const ATTRIBUTE_ENTITIES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

function escapeAttribute(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ATTRIBUTE_ENTITIES[character]);
}

function jsonLd(data: object): string {
  const json = JSON.stringify({ '@context': 'https://schema.org', ...data }, null, 2).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">\n${json}\n</script>`;
}

export function buildModeTemplate(mode: RankingMode, url: string, description: string, bannerSrc: string): string {
  const canonical = normalizeHttpUrl(url) ?? DEFAULT_URL;
  const summary = description.trim() || DEFAULT_DESCRIPTION;
  const banner = normalizeImageSrc(bannerSrc);
  const image = new URL(banner && !banner.startsWith('data:') ? banner : DEFAULT_BANNER_SRC, SITE_URL).href;
  const href = escapeAttribute(canonical);
  const content = escapeAttribute(summary);
  const imageAttr = escapeAttribute(image);

  const publisher = { '@type': 'NewsMediaOrganization', name: 'NewsPulse Media Group' };
  const article = {
    '@type': 'NewsArticle',
    mainEntityOfPage: canonical,
    description: summary,
    image: [image],
    author: { '@type': 'Person', name: 'Elena Vance' },
    publisher,
  };

  switch (mode) {
    case 'SEO/meta':
      return `<link rel="canonical" href="${href}">
<meta name="robots" content="index, follow, max-image-preview:large">
<meta name="description" content="${content}">
<meta property="og:type" content="article">
<meta property="og:url" content="${href}">
<meta property="og:image" content="${imageAttr}">`;
    case 'AEO':
      return `<meta name="robots" content="index, follow">
${jsonLd({
  '@type': 'FAQPage',
  mainEntity: [{
    '@type': 'Question',
    name: 'What is the key milestone covered in this report?',
    acceptedAnswer: { '@type': 'Answer', text: summary },
  }],
})}`;
    case 'GEO':
      return `<meta name="robots" content="index, follow">
${jsonLd({ ...article, publisher: { ...publisher, sameAs: [SITE_URL] } })}`;
    case 'SXO':
      return `<meta property="og:type" content="article">
<meta property="og:url" content="${href}">
<meta property="og:description" content="${content}">
<meta property="og:image" content="${imageAttr}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="${imageAttr}">`;
    case 'AIO':
      return `<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large">
<meta property="og:type" content="article">
${jsonLd({
  ...article,
  speakable: { '@type': 'SpeakableSpecification', cssSelector: ['h1', '.lead-summary'] },
})}`;
  }
}
