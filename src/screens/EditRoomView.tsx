import React, { useState } from 'react';
import { AI_POSTER_CANDIDATES } from '../data/initialData';
import { useNewsPulse } from '../context/NewsPulseContext';
import { NewsPost, ScheduleSlot } from '../types/newspulse';
import { NewsRoomTabs } from '../components/NewsRoomTabs';
import { ResilientImage } from '../components/ResilientImage';
import { AioContentValidatorCard } from '../components/AioContentValidatorCard';
import { buildPostSlug, ensureSlugFromTitle } from '../utils/slugify';
import { fetchGemini } from '../lib/geminiApi';

export const EditRoomView: React.FC = () => {
  const { state, setState, navigate } = useNewsPulse();

  const activePost: NewsPost =
    state.posts.find((p) => p.id === state.activeDraftId) || state.posts[0];

  const updateActivePost = (patch: Partial<NewsPost>) => {
    setState((prev) => ({
      ...prev,
      posts: prev.posts.map((p) => (p.id === activePost.id ? { ...p, ...patch } : p)),
    }));
  };

  const [autosaveStatus, setAutosaveStatus] = useState('Autosaved 12s ago');
  const [slugAutoSync, setSlugAutoSync] = useState(true);
  const [aiPrompt, setAiPrompt] = useState('');
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);

  const handleHeadlineChange = (nextHeadline: string) => {
    const patch: Partial<NewsPost> = { headline: nextHeadline };
    if (slugAutoSync || !activePost.slug.trim()) {
      patch.slug = buildPostSlug(nextHeadline, activePost.category || activePost.desk);
    }
    updateActivePost(patch);
  };

  // Research Gate state
  const [rgSource, setRgSource] = useState('Google News');
  const [rgQuery, setRgQuery] = useState('Global AI compute grid renewable energy milestone');
  const [rgBadge, setRgBadge] = useState('Google News');
  const [rgStatusText, setRgStatusText] = useState('Authenticity: 96% Verified (4 Sources)');
  const [rgCorroborated, setRgCorroborated] = useState(
    'Cross-checked: Google, Bing, Reuters & Official Filings'
  );
  const [rgHeadline, setRgHeadline] = useState(
    'European & Pacific Datacenters Hit 40% Clean-Grid Milestone Ahead of 2027 Target'
  );
  const [rgSummary, setRgSummary] = useState(
    `Synthesized from 4 verified sources via ${state.activeAIProvider}: Regional grid filings confirm liquid-cooled AI clusters shifted 18% of peak evening load onto hydro and offshore wind contracts with sub-45ms latency.`
  );

  // AI Image Finder state
  const [imgQuery, setImgQuery] = useState('AI datacenter renewable energy offshore wind grid');
  const [posterFormat, setPosterFormat] = useState<'WebP' | 'AVIF'>('WebP');
  const [posterCandidates, setPosterCandidates] = useState(AI_POSTER_CANDIDATES);

  // Schedule state
  const [schedFilter, setSchedFilter] = useState<'all' | 'today' | 'tomorrow'>('all');
  const [schedDate, setSchedDate] = useState('2026-12-06');
  const [schedTime, setSchedTime] = useState('14:30');
  const [schedDesk, setSchedDesk] = useState('Tech & AI');

  const wordCount = activePost.body.trim()
    ? activePost.body.trim().split(/\s+/).length
    : 0;
  const readMins = Math.max(1, Math.ceil(wordCount / 200));

  const callEditAI = async (
    action: 'headline' | 'description' | 'section' | 'story' | 'factcheck'
  ) => {
    setBusyAction(action);
    setAiError(null);
    try {
      const res = await fetchGemini('/api/ai/edit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          headline: activePost.headline,
          body: activePost.body,
          prompt: aiPrompt,
          newsType: activePost.newsType,
          tone: activePost.tone,
          provider: state.activeAIProvider,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'AI generation failed');

      if (action === 'headline' && data.text) {
        updateActivePost({
          headline: data.text,
          ...(slugAutoSync || !activePost.slug.trim()
            ? { slug: buildPostSlug(data.text, activePost.category || activePost.desk) }
            : {}),
        });
        setAutosaveStatus(`Headline updated with ${state.activeAIProvider}`);
      } else if (action === 'description' && data.text) {
        updateActivePost({ body: data.text });
        setAutosaveStatus(`Body drafted with ${state.activeAIProvider}`);
      } else if (action === 'section' && data.text) {
        updateActivePost({ body: `${activePost.body.trim()}\n\n${data.text}` });
        setAiPrompt('');
        setAutosaveStatus(`Section appended via ${state.activeAIProvider}`);
      } else if (action === 'story') {
        const nextHeadline = data.headline || activePost.headline;
        updateActivePost({
          headline: nextHeadline,
          body: data.body || activePost.body,
          ...(slugAutoSync || !activePost.slug.trim()
            ? { slug: buildPostSlug(nextHeadline, activePost.category || activePost.desk) }
            : {}),
        });
        setAutosaveStatus(`Story generated with ${state.activeAIProvider}`);
      } else if (action === 'factcheck') {
        updateActivePost({
          factCheckConfidence: Number(data.confidence) || 96,
          factCheckNote: data.summary || activePost.factCheckNote,
        });
        setAutosaveStatus('Fact-check verified');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to reach AI service.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleResearch = async (pushToComposer: boolean) => {
    setBusyAction(pushToComposer ? 'rg-create' : 'rg-verify');
    setAiError(null);
    try {
      const res = await fetchGemini('/api/ai/research', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: rgSource,
          query: rgQuery,
          provider: state.activeAIProvider,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Research verification failed');

      setRgBadge(rgSource);
      setRgHeadline(data.headline || rgHeadline);
      setRgSummary(data.summary || rgSummary);
      setRgCorroborated(
        data.corroboratedText || `Cross-checked: ${rgSource} & corroborating outlets`
      );
      setRgStatusText(
        pushToComposer
          ? `Researched & Created (${state.activeAIProvider})`
          : `Authenticity: ${data.authenticityScore || 97}% Verified (${data.sourceCount || 4} Sources)`
      );

      if (pushToComposer && data.headline && data.summary) {
        updateActivePost({
          headline: data.headline,
          body: data.summary,
          ...(slugAutoSync || !activePost.slug.trim()
            ? { slug: buildPostSlug(data.headline, activePost.category || activePost.desk) }
            : {}),
        });
        setAutosaveStatus('Draft updated from Research Gate');
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to complete research.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAutoMeta = async () => {
    setBusyAction('auto-meta');
    setAiError(null);
    try {
      const res = await fetchGemini('/api/ai/meta', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          headline: activePost.headline,
          body: activePost.body,
          categories: state.cmsCategories.map((c) => c.name),
          catalogs: state.cmsCatalogs.map((c) => c.name),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Meta generation failed');

      updateActivePost({
        slug: data.slug || activePost.slug,
        category: data.category || activePost.category,
        catalog: data.catalog || activePost.catalog,
        tags: data.tags || activePost.tags,
        metaTitle: (data.metaTitle || activePost.headline).slice(0, 60),
        metaDescription: (data.metaDescription || '').slice(0, 160),
      });
      setAutosaveStatus('Taxonomy & SEO meta generated');
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to generate SEO metadata.');
    } finally {
      setBusyAction(null);
    }
  };

  const handlePublishNews = () => {
    const safeSlug = ensureSlugFromTitle(
      activePost.slug,
      activePost.headline,
      activePost.category || activePost.desk
    );
    updateActivePost({ status: 'Live', timestampLabel: 'Just now', slug: safeSlug });
    setAutosaveStatus('Published Live');
  };

  const handleSaveDraft = () => {
    setAutosaveStatus('Draft saved just now');
  };

  const handleGeneratePosterShuffle = () => {
    const queryLower = imgQuery.toLowerCase();
    const sorted = [...AI_POSTER_CANDIDATES].sort((a, b) => {
      const aMatch = queryLower.split(/\s+/).some((w) => w && a.label.toLowerCase().includes(w))
        ? -1
        : 0;
      const bMatch = queryLower.split(/\s+/).some((w) => w && b.label.toLowerCase().includes(w))
        ? -1
        : 0;
      return aMatch - bMatch;
    });
    setPosterCandidates(sorted);
    setAutosaveStatus(`Poster candidates refreshed (${posterFormat})`);
  };

  const handleAddSchedule = () => {
    const dayKey = schedDate.endsWith('07') ? 'tomorrow' : 'today';
    const newSlot: ScheduleSlot = {
      id: `sched-${Date.now()}`,
      dayKey,
      dateLabel: `${schedDate} · ${schedTime}`,
      dateValue: schedDate,
      timeValue: schedTime,
      headline: activePost.headline || 'Scheduled News Story',
      desk: schedDesk,
      catalog: activePost.catalog || 'Top Breaking',
      status: 'Scheduled',
    };
    setState((prev) => ({
      ...prev,
      scheduleSlots: [newSlot, ...prev.scheduleSlots],
    }));
  };

  const toggleSlotStatus = (slotId: string) => {
    const order: ScheduleSlot['status'][] = ['Scheduled', 'Auto-Queue', 'Paused'];
    setState((prev) => ({
      ...prev,
      scheduleSlots: prev.scheduleSlots.map((slot) => {
        if (slot.id !== slotId) return slot;
        const next = order[(order.indexOf(slot.status) + 1) % order.length];
        return { ...slot, status: next };
      }),
    }));
  };

  const removeSlot = (slotId: string) => {
    setState((prev) => ({
      ...prev,
      scheduleSlots: prev.scheduleSlots.filter((s) => s.id !== slotId),
    }));
  };

  const visibleSlots = state.scheduleSlots.filter(
    (s) => schedFilter === 'all' || s.dayKey === schedFilter
  );

  const categoryOptions = Array.from(
    new Set([
      ...state.cmsCategories.map((c) => c.name),
      'Tech & AI',
      'World & Policy',
      'Markets & Energy',
      'Climate & Infrastructure',
    ])
  );

  const catalogOptions = Array.from(
    new Set([
      ...state.cmsCatalogs.map((c) => c.name),
      'Top Breaking',
      'Morning Dispatch',
      'AI & Future Tech',
      'Deep Dive Archive',
    ])
  );

  return (
    <div className="flex flex-col gap-gutter-md">
      <NewsRoomTabs
        showSelectAI
        rightSlot={
          <div className="flex items-center gap-gutter-sm">
            <span className="px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap">
              {autosaveStatus}
            </span>
            <button
              type="button"
              onClick={handlePublishNews}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg shadow-sm transition-colors duration-state-change whitespace-nowrap shrink-0"
            >
              <i className="fa-solid fa-paper-plane" aria-hidden="true" />
              <span>Publish News</span>
            </button>
          </div>
        }
      />

      {aiError ? (
        <div className="px-4 py-3 rounded-lg bg-light-error-container text-light-on-error-container border border-light-error/30 font-body text-body-md flex items-center justify-between gap-2">
          <span>{aiError}</span>
          <button
            type="button"
            onClick={() => setAiError(null)}
            className="font-label text-label-sm underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* Bento Grid Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
        {/* Left 8-col: Article Composer */}
        <article className="lg:col-span-8 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-1 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                {activePost.draftNumber}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                {wordCount} words · {readMins} min read
              </span>
            </div>

            <select
              aria-label="News Type"
              value={activePost.newsType}
              onChange={(e) => updateActivePost({ newsType: e.target.value })}
              className="px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface"
            >
              <option>Breaking News</option>
              <option>Investigative Feature</option>
              <option>Tech &amp; AI Brief</option>
              <option>Market Analysis</option>
              <option>Opinion / Editorial</option>
            </select>
          </header>

          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="headline-input"
                className="font-label text-label-md text-light-on-surface-variant"
              >
                Headline
              </label>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => callEditAI('headline')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-light-secondary-container text-light-on-secondary-container hover:bg-light-primary hover:text-light-on-primary font-label text-label-sm transition-colors duration-state-change disabled:opacity-60"
              >
                <i
                  className={`fa-solid ${
                    busyAction === 'headline' ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'
                  }`}
                  aria-hidden="true"
                />
                <span>Write Headline with {state.activeAIProvider}</span>
              </button>
            </div>
            <input
              id="headline-input"
              type="text"
              value={activePost.headline}
              onChange={(e) => handleHeadlineChange(e.target.value)}
              className="w-full px-4 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant font-headline text-headline-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor="description-input"
                className="font-label text-label-md text-light-on-surface-variant"
              >
                Description &amp; Article Body
              </label>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => callEditAI('description')}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-light-secondary-container text-light-on-secondary-container hover:bg-light-primary hover:text-light-on-primary font-label text-label-sm transition-colors duration-state-change disabled:opacity-60"
              >
                <i
                  className={`fa-solid ${
                    busyAction === 'description' ? 'fa-spinner fa-spin' : 'fa-pen-fancy'
                  }`}
                  aria-hidden="true"
                />
                <span>Write Description with {state.activeAIProvider}</span>
              </button>
            </div>
            <textarea
              id="description-input"
              rows={8}
              value={activePost.body}
              onChange={(e) => updateActivePost({ body: e.target.value })}
              className="w-full px-4 py-3 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </div>

          {/* AI Generation Prompt Bar */}
          <div className="p-3 rounded-md bg-light-surface-container-low border border-light-outline-variant/60 flex flex-wrap items-center gap-gutter-sm">
            <i className="fa-solid fa-wand-magic-sparkles text-light-primary" aria-hidden="true" />
            <input
              type="text"
              value={aiPrompt}
              onChange={(e) => setAiPrompt(e.target.value)}
              placeholder="Ask selected AI to rewrite headline, expand description, or add quotes..."
              className="flex-1 min-w-[200px] bg-transparent border-0 font-body text-body-md text-light-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded px-2 py-1"
            />
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => callEditAI('section')}
              className="px-3 py-1.5 rounded bg-light-secondary-container text-light-on-secondary-container hover:bg-light-primary hover:text-light-on-primary font-label text-label-md transition-colors disabled:opacity-60 whitespace-nowrap"
            >
              {busyAction === 'section' ? 'Generating...' : 'Generate Section'}
            </button>
          </div>

          <footer className="pt-gutter-sm border-t border-light-outline-variant/40 flex flex-wrap items-center justify-between gap-gutter-sm">
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container whitespace-nowrap"
            >
              <i className="fa-solid fa-eye" aria-hidden="true" />
              <span>Preview Article</span>
            </button>
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={handleSaveDraft}
                className="px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container whitespace-nowrap"
              >
                Save Draft
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => callEditAI('story')}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg disabled:opacity-60 whitespace-nowrap"
              >
                <i
                  className={`fa-solid ${
                    busyAction === 'story' ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'
                  }`}
                  aria-hidden="true"
                />
                <span>{busyAction === 'story' ? 'Generating...' : 'Generate Story'}</span>
              </button>
            </div>
          </footer>
        </article>

        {/* Right 4-col: AI Co-Writer & Quick SEO */}
        <div className="lg:col-span-4 flex flex-col gap-gutter-md">
          <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
            <header className="flex items-center justify-between gap-2">
              <h2 className="font-title text-title-lg text-light-on-surface">AI Co-Writer</h2>
              <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                {state.activeAIProvider}
              </span>
            </header>

            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Editorial Tone
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {(['Objective', 'Analytical', 'Urgent'] as const).map((toneOpt) => {
                  const active = activePost.tone === toneOpt;
                  return (
                    <button
                      key={toneOpt}
                      type="button"
                      onClick={() => updateActivePost({ tone: toneOpt })}
                      className={`px-2 py-1.5 rounded font-label text-label-sm transition-colors ${
                        active
                          ? 'bg-light-primary text-light-on-primary'
                          : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      {toneOpt}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-3 rounded-md bg-light-surface-container-low flex flex-col gap-1">
              <span className="font-label text-label-md text-light-primary tabular-nums">
                Fact-Check Confidence: {activePost.factCheckConfidence}%
              </span>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {activePost.factCheckNote}
              </p>
            </div>

            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => callEditAI('factcheck')}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded bg-light-secondary-container text-light-on-secondary-container hover:bg-light-primary hover:text-light-on-primary font-label text-label-md transition-colors disabled:opacity-60"
            >
              <i
                className={`fa-solid ${
                  busyAction === 'factcheck' ? 'fa-spinner fa-spin' : 'fa-circle-check'
                }`}
                aria-hidden="true"
              />
              <span>
                {busyAction === 'factcheck' ? 'Checking...' : 'Run Full Fact-Check'}
              </span>
            </button>
          </article>

          <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
            <header className="flex items-center justify-between">
              <h2 className="font-title text-title-lg text-light-on-surface">Banner &amp; Slug</h2>
              <button
                type="button"
                onClick={() => navigate('seo-ai')}
                className="font-label text-label-md text-light-primary hover:underline"
              >
                SEO &amp; AI
              </button>
            </header>
            <ResilientImage
              src={activePost.bannerSrc}
              alt="Active Article Banner Preview"
              fallbackLabel={activePost.bannerLabel}
              className="w-full h-32 object-cover rounded-md border border-light-outline-variant/60"
            />
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                {activePost.slug}
              </span>
              <span className="px-2 py-0.5 rounded bg-light-surface-container-low font-label text-label-sm text-light-on-surface-variant shrink-0">
                {activePost.bannerLabel}
              </span>
            </div>
          </article>
        </div>
      </div>

      {/* AIO Content Validation Service (AI Patterns, Human Readability & Brand Alignment) */}
      <AioContentValidatorCard
        headline={activePost.headline}
        body={activePost.body}
        tone={activePost.tone}
        newsType={activePost.newsType}
        companyName={state.companyName}
        onApplyCleanedContent={(nextHeadline, nextBody, noticeText) => {
          updateActivePost({ headline: nextHeadline, body: nextBody });
          setAutosaveStatus(noticeText);
        }}
      />

      {/* Research Gate Box */}
      <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-primary inline-flex items-center justify-center">
                <i className="fa-solid fa-globe" aria-hidden="true" />
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Research Gate
              </h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Find news across Google, Bing, Yahoo, or a custom source, verify authenticity across
              multiple outlets, and synthesize a researched news draft.
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant/60 font-label text-label-sm text-light-on-surface-variant">
            Powered by <strong className="text-light-primary">{state.activeAIProvider}</strong>
          </span>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-end">
          <label className="md:col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Research Source
            </span>
            <select
              value={rgSource}
              onChange={(e) => setRgSource(e.target.value)}
              className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <option value="Google News">Google News</option>
              <option value="Bing News">Bing News</option>
              <option value="Yahoo News">Yahoo News</option>
              <option value="Reuters Wire">Reuters Wire</option>
              <option value="AP News">AP News</option>
              <option value="Custom Source">Custom Source (Write URL / Name)</option>
            </select>
          </label>

          <label className="md:col-span-5 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Topic Query or Custom Source URL
            </span>
            <input
              type="text"
              value={rgQuery}
              onChange={(e) => setRgQuery(e.target.value)}
              placeholder="Enter news topic or custom source URL (e.g. https://...)"
              className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>

          <div className="md:col-span-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleResearch(false)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-light-secondary-container text-light-on-secondary-container hover:bg-light-primary hover:text-light-on-primary font-label text-label-md transition-colors duration-state-change whitespace-nowrap disabled:opacity-60"
            >
              <i
                className={`fa-solid ${
                  busyAction === 'rg-verify' ? 'fa-spinner fa-spin' : 'fa-shield-halved'
                }`}
                aria-hidden="true"
              />
              <span>Find &amp; Verify</span>
            </button>
            <button
              type="button"
              disabled={busyAction !== null}
              onClick={() => handleResearch(true)}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors duration-state-change whitespace-nowrap disabled:opacity-60"
            >
              <i
                className={`fa-solid ${
                  busyAction === 'rg-create' ? 'fa-spinner fa-spin' : 'fa-layer-group'
                }`}
                aria-hidden="true"
              />
              <span>Research &amp; Create</span>
            </button>
          </div>
        </div>

        <div className="p-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant/60 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-full bg-light-primary-container text-light-on-primary-container font-label text-label-sm">
                {rgBadge}
              </span>
              <span className="inline-flex items-center gap-1 font-label text-label-sm text-on-success-container bg-success-container px-2.5 py-0.5 rounded-full">
                <i className="fa-solid fa-circle-check" aria-hidden="true" />
                <span>{rgStatusText}</span>
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                {rgCorroborated}
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                updateActivePost({ headline: rgHeadline, body: rgSummary });
                setAutosaveStatus('Sent Research brief to Edit Room');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-surface-container whitespace-nowrap"
            >
              <i className="fa-solid fa-arrow-up-right-from-square" aria-hidden="true" />
              <span>Send to Edit Room</span>
            </button>
          </div>
          <h3 className="font-headline text-headline-md text-light-on-surface">{rgHeadline}</h3>
          <p className="font-body text-body-md text-light-on-surface-variant">{rgSummary}</p>
        </div>
      </article>

      {/* AI Image Finder */}
      <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-primary inline-flex items-center justify-center">
                <i className="fa-solid fa-images" aria-hidden="true" />
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                AI Image Finder
              </h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Generate or extract news posters in WebP or AVIF format (PNG is reserved for icons
              &amp; logos).
            </p>
          </div>
          <span className="px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm whitespace-nowrap">
            4 Matching Posters · {posterFormat}
          </span>
        </header>

        <div className="flex flex-wrap items-center gap-gutter-sm">
          <div className="flex-1 min-w-[240px] flex items-center gap-2 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant">
            <i className="fa-solid fa-magnifying-glass text-light-on-surface-variant" aria-hidden="true" />
            <input
              type="text"
              value={imgQuery}
              onChange={(e) => setImgQuery(e.target.value)}
              className="flex-1 bg-transparent border-0 font-body text-body-md text-light-on-surface focus:outline-none focus-visible:ring-2 focus-visible:ring-light-primary rounded px-1"
            />
          </div>
          <label className="flex items-center gap-2 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Poster Format
            </span>
            <select
              aria-label="AI Poster Format"
              value={posterFormat}
              onChange={(e) => setPosterFormat(e.target.value as 'WebP' | 'AVIF')}
              className="bg-transparent border-0 p-0 pr-2 font-label text-label-md text-light-on-surface focus:outline-none"
            >
              <option value="WebP">WebP (.webp)</option>
              <option value="AVIF">AVIF (.avif)</option>
            </select>
          </label>
          <button
            type="button"
            onClick={handleGeneratePosterShuffle}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
          >
            <i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" />
            <span>Generate Poster</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-md">
          {posterCandidates.map((cand) => {
            const isSelected = activePost.bannerSrc === cand.src;
            return (
              <div
                key={cand.id}
                className={`rounded-lg border bg-light-surface-container-low overflow-hidden flex flex-col justify-between ${
                  isSelected ? 'border-light-primary' : 'border-light-outline-variant/60'
                }`}
              >
                <ResilientImage
                  src={cand.src}
                  alt={cand.alt}
                  fallbackLabel={cand.label}
                  className="w-full h-36 object-cover"
                />
                <div className="p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-label text-label-md text-light-on-surface truncate">
                      {cand.displayLabel || cand.label}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                        isSelected
                          ? 'bg-light-secondary-container text-light-on-secondary-container'
                          : 'bg-success-container text-on-success-container'
                      }`}
                    >
                      {cand.matchPct}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      updateActivePost({ bannerSrc: cand.src, bannerLabel: cand.label });
                      setState((prev) => ({
                        ...prev,
                        seoRanking: { ...prev.seoRanking, bannerSrc: cand.src },
                      }));
                    }}
                    className={`w-full px-3 py-1.5 rounded font-label text-label-sm transition-colors ${
                      isSelected
                        ? 'bg-light-primary text-light-on-primary'
                        : 'bg-light-surface-container-lowest border border-light-outline-variant text-light-primary hover:bg-light-primary hover:text-light-on-primary'
                    }`}
                  >
                    {isSelected ? 'Selected for News' : 'Use as News Image'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </article>

      {/* AI Auto-Generated Taxonomy, Slug & SEO Meta */}
      <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-primary inline-flex items-center justify-center">
                <i className="fa-solid fa-tags" aria-hidden="true" />
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                AI Taxonomy &amp; SEO Meta
              </h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Auto-generate URL slug, tags, categories, catalog placement, SEO meta title, and meta
              description.
            </p>
          </div>
          <button
            type="button"
            disabled={busyAction !== null}
            onClick={handleAutoMeta}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors duration-state-change whitespace-nowrap disabled:opacity-60"
          >
            <i
              className={`fa-solid ${
                busyAction === 'auto-meta' ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'
              }`}
              aria-hidden="true"
            />
            <span>Auto-Generate All with {state.activeAIProvider}</span>
          </button>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm">
          <div className="md:col-span-6 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="post-slug-input"
                className="font-label text-label-md text-light-on-surface-variant"
              >
                URL Slug
              </label>
              <button
                type="button"
                onClick={() => {
                  setSlugAutoSync(true);
                  updateActivePost({
                    slug: buildPostSlug(activePost.headline, activePost.category || activePost.desk),
                  });
                }}
                className="inline-flex items-center gap-1 font-label text-[11px] text-light-primary hover:underline"
              >
                <i className="fa-solid fa-rotate text-[10px]" aria-hidden="true" />
                <span>{slugAutoSync ? 'Auto-sync ON' : 'Auto-generate from Title'}</span>
              </button>
            </div>
            <input
              id="post-slug-input"
              type="text"
              value={activePost.slug}
              onChange={(e) => {
                setSlugAutoSync(false);
                updateActivePost({ slug: e.target.value });
              }}
              onBlur={() => {
                if (!activePost.slug.trim()) {
                  setSlugAutoSync(true);
                  updateActivePost({
                    slug: buildPostSlug(activePost.headline, activePost.category || activePost.desk),
                  });
                }
              }}
              placeholder="/category/article-slug"
              className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </div>

          <label className="md:col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">Category</span>
            <select
              value={activePost.category}
              onChange={(e) => {
                const nextCategory = e.target.value;
                updateActivePost({
                  category: nextCategory,
                  ...(slugAutoSync || !activePost.slug.trim()
                    ? { slug: buildPostSlug(activePost.headline, nextCategory) }
                    : {}),
                });
              }}
              className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              {categoryOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="md:col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">Catalog</span>
            <select
              value={activePost.catalog}
              onChange={(e) => updateActivePost({ catalog: e.target.value })}
              className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              {catalogOptions.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </label>

          <label className="md:col-span-6 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Tags (comma-separated)
            </span>
            <input
              type="text"
              value={activePost.tags}
              onChange={(e) => updateActivePost({ tags: e.target.value })}
              className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>

          <label className="md:col-span-6 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant">
                SEO / Meta Title
              </span>
              <span className="font-mono text-mono-sm text-on-success-container tabular-nums">
                {activePost.metaTitle.length} / 60 chars
              </span>
            </div>
            <input
              type="text"
              value={activePost.metaTitle}
              onChange={(e) => updateActivePost({ metaTitle: e.target.value })}
              className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>

          <label className="md:col-span-12 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Meta Description
              </span>
              <span className="font-mono text-mono-sm text-on-success-container tabular-nums">
                {activePost.metaDescription.length} / 160 chars
              </span>
            </div>
            <textarea
              rows={2}
              value={activePost.metaDescription}
              onChange={(e) => updateActivePost({ metaDescription: e.target.value })}
              className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>
        </div>
      </article>

      {/* Interactive Schedule / Timetable Section */}
      <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-primary inline-flex items-center justify-center">
                <i className="fa-solid fa-calendar-days" aria-hidden="true" />
              </span>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Publishing Schedule &amp; Timetable
              </h2>
            </div>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Assign publish slots, filter by day, and toggle live auto-dispatch status.
            </p>
          </div>
          <div
            role="tablist"
            aria-label="Schedule Day Filter"
            className="inline-flex items-center gap-1 p-1 rounded-md bg-light-surface-container-low border border-light-outline-variant/60"
          >
            {(
              [
                { id: 'all', label: 'All Slots' },
                { id: 'today', label: 'Today (Dec 6)' },
                { id: 'tomorrow', label: 'Tomorrow (Dec 7)' },
              ] as const
            ).map((f) => {
              const active = schedFilter === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setSchedFilter(f.id)}
                  className={`px-3 py-1 rounded font-label text-label-sm whitespace-nowrap ${
                    active
                      ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                      : 'text-light-on-surface-variant hover:text-light-on-surface'
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
        </header>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm items-end p-gutter-md rounded-md bg-light-surface-container-low border border-light-outline-variant/50">
          <label className="md:col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Publish Date
            </span>
            <input
              type="date"
              value={schedDate}
              onChange={(e) => setSchedDate(e.target.value)}
              className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>
          <label className="md:col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Time Slot
            </span>
            <input
              type="time"
              value={schedTime}
              onChange={(e) => setSchedTime(e.target.value)}
              className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>
          <label className="md:col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Desk / Slot Type
            </span>
            <select
              value={schedDesk}
              onChange={(e) => setSchedDesk(e.target.value)}
              className="w-full px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            >
              <option value="Tech & AI">Tech &amp; AI</option>
              <option value="Breaking News">Breaking News</option>
              <option value="World & Policy">World &amp; Policy</option>
              <option value="Markets">Markets</option>
            </select>
          </label>
          <div className="md:col-span-3">
            <button
              type="button"
              onClick={handleAddSchedule}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors duration-state-change whitespace-nowrap"
            >
              <i className="fa-solid fa-plus" aria-hidden="true" />
              <span>Add to Timetable</span>
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-2">
          {visibleSlots.map((slot) => (
            <div
              key={slot.id}
              className="p-3 rounded-lg bg-light-surface-container-low/70 border border-light-outline-variant/50 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3 min-w-0 flex-1">
                <span className="px-2.5 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-sm text-light-primary shrink-0 tabular-nums">
                  {slot.dateLabel}
                </span>
                <div className="flex flex-col min-w-0">
                  <span className="font-title text-title-md text-light-on-surface truncate">
                    {slot.headline}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant">
                    {slot.desk} · {slot.catalog}
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => toggleSlotStatus(slot.id)}
                  className={`px-2.5 py-1 rounded-full font-label text-label-sm ${
                    slot.status === 'Scheduled'
                      ? 'bg-success-container text-on-success-container'
                      : slot.status === 'Auto-Queue'
                      ? 'bg-light-secondary-container text-light-on-secondary-container'
                      : 'bg-warning-container text-on-warning-container'
                  }`}
                >
                  {slot.status}
                </button>
                <button
                  type="button"
                  onClick={() => removeSlot(slot.id)}
                  className="px-2.5 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-on-surface-variant hover:text-light-error"
                >
                  Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      </article>

      {/* Preview Article Modal */}
      {previewOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Article Preview"
          className="fixed inset-0 z-50 bg-light-on-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-light-surface-container-lowest w-full max-w-2xl max-h-[85vh] rounded-xl border border-light-outline-variant shadow-xl overflow-hidden flex flex-col">
            <div className="px-5 py-3 border-b border-light-outline-variant/60 flex items-center justify-between bg-light-surface-container-low">
              <span className="font-mono text-mono-sm text-light-on-surface-variant">
                {activePost.slug}
              </span>
              <button
                type="button"
                onClick={() => setPreviewOpen(false)}
                className="px-3 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-on-surface"
              >
                Close
              </button>
            </div>
            <div className="p-6 overflow-y-auto flex flex-col gap-4">
              <div className="flex items-center gap-2">
                <span className="px-2.5 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                  {activePost.category}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {activePost.newsType} · {wordCount} words · {readMins} min read
                </span>
              </div>
              <h2 className="font-headline text-display-lg-mobile md:text-headline-lg text-light-on-surface">
                {activePost.headline}
              </h2>
              <ResilientImage
                src={activePost.bannerSrc}
                alt={activePost.headline}
                fallbackLabel={activePost.bannerLabel}
                className="w-full h-56 object-cover rounded-lg border border-light-outline-variant/60"
              />
              <div className="font-body text-body-lg text-light-on-surface whitespace-pre-line leading-relaxed">
                {activePost.body}
              </div>
              <div className="pt-3 border-t border-light-outline-variant/50 font-mono text-mono-sm text-light-on-surface-variant">
                Tags: {activePost.tags}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};
