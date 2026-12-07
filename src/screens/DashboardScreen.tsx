import React, { useState } from 'react';
import { extractFaClass, useNewsPulse } from '../context/NewsPulseContext';

const WEEKLY_VELOCITY = [
  { day: 'Mon', height: '52%', opacity: 'bg-light-primary/25', stories: 24, citations: '6.8K' },
  { day: 'Tue', height: '68%', opacity: 'bg-light-primary/45', stories: 31, citations: '9.4K' },
  { day: 'Wed', height: '60%', opacity: 'bg-light-primary/60', stories: 28, citations: '8.7K' },
  { day: 'Thu', height: '84%', opacity: 'bg-light-primary/75', stories: 39, citations: '14.2K' },
  { day: 'Fri', height: '94%', opacity: 'bg-light-primary', stories: 46, citations: '18.4K' },
  { day: 'Sat', height: '48%', opacity: 'bg-light-primary/50', stories: 21, citations: '5.9K' },
  { day: 'Sun', height: '76%', opacity: 'bg-light-primary/70', stories: 35, citations: '12.1K' },
];

export const DashboardScreen: React.FC = () => {
  const { state, setState, navigate, liveVisitors, liveDelta } = useNewsPulse();
  const [faInput, setFaInput] = useState(state.brandFaClass);
  const [selectedDayIdx, setSelectedDayIdx] = useState<number>(4);

  const liveAddedCount = Math.max(0, state.posts.filter((p) => p.status === 'Live').length - 2);
  const reviewCount = 19 + Math.max(0, state.posts.filter((p) => p.status === 'In Review').length - 1);
  const publishedTotal = 1428 + liveAddedCount;
  const scheduledTotal =
    state.tomorrowScheduledBaseCount + Math.max(0, state.researchQueue.length - 3);

  const selectedDay = WEEKLY_VELOCITY[selectedDayIdx];

  const handleFaChange = (val: string) => {
    setFaInput(val);
    const parsed = extractFaClass(val);
    setState((prev) => ({ ...prev, brandFaClass: parsed }));
  };

  return (
    <section className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-stretch">
      {/* Live Visitor Counter Banner */}
      <article className="md:col-span-12 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 px-gutter-lg py-gutter-md shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md">
          <div className="w-10 h-10 rounded-lg bg-success-container text-on-success-container flex items-center justify-center shrink-0">
            <i className="fa-solid fa-tower-broadcast text-base" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-light-primary opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-light-primary" />
              </span>
              <span className="font-label text-label-md text-light-on-surface-variant">
                Live Visitor Counter
              </span>
              <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                Real-time
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 mt-0.5">
              <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
                {liveVisitors.toLocaleString()}
              </span>
              <span className="font-label text-label-md text-on-success-container bg-success-container px-2 py-0.5 rounded-full tabular-nums">
                +{liveDelta} / min
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                active readers on site right now
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <div className="px-3 py-1.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 flex items-center gap-2">
            <i className="fa-solid fa-fire text-xs text-light-primary" aria-hidden="true" />
            <span className="font-label text-label-sm text-light-on-surface-variant">Top Desk:</span>
            <span className="font-label text-label-md text-light-on-surface">Tech &amp; AI (614)</span>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 flex items-center gap-2">
            <i className="fa-solid fa-mobile-screen text-xs text-light-primary" aria-hidden="true" />
            <span className="font-label text-label-sm text-light-on-surface-variant">Mobile:</span>
            <span className="font-label text-label-md text-light-on-surface tabular-nums">68%</span>
          </div>
          <div className="px-3 py-1.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 flex items-center gap-2">
            <i className="fa-solid fa-globe text-xs text-light-primary" aria-hidden="true" />
            <span className="font-label text-label-sm text-light-on-surface-variant">Countries:</span>
            <span className="font-label text-label-md text-light-on-surface tabular-nums">42</span>
          </div>
        </div>
      </article>

      {/* Top 4 Soft KPI Bento Cards */}
      <article className="md:col-span-3 h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
        <header className="flex items-center justify-between">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Published Stories
          </span>
          <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center">
            <i className="fa-solid fa-newspaper" aria-hidden="true" />
          </span>
        </header>
        <div className="flex items-center justify-between gap-2">
          <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
            {publishedTotal.toLocaleString()}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
            +14.2%
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          {38 + liveAddedCount} published today across {state.cmsCategories.length} desks
        </p>
      </article>

      <article className="md:col-span-3 h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
        <header className="flex items-center justify-between">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Monthly Readers
          </span>
          <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center">
            <i className="fa-solid fa-eye" aria-hidden="true" />
          </span>
        </header>
        <div className="flex items-center justify-between gap-2">
          <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
            842K
          </span>
          <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
            +9.8%
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          4m 18s average article read time
        </p>
      </article>

      <article className="md:col-span-3 h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
        <header className="flex items-center justify-between">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Next-Day Scheduled
          </span>
          <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center">
            <i className="fa-solid fa-calendar-check" aria-hidden="true" />
          </span>
        </header>
        <div className="flex items-center justify-between gap-2">
          <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
            {scheduledTotal}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm tabular-nums">
            06:00 AM
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Queued from Research Room
        </p>
      </article>

      <article className="md:col-span-3 h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
        <header className="flex items-center justify-between">
          <span className="font-label text-label-md text-light-on-surface-variant">
            SEO &amp; AI Index Score
          </span>
          <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center">
            <i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" />
          </span>
        </header>
        <div className="flex items-center justify-between gap-2">
          <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
            94.6
          </span>
          <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
            Optimal
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          SEO, AEO, GEO, SXO &amp; AIO active
        </p>
      </article>

      {/* Large Bento Card: Reports & Traffic Chart (7 cols) */}
      <article className="md:col-span-7 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Publishing &amp; AI Citation Velocity
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              7-day article output vs. AI search citations
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('analyze-report')}
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded bg-light-surface-container-low text-light-primary hover:bg-light-surface-container transition-colors duration-state-change whitespace-nowrap"
          >
            <i className="fa-solid fa-chart-line text-sm" aria-hidden="true" />
            <span className="font-label text-label-md">Analyze Report</span>
          </button>
        </header>

        {/* Clean Interactive CSS Bar Chart */}
        <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4 px-2 bg-light-surface-container-low/60 rounded-md p-gutter-md">
          {WEEKLY_VELOCITY.map((bar, idx) => {
            const isSelected = idx === selectedDayIdx;
            return (
              <button
                key={bar.day}
                type="button"
                onClick={() => setSelectedDayIdx(idx)}
                title={`${bar.day}: ${bar.stories} stories, ${bar.citations} AI citations`}
                className="flex flex-col items-center gap-2 h-full justify-end group focus:outline-none"
              >
                <div
                  style={{ height: bar.height }}
                  className={`w-full max-w-[32px] rounded-t-sm transition-all duration-state-change ${
                    isSelected
                      ? 'bg-light-primary ring-2 ring-light-primary/30'
                      : `${bar.opacity} group-hover:bg-light-primary/85`
                  }`}
                />
                <span
                  className={`font-label text-label-sm ${
                    isSelected ? 'text-light-primary' : 'text-light-on-surface-variant'
                  }`}
                >
                  {bar.day}
                </span>
              </button>
            );
          })}
        </div>

        <footer className="flex items-center justify-between pt-2 border-t border-light-outline-variant/40 text-body-sm text-light-on-surface-variant">
          <span className="tabular-nums">
            {selectedDayIdx === 4 ? 'Peak day: Friday' : `${selectedDay.day} snapshot`}:{' '}
            {selectedDay.stories} stories, {selectedDay.citations} AI citations
          </span>
          <button
            type="button"
            onClick={() => navigate('reports')}
            className="font-label text-label-md text-light-primary hover:underline whitespace-nowrap"
          >
            View Full Reports
          </button>
        </footer>
      </article>

      {/* Bento Card: AI & News Room Quick Launch (5 cols) */}
      <article className="md:col-span-5 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
        <header className="flex items-center justify-between">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              AI &amp; News Room
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Write, manage, and schedule next-day stories
            </p>
          </div>
          <i className="fa-solid fa-pen-nib text-light-primary text-title-lg" aria-hidden="true" />
        </header>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => navigate('ai-news-room', 'edit-room')}
            className="flex items-center justify-between p-3 rounded-md bg-light-surface-container-low hover:bg-light-surface-container transition-colors duration-state-change text-left"
          >
            <span className="flex items-center gap-3">
              <i className="fa-solid fa-feather-pointed text-light-primary" aria-hidden="true" />
              <span>
                <span className="block font-title text-title-md text-light-on-surface">
                  Edit Room
                </span>
                <span className="block font-body text-body-sm text-light-on-surface-variant">
                  Write breaking, tech, &amp; feature news
                </span>
              </span>
            </span>
            <i className="fa-solid fa-arrow-right text-light-on-surface-variant text-sm" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => navigate('ai-news-room', 'all-post')}
            className="flex items-center justify-between p-3 rounded-md bg-light-surface-container-low hover:bg-light-surface-container transition-colors duration-state-change text-left"
          >
            <span className="flex items-center gap-3">
              <i className="fa-solid fa-layer-group text-light-primary" aria-hidden="true" />
              <span>
                <span className="block font-title text-title-md text-light-on-surface">
                  All Post
                </span>
                <span className="block font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {publishedTotal.toLocaleString()} published · {reviewCount} in review
                </span>
              </span>
            </span>
            <i className="fa-solid fa-arrow-right text-light-on-surface-variant text-sm" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => navigate('ai-news-room', 'research-room')}
            className="flex items-center justify-between p-3 rounded-md bg-light-surface-container-low hover:bg-light-surface-container transition-colors duration-state-change text-left"
          >
            <span className="flex items-center gap-3">
              <i className="fa-solid fa-flask text-light-primary" aria-hidden="true" />
              <span>
                <span className="block font-title text-title-md text-light-on-surface">
                  Research Room
                </span>
                <span className="block font-body text-body-sm text-light-on-surface-variant tabular-nums">
                  {scheduledTotal} next-day scheduled posts
                </span>
              </span>
            </span>
            <i className="fa-solid fa-arrow-right text-light-on-surface-variant text-sm" aria-hidden="true" />
          </button>
        </div>
      </article>

      {/* Bento Card: AI Config Status (4 cols) */}
      <article className="md:col-span-4 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
        <header className="flex items-center justify-between">
          <h2 className="font-title text-title-lg text-light-on-surface">AI Config</h2>
          <button
            type="button"
            onClick={() => navigate('ai-config')}
            className="font-label text-label-md text-light-primary hover:underline"
          >
            Configure
          </button>
        </header>
        <div className="grid grid-cols-2 gap-2">
          <div className="p-2.5 rounded bg-light-surface-container-low flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface">Open Router</span>
            <i className="fa-solid fa-circle-check text-success text-sm" aria-hidden="true" />
          </div>
          <div className="p-2.5 rounded bg-light-surface-container-low flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface">Omini Router</span>
            <i className="fa-solid fa-circle-check text-success text-sm" aria-hidden="true" />
          </div>
          <div className="p-2.5 rounded bg-light-surface-container-low flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface">API Key</span>
            <i className="fa-solid fa-lock text-light-primary text-sm" aria-hidden="true" />
          </div>
          <div className="p-2.5 rounded bg-light-surface-container-low flex items-center justify-between">
            <span className="font-label text-label-md text-light-on-surface">Local / SSO</span>
            <i className="fa-solid fa-user-shield text-light-on-surface-variant text-sm" aria-hidden="true" />
          </div>
        </div>
      </article>

      {/* Bento Card: Social Share Config (4 cols) */}
      <article className="md:col-span-4 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
        <header className="flex items-center justify-between">
          <h2 className="font-title text-title-lg text-light-on-surface">Social Share Config</h2>
          <button
            type="button"
            onClick={() => navigate('social-share')}
            className="font-label text-label-md text-light-primary hover:underline"
          >
            Manage Pages
          </button>
        </header>
        <div className="flex flex-col gap-2">
          {state.socialPages.slice(0, 2).map((page) => (
            <div
              key={page.id}
              className="flex items-center justify-between px-3 py-2 rounded bg-light-surface-container-low"
            >
              <span className="flex items-center gap-2 font-body text-body-md text-light-on-surface truncate">
                <i className={`${page.icon} ${page.iconColorClass}`} aria-hidden="true" />
                <span className="truncate">
                  {page.pageUrl ? page.pageUrl.replace(/^https?:\/\/[^/]+/, '') || page.pageUrl : page.title}
                </span>
              </span>
              <span className="font-label text-label-sm text-light-on-surface-variant shrink-0">
                {page.pageUrl.trim() ? 'URL saved' : 'Setup Pending'}
              </span>
            </div>
          ))}
        </div>
      </article>

      {/* Bento Card: Font Awesome Icon Paste Box (4 cols) */}
      <article className="md:col-span-4 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
        <header className="flex items-center justify-between">
          <h2 className="font-title text-title-lg text-light-on-surface">
            Font Awesome Icon Box
          </h2>
          <span className="w-9 h-9 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center text-title-lg">
            <i className={state.brandFaClass} aria-hidden="true" />
          </span>
        </header>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Paste Font Awesome class or &lt;i&gt; tag
          </span>
          <input
            type="text"
            value={faInput}
            onChange={(e) => handleFaChange(e.target.value)}
            placeholder="e.g. fa-solid fa-newspaper"
            className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus:ring-1 focus:ring-light-primary"
          />
        </label>
      </article>

      {/* Bento Card: Website CMS (Categories, Catalogs, Menus) (12 cols) */}
      <article className="md:col-span-12 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant/40">
          <div className="flex items-center gap-3">
            <span className="w-9 h-9 rounded-md bg-light-secondary-container text-light-primary inline-flex items-center justify-center shrink-0">
              <i className="fa-solid fa-sitemap" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">Website CMS</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Manage public site categories, editorial catalogs, and navigation menus.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => navigate('website-cms')}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors duration-state-change whitespace-nowrap shrink-0"
          >
            <i className="fa-solid fa-sliders" aria-hidden="true" />
            <span>Manage Website CMS</span>
          </button>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
          {/* Categories */}
          <div className="p-gutter-md rounded-md bg-light-surface-container-low/80 border border-light-outline-variant/50 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-title text-title-md text-light-on-surface">
                <i className="fa-solid fa-folder-tree mr-2 text-light-primary" aria-hidden="true" />
                Categories
              </span>
              <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm tabular-nums">
                {state.cmsCategories.length} Active
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {state.cmsCategories.map((cat) => (
                <span
                  key={cat.id}
                  className="px-2.5 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 font-label text-label-sm text-light-on-surface"
                >
                  {cat.name}
                </span>
              ))}
            </div>
          </div>

          {/* Catalogs */}
          <div className="p-gutter-md rounded-md bg-light-surface-container-low/80 border border-light-outline-variant/50 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-title text-title-md text-light-on-surface">
                <i className="fa-solid fa-layer-group mr-2 text-light-primary" aria-hidden="true" />
                Catalogs
              </span>
              <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm tabular-nums">
                {state.cmsCatalogs.length} Collections
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {state.cmsCatalogs.map((cat) => (
                <span
                  key={cat.id}
                  className="px-2.5 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 font-label text-label-sm text-light-on-surface"
                >
                  {cat.name}
                </span>
              ))}
            </div>
          </div>

          {/* Menus */}
          <div className="p-gutter-md rounded-md bg-light-surface-container-low/80 border border-light-outline-variant/50 flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="font-title text-title-md text-light-on-surface">
                <i className="fa-solid fa-bars-staggered mr-2 text-light-primary" aria-hidden="true" />
                Menus
              </span>
              <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
                {state.cmsMenus.length} Links
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {state.cmsMenus.map((menu) => (
                <span
                  key={menu.id}
                  className="px-2.5 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 font-label text-label-sm text-light-on-surface"
                >
                  {menu.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      </article>
    </section>
  );
};
