import React, { useMemo, useState } from 'react';
import { extractFaClass, useNewsPulse } from '../context/NewsPulseContext';
import { NewsPost } from '../types/newspulse';
import { ResilientImage } from './ResilientImage';
import { HeadlineTitleSlider } from './HeadlineTitleSlider';
import { isSafeHttpUrl } from '../services/portalSyncValidator';

function getCategoryShortCode(label: string): string {
  const words = label
    .replace(/&/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
  if (words.length === 0) return 'NP';
  if (words[0].length <= 3 && words[0] === words[0].toUpperCase()) return words[0];
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase();
  return `${words[0][0]}${words[1][0]}`.toUpperCase();
}

export const PublicNewsModal: React.FC = () => {
  const {
    state,
    publicPreviewOpen,
    setPublicPreviewOpen,
    openPostInEditRoom,
    applyLanguage,
    t,
  } = useNewsPulse();

  const [selectedLegalKey, setSelectedLegalKey] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchInput, setSearchInput] = useState<string>('');
  const [activeQuery, setActiveQuery] = useState<string>('');
  const [readingPost, setReadingPost] = useState<NewsPost | null>(null);
  const [infoView, setInfoView] = useState<{ title: string; body: string } | null>(null);

  const portalName = state.companyName || 'Daily News Portal';
  const livePosts = useMemo(
    () => state.posts.filter((p) => p.status === 'Live'),
    [state.posts]
  );

  // Categories derived strictly from CMS categories + live post categories
  const categoryList = useMemo(() => {
    const names = new Set<string>();
    state.cmsCategories.forEach((c) => names.add(c.name));
    livePosts.forEach((p) => {
      if (p.category) names.add(p.category);
    });
    return Array.from(names);
  }, [state.cmsCategories, livePosts]);

  // Top menu bar syncs backend CMS categories + any custom Header Nav links from Website CMS
  const topNavCategories = categoryList.slice(0, 5);
  const customHeaderMenus = useMemo(() => {
    const existing = new Set([
      'home',
      'blog',
      'faq',
      'top headlines',
      ...topNavCategories.map((c) => c.toLowerCase()),
    ]);
    return state.cmsMenus.filter(
      (m) =>
        !m.placement.toLowerCase().includes('footer') &&
        !existing.has(m.label.trim().toLowerCase())
    );
  }, [state.cmsMenus, topNavCategories]);

  const activeLocale = useMemo(
    () => state.locales.find((l) => l.code === state.globalLanguage) || state.locales[0],
    [state.locales, state.globalLanguage]
  );

  const customLegalPages = useMemo(() => {
    const coreKeys = new Set(['about', 'contact', 'privacy', 'terms']);
    return state.legalPages.filter((p) => !coreKeys.has(p.key));
  }, [state.legalPages]);

  const filteredPosts = useMemo(() => {
    const q = activeQuery.trim().toLowerCase();
    return livePosts.filter((post) => {
      const catMatch =
        selectedCategory === 'All' ||
        post.category.toLowerCase() === selectedCategory.toLowerCase() ||
        post.desk.toLowerCase().includes(selectedCategory.toLowerCase());
      const queryMatch =
        !q ||
        post.headline.toLowerCase().includes(q) ||
        post.body.toLowerCase().includes(q) ||
        post.category.toLowerCase().includes(q) ||
        post.tags.toLowerCase().includes(q);
      return catMatch && queryMatch;
    });
  }, [livePosts, selectedCategory, activeQuery]);

  // Group filtered posts by category for the "All News" section
  const groupedByCategory = useMemo(() => {
    const groups = new Map<string, NewsPost[]>();
    filteredPosts.forEach((post) => {
      const key = post.category || post.desk || 'News';
      const arr = groups.get(key) || [];
      arr.push(post);
      groups.set(key, arr);
    });
    return Array.from(groups.entries());
  }, [filteredPosts]);

  if (!publicPreviewOpen) return null;

  const leadPost = filteredPosts[0] || null;
  const activeLegal = state.legalPages.find((l) => l.key === selectedLegalKey) || null;

  const resetToHome = (category = 'All') => {
    setSelectedLegalKey(null);
    setInfoView(null);
    setReadingPost(null);
    setSelectedCategory(category);
  };

  const openLegalBySlugOrKey = (keyMatch: string, fallbackTitle: string, fallbackBody: string) => {
    setReadingPost(null);
    const found = state.legalPages.find(
      (p) =>
        p.key.toLowerCase() === keyMatch.toLowerCase() ||
        p.label.toLowerCase().includes(keyMatch.toLowerCase())
    );
    if (found) {
      setInfoView(null);
      setSelectedLegalKey(found.key);
    } else {
      setSelectedLegalKey(null);
      setInfoView({ title: fallbackTitle, body: fallbackBody });
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setSelectedLegalKey(null);
    setInfoView(null);
    setReadingPost(null);
    setActiveQuery(searchInput);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Public News Portal"
      className="fixed inset-0 z-50 overflow-y-auto bg-[#990000] [background-image:repeating-linear-gradient(45deg,rgba(0,0,0,0.08)_0px,rgba(0,0,0,0.08)_1px,transparent_1px,transparent_36px),repeating-linear-gradient(-45deg,rgba(0,0,0,0.08)_0px,rgba(0,0,0,0.08)_1px,transparent_1px,transparent_36px)] px-3 sm:px-6 md:px-10 py-4 sm:py-6"
    >
      {/* Subtle Return Control on Outer Margin */}
      <div className="max-w-[1140px] mx-auto mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={() => setPublicPreviewOpen(false)}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/35 hover:bg-black/55 text-white/95 font-label text-label-sm border border-white/15 backdrop-blur-xs transition-colors whitespace-nowrap"
        >
          <i className="fa-solid fa-arrow-left text-xs" aria-hidden="true" />
          <span>Back to Editorial OS</span>
        </button>
        {activeQuery && (
          <button
            type="button"
            onClick={() => {
              setSearchInput('');
              setActiveQuery('');
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/35 hover:bg-black/55 text-white text-xs border border-white/15"
          >
            <span>Search: &ldquo;{activeQuery}&rdquo;</span>
            <i className="fa-solid fa-xmark" aria-hidden="true" />
          </button>
        )}
      </div>

      {/* Main White Rounded Portal Container */}
      <div
        dir={activeLocale?.dir || 'ltr'}
        className="max-w-[1140px] mx-auto bg-white rounded-2xl shadow-2xl overflow-hidden text-[#141414]"
      >
        {/* Top Portal Bar: Brand (Left) · Title Slider (Center) · Language Selector (Right) */}
        <header className="px-5 md:px-10 py-3.5 border-b border-gray-100 flex flex-wrap md:flex-nowrap items-center justify-between gap-3 md:gap-4">
          <button
            type="button"
            onClick={() => resetToHome('All')}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            {state.footerLogoDataUrl ? (
              <img
                src={state.footerLogoDataUrl}
                alt={portalName}
                className="h-7 max-w-[140px] object-contain"
              />
            ) : null}
            <span className="font-title font-bold text-lg tracking-tight text-[#D00000]">
              {portalName}
            </span>
          </button>

          {/* Headline / Title Slider in the Marked Center Space */}
          <HeadlineTitleSlider
            config={state.sliderConfig}
            livePosts={livePosts}
            onSelectPost={(post) => {
              setSelectedLegalKey(null);
              setInfoView(null);
              setReadingPost(post);
            }}
            className="order-3 md:order-2 w-full md:w-auto md:flex-1 min-w-0"
          />

          {/* Right Language Switcher */}
          <div className="order-2 md:order-3 flex items-center shrink-0">
            <label className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-gray-200 bg-white text-xs font-medium text-gray-800 hover:border-gray-300 cursor-pointer">
              <i className="fa-solid fa-globe text-[#D00000] text-[11px]" aria-hidden="true" />
              <select
                aria-label="Portal Language"
                value={state.globalLanguage}
                onChange={(e) => applyLanguage(e.target.value)}
                className="bg-transparent border-0 p-0 text-xs font-medium text-gray-800 focus:outline-none cursor-pointer"
              >
                {state.locales.map((loc) => (
                  <option key={loc.code} value={loc.code}>
                    {loc.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </header>

        {/* Menus-Only Navigation Bar Below Header */}
        <nav
          aria-label="Portal sections"
          className="px-5 md:px-10 py-2.5 border-b border-gray-100 bg-gray-50/50 flex flex-wrap items-center justify-center gap-x-6 gap-y-1.5 text-[13px] font-medium text-gray-800"
        >
          <button
            type="button"
            onClick={() => resetToHome('All')}
            className={`transition-colors hover:text-[#D00000] whitespace-nowrap ${
              selectedCategory === 'All' && !activeLegal && !infoView && !readingPost
                ? 'text-[#141414] font-bold'
                : 'text-gray-700'
            }`}
          >
            {t('portal.home', 'Home')}
          </button>
          {topNavCategories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => resetToHome(cat)}
              className={`transition-colors hover:text-[#D00000] whitespace-nowrap ${
                selectedCategory === cat && !activeLegal && !infoView && !readingPost
                  ? 'text-[#D00000] font-bold'
                  : 'text-gray-700'
              }`}
            >
              {cat}
            </button>
          ))}
          {customHeaderMenus.map((menu) => (
            <button
              key={menu.id}
              type="button"
              onClick={() => {
                const matchedCat = categoryList.find(
                  (c) => c.toLowerCase() === menu.label.toLowerCase()
                );
                if (matchedCat) {
                  resetToHome(matchedCat);
                } else {
                  openLegalBySlugOrKey(
                    menu.slug.replace(/^\//, ''),
                    menu.label,
                    `${menu.label} section synced from Website CMS (${menu.slug}).`
                  );
                }
              }}
              className="text-gray-700 hover:text-[#D00000] transition-colors whitespace-nowrap"
            >
              {menu.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              openLegalBySlugOrKey(
                'blog',
                'Editorial Blog & Dispatches',
                `${portalName} publishes behind-the-scenes reporting notes, methodology briefs, and newsroom dispatches.`
              )
            }
            className="text-gray-700 hover:text-[#D00000] transition-colors whitespace-nowrap"
          >
            {t('portal.blog', 'Blog')}
          </button>
          <button
            type="button"
            onClick={() =>
              openLegalBySlugOrKey(
                'faq',
                'Frequently Asked Questions',
                'Learn how our newsroom verifies multi-source claims, issues corrections, and supports bilingual journalism.'
              )
            }
            className="text-gray-700 hover:text-[#D00000] transition-colors whitespace-nowrap"
          >
            {t('portal.faq', 'FAQ')}
          </button>
        </nav>

        {/* Sub-views: Legal Page, Info Page, or Article Reader */}
        {activeLegal ? (
          <main className="px-6 md:px-10 py-10 min-h-[420px]">
            <div className="max-w-3xl mx-auto flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100">
                <span className="font-mono text-xs text-[#CC0000]">{activeLegal.slug}</span>
                <button
                  type="button"
                  onClick={() => setSelectedLegalKey(null)}
                  className="text-xs font-semibold text-[#CC0000] hover:underline"
                >
                  ← Back to Front Page
                </button>
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900">{activeLegal.title}</h1>
              <p className="text-sm md:text-base text-gray-600 leading-relaxed whitespace-pre-wrap">
                {activeLegal.content}
              </p>
            </div>
          </main>
        ) : infoView ? (
          <main className="px-6 md:px-10 py-10 min-h-[420px]">
            <div className="max-w-3xl mx-auto flex flex-col gap-4">
              <div className="flex items-center justify-between gap-2 pb-3 border-b border-gray-100">
                <span className="text-xs font-semibold uppercase tracking-wide text-[#CC0000]">
                  Newsroom Information
                </span>
                <button
                  type="button"
                  onClick={() => setInfoView(null)}
                  className="text-xs font-semibold text-[#CC0000] hover:underline"
                >
                  ← Back to Front Page
                </button>
              </div>
              <h1 className="text-2xl md:text-3xl font-bold text-gray-900">{infoView.title}</h1>
              <p className="text-sm md:text-base text-gray-600 leading-relaxed">{infoView.body}</p>
            </div>
          </main>
        ) : readingPost ? (
          <main className="px-6 md:px-10 py-8 min-h-[460px]">
            <div className="max-w-3xl mx-auto flex flex-col gap-5">
              <div className="flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setReadingPost(null)}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#CC0000] hover:underline"
                >
                  <i className="fa-solid fa-arrow-left text-[11px]" aria-hidden="true" />
                  <span>Back to Portal</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPublicPreviewOpen(false);
                    openPostInEditRoom(readingPost.id);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-gray-100 hover:bg-gray-200 text-xs font-semibold text-gray-800"
                >
                  <i className="fa-solid fa-pen-to-square text-[11px]" aria-hidden="true" />
                  <span>Edit in News Room</span>
                </button>
              </div>

              <div className="flex flex-col gap-2">
                <span className="self-start px-2.5 py-0.5 rounded-full bg-red-50 text-[#CC0000] text-xs font-semibold">
                  {readingPost.category}
                </span>
                <h1 className="text-2xl md:text-3xl font-bold text-gray-900 leading-tight">
                  {readingPost.headline}
                </h1>
                <p className="text-xs text-gray-500">
                  {readingPost.timestampLabel} &nbsp;|&nbsp; {readingPost.author}
                </p>
              </div>

              {readingPost.bannerSrc && (
                <div className="rounded-2xl overflow-hidden border border-gray-100">
                  <ResilientImage
                    src={readingPost.bannerSrc}
                    alt={readingPost.headline}
                    fallbackLabel={readingPost.category}
                    className="w-full h-64 md:h-80 object-cover"
                  />
                </div>
              )}

              <div className="text-sm md:text-base text-gray-700 leading-relaxed whitespace-pre-wrap">
                {readingPost.body}
              </div>
            </div>
          </main>
        ) : (
          <main>
            {/* Dark Hero Search Banner */}
            <section className="px-5 md:px-10 pt-6">
              <div className="rounded-2xl bg-[#161616] px-6 py-11 md:py-14 text-center flex flex-col items-center">
                <h1 className="text-2xl sm:text-3xl md:text-[34px] font-bold text-white tracking-tight max-w-2xl leading-tight">
                  {t('portal.welcome_prefix', 'Welcome To Independent News —')} {portalName}
                </h1>
                <p className="mt-2.5 text-xs sm:text-sm text-gray-400 max-w-xl">
                  {state.footerTagline || 'Trusted bilingual journalism in Bengali and English'}
                </p>

                <form
                  onSubmit={handleSearchSubmit}
                  className="mt-6 w-full max-w-[480px] bg-white rounded-full p-1.5 pl-4 flex items-center gap-2 shadow-sm"
                >
                  <i
                    className="fa-solid fa-magnifying-glass text-gray-400 text-xs shrink-0"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={searchInput}
                    onChange={(e) => {
                      setSearchInput(e.target.value);
                      if (!e.target.value.trim()) setActiveQuery('');
                    }}
                    placeholder={t('portal.search_placeholder', 'Search News Here')}
                    className="flex-1 min-w-0 bg-transparent border-0 text-xs sm:text-sm text-gray-800 placeholder:text-gray-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full bg-[#181818] hover:bg-black text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
                  >
                    {t('portal.search_button', 'Search')}
                  </button>
                </form>
              </div>

              {/* Centered Category Filter Pills */}
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedCategory === 'All'
                      ? 'bg-[#161616] text-white'
                      : 'bg-white border border-gray-200 text-gray-700 hover:border-gray-400'
                  }`}
                >
                  {t('portal.all', 'All')}
                </button>
                {categoryList.map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#161616] text-white font-semibold'
                          : 'bg-white border border-gray-200 text-gray-700 hover:border-gray-400'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Stories Section */}
            <section className="px-5 md:px-10 py-7 border-b border-gray-100">
              <div className="flex items-center justify-between gap-2 mb-5">
                <h2 className="text-lg md:text-xl font-bold text-gray-900">
                  {t('portal.stories', 'Stories')}
                </h2>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#CC0000] hover:underline whitespace-nowrap"
                >
                  <span>{t('portal.see_all', 'See All')}</span>
                  <i className="fa-solid fa-arrow-right text-[10px]" aria-hidden="true" />
                </button>
              </div>

              <div className="flex items-start gap-5 overflow-x-auto pb-1">
                {categoryList.map((cat) => {
                  const isActive = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setSelectedCategory(isActive ? 'All' : cat)}
                      className="flex flex-col items-center gap-1.5 shrink-0 group"
                    >
                      <span
                        className={`w-16 h-16 rounded-full p-[3px] border-2 transition-transform group-hover:scale-105 ${
                          isActive ? 'border-black' : 'border-[#CC0000]'
                        }`}
                      >
                        <span className="w-full h-full rounded-full bg-gradient-to-br from-[#201414] via-[#661212] to-[#B91C1C] flex items-center justify-center text-white font-bold text-sm">
                          {getCategoryShortCode(cat)}
                        </span>
                      </span>
                      <span className="text-[11px] font-medium text-gray-700 max-w-[74px] truncate">
                        {cat}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* News (Featured Story) Section */}
            <section className="px-5 md:px-10 py-8 border-b border-gray-100">
              <div className="flex items-center justify-between gap-2 mb-6">
                <h2 className="text-lg md:text-xl font-bold text-[#CC0000]">
                  {t('portal.news', 'News')}
                </h2>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#CC0000] hover:underline whitespace-nowrap"
                >
                  <span>{t('portal.see_all', 'See All')}</span>
                  <i className="fa-solid fa-arrow-right text-[10px]" aria-hidden="true" />
                </button>
              </div>

              {leadPost ? (
                <div
                  onClick={() => setReadingPost(leadPost)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setReadingPost(leadPost);
                    }
                  }}
                  className="grid grid-cols-1 md:grid-cols-12 gap-6 md:gap-8 items-center cursor-pointer group"
                >
                  <div className="md:col-span-5 flex flex-col items-start gap-2.5">
                    <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-[#CC0000] text-[11px] font-semibold">
                      {leadPost.category}
                    </span>
                    <h3 className="text-xl md:text-2xl font-bold text-gray-900 leading-snug group-hover:text-[#CC0000] transition-colors">
                      {leadPost.headline}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-500 leading-relaxed line-clamp-3">
                      {leadPost.metaDescription || leadPost.body}
                    </p>
                    <span className="text-xs text-gray-400 mt-1">
                      {leadPost.timestampLabel} &nbsp;|&nbsp;{' '}
                      <strong className="font-medium text-gray-600">{leadPost.author}</strong>
                    </span>
                  </div>

                  <div className="md:col-span-7">
                    <div className="relative rounded-2xl overflow-hidden h-60 sm:h-72 bg-gradient-to-br from-[#221D1D] via-[#5E2323] to-[#B72626] flex items-center justify-center shadow-sm">
                      {leadPost.bannerSrc ? (
                        <>
                          <ResilientImage
                            src={leadPost.bannerSrc}
                            alt={leadPost.headline}
                            fallbackLabel={leadPost.category}
                            className="w-full h-full object-cover opacity-85 group-hover:scale-[1.02] transition-transform duration-300"
                          />
                          <div className="absolute inset-0 bg-gradient-to-tr from-black/60 via-black/25 to-[#B72626]/35 flex items-center justify-center pointer-events-none">
                            <span className="px-4 py-1.5 rounded-full bg-black/35 backdrop-blur-[2px] text-white font-bold text-sm tracking-wide">
                              {leadPost.category}
                            </span>
                          </div>
                        </>
                      ) : (
                        <span className="text-white font-bold text-base">{leadPost.category}</span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="py-10 text-center text-sm text-gray-500">
                  No published stories match your current filter.
                </div>
              )}
            </section>

            {/* Latest News Section */}
            <section className="px-5 md:px-10 py-8 border-b border-gray-100">
              <div className="flex items-center justify-between gap-2 mb-5">
                <h2 className="text-lg md:text-xl font-bold text-gray-900">
                  {t('portal.latest_news', 'Latest News')}
                </h2>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#CC0000] hover:underline whitespace-nowrap"
                >
                  <span>{t('portal.see_all', 'See All')}</span>
                  <i className="fa-solid fa-arrow-right text-[10px]" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredPosts.map((post) => (
                  <article
                    key={post.id}
                    onClick={() => setReadingPost(post)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setReadingPost(post);
                      }
                    }}
                    className="rounded-xl border border-gray-200 bg-white p-3.5 hover:border-gray-300 hover:shadow-xs transition-all cursor-pointer flex flex-col gap-2.5 group"
                  >
                    <div className="h-36 rounded-lg bg-[#ECECEC] overflow-hidden flex items-center justify-center relative">
                      {post.bannerSrc ? (
                        <ResilientImage
                          src={post.bannerSrc}
                          alt={post.headline}
                          fallbackLabel={post.category}
                          className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                        />
                      ) : (
                        <span className="text-xs font-semibold text-gray-600">{post.category}</span>
                      )}
                    </div>
                    <span className="text-[11px] font-semibold text-[#CC0000]">
                      {post.category}
                    </span>
                    <h3 className="text-sm font-bold text-gray-900 leading-snug line-clamp-2 group-hover:text-[#CC0000] transition-colors">
                      {post.headline}
                    </h3>
                    <p className="text-xs text-gray-500 leading-relaxed line-clamp-2">
                      {post.metaDescription || post.body}
                    </p>
                    <span className="text-[11px] text-gray-400 mt-auto pt-1">
                      {post.timestampLabel}
                    </span>
                  </article>
                ))}
              </div>
            </section>

            {/* All News (Grouped Category Boxes) Section */}
            <section className="px-5 md:px-10 py-8">
              <div className="flex items-center justify-between gap-2 mb-5">
                <h2 className="text-lg md:text-xl font-bold text-gray-900">
                  {t('portal.all_news', 'All News')}
                </h2>
                <button
                  type="button"
                  onClick={() => setSelectedCategory('All')}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#CC0000] hover:underline whitespace-nowrap"
                >
                  <span>{t('portal.see_all', 'See All')}</span>
                  <i className="fa-solid fa-arrow-right text-[10px]" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {groupedByCategory.map(([catName, posts]) => (
                  <div
                    key={catName}
                    className="rounded-xl border border-gray-200 bg-white p-4 flex flex-col gap-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-bold text-gray-900">{catName}</h3>
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(catName)}
                        className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#CC0000] hover:underline whitespace-nowrap"
                      >
                        <span>See All</span>
                        <i className="fa-solid fa-arrow-right text-[9px]" aria-hidden="true" />
                      </button>
                    </div>

                    <div className="flex flex-col gap-2.5">
                      {posts.map((post) => (
                        <button
                          key={post.id}
                          type="button"
                          onClick={() => setReadingPost(post)}
                          className="w-full text-left rounded-lg border border-gray-200 hover:border-gray-300 px-3.5 py-3 transition-colors flex flex-col gap-1"
                        >
                          <span className="text-[11px] font-semibold text-[#CC0000]">
                            {post.category}
                          </span>
                          <span className="text-sm font-bold text-gray-900 leading-snug">
                            {post.headline}
                          </span>
                          <span className="text-[11px] text-gray-400">
                            {post.timestampLabel}
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </main>
        )}

        {/* Dark Portal Footer with Crimson Top Border */}
        <footer className="bg-[#111111] border-t-2 border-[#CC0000] px-6 md:px-10 pt-10 pb-6 text-gray-300">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            <div className="flex flex-col gap-2">
              {state.footerLogoDataUrl ? (
                <img
                  src={state.footerLogoDataUrl}
                  alt={portalName}
                  className="h-7 max-w-[140px] object-contain object-left mb-1"
                />
              ) : null}
              <span className="text-base font-bold text-white">{portalName}</span>
              <p className="text-xs text-gray-400 leading-relaxed">
                {state.footerTagline || 'Trusted bilingual journalism in Bengali and English'}
              </p>
              <span className="text-xs text-gray-500">editorial@newspulse.media</span>
            </div>

            <div className="flex flex-col gap-2 text-xs text-gray-400">
              <button
                type="button"
                onClick={() =>
                  openLegalBySlugOrKey(
                    'about',
                    `About ${portalName}`,
                    `${portalName} delivers independent, verified digital journalism.`
                  )
                }
                className="text-left hover:text-white transition-colors w-fit"
              >
                About Us
              </button>
              <button
                type="button"
                onClick={() =>
                  openLegalBySlugOrKey(
                    'ethics',
                    'Editorial Policy',
                    'Every story undergoes multi-source verification, human editorial review, and transparent attribution standards.'
                  )
                }
                className="text-left hover:text-white transition-colors w-fit"
              >
                Editorial Policy
              </button>
              <button
                type="button"
                onClick={() =>
                  openLegalBySlugOrKey(
                    'privacy',
                    'Privacy Policy',
                    'We respect reader privacy and never sell personal subscriber information.'
                  )
                }
                className="text-left hover:text-white transition-colors w-fit"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() =>
                  openLegalBySlugOrKey(
                    'blog',
                    'Editorial Blog',
                    'Behind-the-scenes reporting notes and newsroom methodology.'
                  )
                }
                className="text-left hover:text-white transition-colors w-fit"
              >
                Blog
              </button>
              <button
                type="button"
                onClick={() =>
                  openLegalBySlugOrKey(
                    'rss',
                    'RSS Feed',
                    `Syndicated RSS feed active at /rss.xml (${livePosts.length} live stories).`
                  )
                }
                className="text-left hover:text-white transition-colors w-fit"
              >
                RSS Feed
              </button>
            </div>

            <div className="flex flex-col gap-2 text-xs text-gray-400">
              <button
                type="button"
                onClick={() =>
                  openLegalBySlugOrKey(
                    'contact',
                    'Contact Newsroom',
                    'Reach our editorial desk or partnerships team at editorial@newspulse.media.'
                  )
                }
                className="text-left hover:text-white transition-colors w-fit"
              >
                Contact
              </button>
              <button
                type="button"
                onClick={() =>
                  openLegalBySlugOrKey(
                    'corrections',
                    'Corrections & Clarifications',
                    'We promptly correct factual errors and note updates transparently at the top of affected articles.'
                  )
                }
                className="text-left hover:text-white transition-colors w-fit"
              >
                Corrections
              </button>
              <button
                type="button"
                onClick={() =>
                  openLegalBySlugOrKey(
                    'terms',
                    'Terms of Use',
                    'Use of our digital publications is governed by our fair-use and syndication licensing policies.'
                  )
                }
                className="text-left hover:text-white transition-colors w-fit"
              >
                Terms of Use
              </button>
              <button
                type="button"
                onClick={() =>
                  openLegalBySlugOrKey(
                    'faq',
                    'Frequently Asked Questions',
                    'Answers about subscriptions, bilingual language switching, and editorial verification.'
                  )
                }
                className="text-left hover:text-white transition-colors w-fit"
              >
                FAQ
              </button>
              {customLegalPages.map((page) => (
                <button
                  key={page.key}
                  type="button"
                  onClick={() => {
                    setReadingPost(null);
                    setInfoView(null);
                    setSelectedLegalKey(page.key);
                  }}
                  className="text-left hover:text-white transition-colors w-fit"
                >
                  {page.label}
                </button>
              ))}
            </div>

            {/* Right Column: FOLLOW US + Social Icons */}
            <div className="flex flex-col gap-3 lg:items-end">
              <span className="text-xs font-bold tracking-widest uppercase text-white">
                FOLLOW US
              </span>
              {state.footerSocials.length > 0 && (
                <div className="flex flex-wrap items-center lg:justify-end gap-2.5">
                  {state.footerSocials.map((soc) => {
                    const safeHref = isSafeHttpUrl(soc.url) ? soc.url.trim() : undefined;
                    return safeHref ? (
                      <a
                        key={soc.id}
                        href={safeHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={soc.platform}
                        title={`${soc.platform} (${soc.url})`}
                        className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#CC0000] text-gray-200 hover:text-white inline-flex items-center justify-center transition-colors text-sm"
                      >
                        <i className={extractFaClass(soc.faClass)} aria-hidden="true" />
                      </a>
                    ) : (
                      <span
                        key={soc.id}
                        aria-label={soc.platform}
                        title={`${soc.platform} (${soc.url})`}
                        className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#CC0000] text-gray-200 hover:text-white inline-flex items-center justify-center transition-colors text-sm"
                      >
                        <i className={extractFaClass(soc.faClass)} aria-hidden="true" />
                      </span>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          <div className="mt-8 pt-5 border-t border-white/10 text-[11px] text-gray-500">
            © 2026 {portalName}. All rights reserved.
          </div>
        </footer>
      </div>
    </div>
  );
};
