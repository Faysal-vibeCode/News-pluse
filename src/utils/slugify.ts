/**
 * Shared title-to-slug utilities for articles, CMS categories/menus, and legal pages.
 */

export function slugifyTitle(raw: string, fallback = 'untitled', maxLength = 64): string {
  const normalized = raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/['’"]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .replace(/-{2,}/g, '-')
    .slice(0, maxLength)
    .replace(/-+$/g, '');

  return normalized || fallback;
}

export function buildPageSlug(title: string, fallback = 'page'): string {
  return `/${slugifyTitle(title, fallback, 60)}`;
}

export function buildPostSlug(headline: string, categoryOrDesk?: string): string {
  const titleSlug = slugifyTitle(headline, 'news-story', 56);
  const sectionSlug = categoryOrDesk ? slugifyTitle(categoryOrDesk, '', 24) : '';
  return sectionSlug ? `/${sectionSlug}/${titleSlug}` : `/news/${titleSlug}`;
}

export function ensureSlugFromTitle(
  currentSlug: string,
  title: string,
  categoryOrDesk?: string
): string {
  const cleaned = currentSlug.trim();
  if (!cleaned || cleaned === '/') {
    return categoryOrDesk ? buildPostSlug(title, categoryOrDesk) : buildPageSlug(title);
  }
  const segments = cleaned
    .split('/')
    .map((part) => slugifyTitle(part, '', 56))
    .filter(Boolean);
  if (segments.length === 0) {
    return categoryOrDesk ? buildPostSlug(title, categoryOrDesk) : buildPageSlug(title);
  }
  return `/${segments.join('/')}`;
}
