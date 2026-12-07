import React, { useMemo, useState } from 'react';
import { useNewsPulse } from '../context/NewsPulseContext';
import {
  SliderConfig,
  SliderTitleItem,
  TradeMarketCategory,
  TradeNewsItem,
} from '../types/newspulse';
import { HeadlineTitleSlider } from '../components/HeadlineTitleSlider';
import {
  isTradeMarketHeadline,
  TRADE_MARKET_CATEGORIES,
} from '../services/tradeNewsFilter';

const SPEED_PRESETS = [
  { label: 'Very Fast', value: 2 },
  { label: 'Fast', value: 3 },
  { label: 'Normal', value: 4 },
  { label: 'Calm', value: 7 },
  { label: 'Slow', value: 10 },
];

const REFRESH_OPTIONS = [1, 5, 15, 30];

export const SliderScreen: React.FC = () => {
  const {
    state,
    setState,
    navigate,
    setPublicPreviewOpen,
    tradeNewsLoading,
    tradeNewsError,
    tradeNewsSources,
    fetchTradeNews,
  } = useNewsPulse();
  const sliderConfig = state.sliderConfig;
  const overrideBypassActive = Boolean(
    sliderConfig.manualOverrideOnly && (sliderConfig.customTitles || []).length > 0
  );

  const [newHeadline, setNewHeadline] = useState('');
  const [newMarket, setNewMarket] = useState<TradeMarketCategory>('Forex');
  const [newSymbol, setNewSymbol] = useState('EUR/USD');
  const [newImpact, setNewImpact] = useState<'High' | 'Medium' | 'Low'>('High');
  const [customNewsText, setCustomNewsText] = useState('');
  const [customNewsTag, setCustomNewsTag] = useState('Custom');
  const [customNewsError, setCustomNewsError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [titleError, setTitleError] = useState<string | null>(null);

  const activeTradeItems = useMemo(() => {
    const allowed = new Set(sliderConfig.tradeMarkets || TRADE_MARKET_CATEGORIES);
    return (sliderConfig.tradeNewsItems || []).filter(
      (item) =>
        allowed.has(item.market) &&
        isTradeMarketHeadline(item.headline, `${item.market} ${item.symbol || ''}`)
    );
  }, [sliderConfig.tradeNewsItems, sliderConfig.tradeMarkets]);

  const updateSlider = (patch: Partial<SliderConfig>, toastLabel?: string) => {
    setState((prev) => ({
      ...prev,
      sliderConfig: {
        ...prev.sliderConfig,
        ...patch,
      },
    }));
    if (toastLabel) {
      setSavedNotice(toastLabel);
      window.setTimeout(() => setSavedNotice(null), 2400);
    }
  };

  const clampSpeed = (val: number) => {
    const rounded = Math.round(val * 2) / 2;
    return Math.max(1, Math.min(15, rounded));
  };

  const handleStepSpeed = (delta: number) => {
    const nextSpeed = clampSpeed(sliderConfig.speedSeconds + delta);
    updateSlider({ speedSeconds: nextSpeed }, `Slider time updated to ${nextSpeed.toFixed(1)}s`);
  };

  const handleToggleMarket = (market: TradeMarketCategory) => {
    const current = sliderConfig.tradeMarkets || TRADE_MARKET_CATEGORIES;
    const exists = current.includes(market);
    if (exists && current.length === 1) {
      setTitleError('Keep at least one trade market selected for the Breaking News slider.');
      return;
    }
    setTitleError(null);
    const next = exists ? current.filter((m) => m !== market) : [...current, market];
    updateSlider({ tradeMarkets: next }, `${market} ${exists ? 'hidden' : 'enabled'} in Trade News`);
  };

  const handleAddTradeHeadline = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newHeadline.trim();
    if (!trimmed) {
      setTitleError('Enter a Forex or Trade Market breaking headline.');
      return;
    }
    if (trimmed.length > 180) {
      setTitleError('Keep trade headlines under 180 characters.');
      return;
    }
    if (!isTradeMarketHeadline(trimmed, `${newMarket} ${newSymbol}`)) {
      setTitleError(
        'Only Forex & Trade Market news (currencies, gold/oil, stocks, crypto, central bank rates) is allowed in Breaking News.'
      );
      return;
    }
    if (
      sliderConfig.tradeNewsItems.some(
        (t) => t.headline.trim().toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setTitleError('This trade headline is already in the Breaking News slider.');
      return;
    }
    setTitleError(null);
    const item: TradeNewsItem = {
      id: `tn-manual-${Date.now()}`,
      headline: trimmed,
      market: newMarket,
      symbol: newSymbol.trim() || newMarket,
      impact: newImpact,
      sourceName: 'Manual Trade Desk',
      publishedAt: 'Just now',
      aiDiscovered: false,
    };
    updateSlider(
      { tradeNewsItems: [item, ...sliderConfig.tradeNewsItems] },
      'Trade headline added to Breaking News'
    );
    setNewHeadline('');
  };

  const handleRemoveTradeItem = (id: string) => {
    updateSlider(
      { tradeNewsItems: sliderConfig.tradeNewsItems.filter((t) => t.id !== id) },
      'Trade headline removed'
    );
  };

  const handleMoveTradeItem = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= sliderConfig.tradeNewsItems.length) return;
    const copy = [...sliderConfig.tradeNewsItems];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    updateSlider({ tradeNewsItems: copy });
  };

  const handleAddCustomNews = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customNewsText.trim();
    if (!trimmed) {
      setCustomNewsError('Enter a custom news headline before adding.');
      return;
    }
    if (trimmed.length > 180) {
      setCustomNewsError('Keep custom news headlines under 180 characters.');
      return;
    }
    if (
      (sliderConfig.customTitles || []).some(
        (t) => t.text.trim().toLowerCase() === trimmed.toLowerCase()
      )
    ) {
      setCustomNewsError('This custom news headline is already added.');
      return;
    }
    setCustomNewsError(null);
    const item: SliderTitleItem = {
      id: `custom-${Date.now()}`,
      text: trimmed,
      category: customNewsTag.trim() || 'Custom',
    };
    updateSlider(
      { customTitles: [item, ...(sliderConfig.customTitles || [])] },
      'Custom news added to Breaking Slider'
    );
    setCustomNewsText('');
  };

  const handleRemoveCustomNews = (id: string) => {
    updateSlider(
      { customTitles: (sliderConfig.customTitles || []).filter((t) => t.id !== id) },
      'Custom news removed'
    );
  };

  const handleMoveCustomNews = (index: number, direction: -1 | 1) => {
    const list = sliderConfig.customTitles || [];
    const target = index + direction;
    if (target < 0 || target >= list.length) return;
    const copy = [...list];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    updateSlider({ customTitles: copy });
  };

  const speedDescriptor =
    sliderConfig.speedSeconds <= 2.5
      ? 'Very Fast'
      : sliderConfig.speedSeconds <= 4.5
      ? 'Balanced'
      : sliderConfig.speedSeconds <= 8
      ? 'Calm'
      : 'Slow';

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Live Header Preview Card */}
      <section className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Live Breaking Trade News Slider Preview
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                  sliderConfig.enabled
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-light-surface-container text-light-on-surface-variant'
                }`}
              >
                {sliderConfig.enabled ? 'Running' : 'Paused'}
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-red-50 text-[#D00000] border border-red-200 font-label text-label-sm">
                Forex, Trade Markets &amp; Custom News
              </span>
              {savedNotice ? (
                <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                  {savedNotice}
                </span>
              ) : null}
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Breaking News header slider shows AI-discovered Forex &amp; Trade Market headlines along with any Custom News you add below.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => navigate('ai-news-room', 'trade-news')}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/80 text-light-on-surface font-label text-label-md transition-colors whitespace-nowrap"
            >
              <i className="fa-solid fa-tower-broadcast text-xs text-light-primary" aria-hidden="true" />
              <span>Manual News Override</span>
            </button>
            <button
              type="button"
              onClick={() => setPublicPreviewOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors whitespace-nowrap"
            >
              <i className="fa-solid fa-arrow-up-right-from-square text-xs" aria-hidden="true" />
              <span>Preview on News Site</span>
            </button>
          </div>
        </div>

        {overrideBypassActive ? (
          <div className="p-3 rounded-lg bg-light-error-container/70 border border-light-error/30 text-light-on-error-container flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 font-body text-body-sm">
              <i className="fa-solid fa-bolt shrink-0" aria-hidden="true" />
              <span>
                <strong>Manual News Override Active:</strong> Automatic AI trade discovery is currently bypassed and only manual headlines are airing on the ticker.
              </span>
            </div>
            <button
              type="button"
              onClick={() =>
                updateSlider(
                  { manualOverrideOnly: false, autoFetchTradeNews: true },
                  'AI trade discovery resumed'
                )
              }
              className="px-3 py-1 rounded-md bg-light-surface-container-lowest border border-light-outline-variant text-light-on-surface font-label text-label-sm whitespace-nowrap"
            >
              Resume AI Discovery
            </button>
          </div>
        ) : null}

        {/* Simulated Public Header + Menus Below */}
        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden shadow-xs">
          <div className="px-4 sm:px-6 py-3.5 border-b border-gray-100 flex flex-wrap md:flex-nowrap items-center justify-between gap-3">
            <span className="font-title font-bold text-base tracking-tight text-[#D00000] shrink-0">
              {state.companyName || 'NewsPulse Media Group'}
            </span>

            <HeadlineTitleSlider config={sliderConfig} className="flex-1 min-w-[220px]" />

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-gray-200 bg-white text-xs font-medium text-gray-700 shrink-0">
              <i className="fa-solid fa-globe text-[#D00000] text-[11px]" aria-hidden="true" />
              <span>
                {state.locales.find((l) => l.code === state.globalLanguage)?.name || 'English'}
              </span>
              <i className="fa-solid fa-chevron-down text-[9px] text-gray-400" aria-hidden="true" />
            </span>
          </div>

          <div className="px-4 sm:px-6 py-2.5 bg-gray-50/60 flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs font-medium text-gray-700">
            <span className="font-bold text-gray-900">Home</span>
            {state.cmsCategories.slice(0, 5).map((cat) => (
              <span key={cat.id}>{cat.name}</span>
            ))}
            <span>Blog</span>
            <span>FAQ</span>
          </div>
        </div>
      </section>

      {/* Dedicated TRADE NEWS Section (AI Auto-Discovery for Forex & Trade Markets) */}
      <section className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-light-outline-variant/40 pb-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-lg bg-[#D00000]/10 text-[#D00000] inline-flex items-center justify-center shrink-0">
              <i className="fa-solid fa-arrow-trend-up text-base" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Trade News
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                  AI Auto-Discovery
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
                  {activeTradeItems.length} Active in Breaking Slider
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                AI automatically searches live Forex pairs and global trade markets (Commodities, Stocks, Crypto, Central Banks) and feeds ONLY verified trade market news into the Breaking News slider.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sliderConfig.lastTradeFetchAt ? (
              <span className="font-mono text-xs text-light-on-surface-variant">
                Synced {new Date(sliderConfig.lastTradeFetchAt).toLocaleTimeString()}
              </span>
            ) : null}
            <button
              type="button"
              disabled={tradeNewsLoading}
              onClick={() => void fetchTradeNews(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#D00000] hover:bg-[#a80000] text-white font-label text-label-md disabled:opacity-55 transition-colors whitespace-nowrap"
            >
              <i
                className={`fa-solid ${tradeNewsLoading ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'} text-xs`}
                aria-hidden="true"
              />
              <span>{tradeNewsLoading ? 'AI Searching Markets...' : 'Auto-Fetch Trade News (AI)'}</span>
            </button>
          </div>
        </div>

        {/* AI Auto-Refresh & Market Filters */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
          <div className="lg:col-span-7 flex flex-wrap items-center gap-2">
            <span className="font-label text-label-sm text-light-on-surface-variant mr-1">
              Tracked Trade Markets:
            </span>
            {TRADE_MARKET_CATEGORIES.map((market) => {
              const selected = (sliderConfig.tradeMarkets || TRADE_MARKET_CATEGORIES).includes(
                market
              );
              return (
                <button
                  key={market}
                  type="button"
                  onClick={() => handleToggleMarket(market)}
                  className={`px-3 py-1.5 rounded-lg border font-label text-label-sm transition-colors ${
                    selected
                      ? 'bg-[#161616] text-white border-[#161616]'
                      : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant/70 hover:bg-light-surface-container'
                  }`}
                >
                  <i
                    className={`fa-solid ${selected ? 'fa-check' : 'fa-plus'} text-[10px] mr-1.5`}
                    aria-hidden="true"
                  />
                  {market}
                </button>
              );
            })}
          </div>

          <div className="lg:col-span-5 flex flex-wrap items-center lg:justify-end gap-3">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 cursor-pointer">
              <input
                type="checkbox"
                checked={sliderConfig.autoFetchTradeNews}
                onChange={(e) =>
                  updateSlider(
                    { autoFetchTradeNews: e.target.checked },
                    e.target.checked
                      ? 'AI auto-discovery enabled'
                      : 'AI auto-discovery paused'
                  )
                }
                className="w-4 h-4 accent-light-primary cursor-pointer"
              />
              <span className="font-label text-label-sm text-light-on-surface">
                Auto-Find with AI
              </span>
            </label>

            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60">
              <span className="font-label text-label-sm text-light-on-surface-variant">
                Every
              </span>
              <select
                aria-label="AI trade news refresh interval"
                value={sliderConfig.tradeRefreshMinutes}
                onChange={(e) =>
                  updateSlider(
                    { tradeRefreshMinutes: Number(e.target.value) || 5 },
                    `AI refresh set to every ${e.target.value} min`
                  )
                }
                className="bg-transparent border-0 p-0 font-label text-label-sm text-light-on-surface focus:outline-none cursor-pointer"
              >
                {REFRESH_OPTIONS.map((mins) => (
                  <option key={mins} value={mins}>
                    {mins} min
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>

        {/* Real Server / Gemini Error Surface (never masked) */}
        {tradeNewsError ? (
          <div className="p-3 rounded-lg bg-warning-container/70 border border-warning/30 text-on-warning-container font-body text-body-sm flex items-start gap-2.5">
            <i className="fa-solid fa-triangle-exclamation mt-0.5 shrink-0" aria-hidden="true" />
            <span>{tradeNewsError}</span>
          </div>
        ) : null}

        {/* Grounded Web Sources when AI returns live citations */}
        {tradeNewsSources.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2 text-xs text-light-on-surface-variant">
            <span className="font-label text-label-sm">Live AI Sources:</span>
            {tradeNewsSources.map((src) => (
              <a
                key={src.url}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="px-2.5 py-0.5 rounded-full bg-light-surface-container-low border border-light-outline-variant/60 hover:border-light-primary text-light-primary truncate max-w-[200px]"
              >
                {src.title}
              </a>
            ))}
          </div>
        ) : null}

        {/* Manual Trade Headline Entry (Strictly Trade Market Filtered) */}
        <form
          onSubmit={handleAddTradeHeadline}
          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 pt-2 border-t border-light-outline-variant/40"
        >
          <input
            type="text"
            maxLength={185}
            value={newHeadline}
            onChange={(e) => {
              setNewHeadline(e.target.value);
              if (titleError) setTitleError(null);
            }}
            placeholder="Add Forex or Trade Market headline (e.g. GBP/USD surges after BoE rate decision)..."
            className="md:col-span-6 px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <select
            aria-label="Trade market category"
            value={newMarket}
            onChange={(e) => setNewMarket(e.target.value as TradeMarketCategory)}
            className="md:col-span-2 px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 font-body text-body-sm text-light-on-surface"
          >
            {TRADE_MARKET_CATEGORIES.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
          <input
            type="text"
            maxLength={16}
            value={newSymbol}
            onChange={(e) => setNewSymbol(e.target.value)}
            placeholder="Pair / Symbol (EUR/USD)"
            className="md:col-span-2 px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <div className="md:col-span-2 flex gap-2">
            <select
              aria-label="Market impact"
              value={newImpact}
              onChange={(e) => setNewImpact(e.target.value as 'High' | 'Medium' | 'Low')}
              className="w-20 px-2 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 font-body text-body-sm text-light-on-surface"
            >
              <option value="High">High</option>
              <option value="Medium">Med</option>
              <option value="Low">Low</option>
            </select>
            <button
              type="submit"
              className="flex-1 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm transition-colors whitespace-nowrap"
            >
              <i className="fa-solid fa-plus text-[10px]" aria-hidden="true" />
              <span>Add</span>
            </button>
          </div>
          {titleError ? (
            <p className="md:col-span-12 font-body text-body-sm text-light-error">{titleError}</p>
          ) : null}
        </form>

        {/* Active Trade News Playlist */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[360px] overflow-y-auto pr-1">
          {sliderConfig.tradeNewsItems.map((item, idx) => {
            const marketEnabled = (
              sliderConfig.tradeMarkets || TRADE_MARKET_CATEGORIES
            ).includes(item.market);
            return (
              <div
                key={item.id}
                className={`p-3 rounded-lg border flex items-start justify-between gap-2.5 ${
                  marketEnabled
                    ? 'bg-light-surface-container-low border-light-outline-variant/60'
                    : 'bg-light-surface-container-low/40 border-light-outline-variant/30 opacity-60'
                }`}
              >
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="px-2 py-0.5 rounded bg-red-50 text-[#D00000] font-mono text-[10px] font-bold">
                      {item.symbol || item.market}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-light-surface-container-highest text-light-on-surface-variant font-label text-[10px]">
                      {item.market}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded font-label text-[10px] ${
                        item.impact === 'High'
                          ? 'bg-light-error-container text-light-on-error-container'
                          : 'bg-light-secondary-container text-light-on-secondary-container'
                      }`}
                    >
                      {item.impact} Impact
                    </span>
                    {item.aiDiscovered ? (
                      <span className="px-1.5 py-0.5 rounded bg-success-container text-on-success-container font-label text-[10px]">
                        AI Verified
                      </span>
                    ) : null}
                  </div>
                  <p className="font-body text-body-sm font-semibold text-light-on-surface leading-snug">
                    {item.headline}
                  </p>
                  <span className="font-mono text-[11px] text-light-on-surface-variant">
                    {item.sourceName || 'Trade Desk'} · {item.publishedAt}
                  </span>
                </div>

                <div className="flex flex-col gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleMoveTradeItem(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move trade news up"
                    className="w-6 h-6 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 inline-flex items-center justify-center"
                  >
                    <i className="fa-solid fa-arrow-up text-[9px]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveTradeItem(idx, 1)}
                    disabled={idx === sliderConfig.tradeNewsItems.length - 1}
                    aria-label="Move trade news down"
                    className="w-6 h-6 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 inline-flex items-center justify-center"
                  >
                    <i className="fa-solid fa-arrow-down text-[9px]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveTradeItem(item.id)}
                    aria-label="Remove trade news"
                    className="w-6 h-6 rounded bg-light-error-container/50 text-light-error hover:bg-light-error-container inline-flex items-center justify-center"
                  >
                    <i className="fa-solid fa-trash text-[9px]" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Custom News Section (Admin Manual Breaking Headlines) */}
      <section className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-light-outline-variant/40 pb-3">
          <div className="flex items-start gap-3">
            <span className="w-9 h-9 rounded-lg bg-light-secondary-container text-light-primary inline-flex items-center justify-center shrink-0">
              <i className="fa-solid fa-bullhorn text-sm" aria-hidden="true" />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Custom News
                </h2>
                <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm tabular-nums">
                  {(sliderConfig.customTitles || []).length} Custom
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                Add any custom breaking news, announcement, or editorial alert directly to the header slider alongside AI Trade News.
              </p>
            </div>
          </div>
        </div>

        <form
          onSubmit={handleAddCustomNews}
          className="grid grid-cols-1 md:grid-cols-12 gap-2.5 items-start"
        >
          <input
            type="text"
            maxLength={185}
            value={customNewsText}
            onChange={(e) => {
              setCustomNewsText(e.target.value);
              if (customNewsError) setCustomNewsError(null);
            }}
            placeholder="Write any custom breaking news headline for the header slider..."
            className="md:col-span-7 px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <input
            type="text"
            maxLength={22}
            value={customNewsTag}
            onChange={(e) => setCustomNewsTag(e.target.value)}
            placeholder="Badge / Tag (e.g. Custom, Alert)"
            className="md:col-span-3 px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary"
          />
          <button
            type="submit"
            className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors whitespace-nowrap"
          >
            <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
            <span>Add Custom</span>
          </button>
          {customNewsError ? (
            <p className="md:col-span-12 font-body text-body-sm text-light-error">
              {customNewsError}
            </p>
          ) : null}
        </form>

        {(sliderConfig.customTitles || []).length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {(sliderConfig.customTitles || []).map((item, idx) => (
              <div
                key={item.id}
                className="p-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 flex items-start justify-between gap-2.5"
              >
                <div className="min-w-0 flex-1 flex flex-col gap-1">
                  <span className="self-start px-2 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-[10px]">
                    {item.category || 'Custom'}
                  </span>
                  <p className="font-body text-body-sm font-semibold text-light-on-surface leading-snug">
                    {item.text}
                  </p>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleMoveCustomNews(idx, -1)}
                    disabled={idx === 0}
                    aria-label="Move custom news up"
                    className="w-6 h-6 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 inline-flex items-center justify-center"
                  >
                    <i className="fa-solid fa-arrow-up text-[9px]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleMoveCustomNews(idx, 1)}
                    disabled={idx === (sliderConfig.customTitles || []).length - 1}
                    aria-label="Move custom news down"
                    className="w-6 h-6 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 inline-flex items-center justify-center"
                  >
                    <i className="fa-solid fa-arrow-down text-[9px]" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleRemoveCustomNews(item.id)}
                    aria-label="Delete custom news"
                    className="w-6 h-6 rounded bg-light-error-container/50 text-light-error hover:bg-light-error-container inline-flex items-center justify-center"
                  >
                    <i className="fa-solid fa-trash text-[9px]" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="font-body text-body-sm text-light-on-surface-variant">
            No custom news added yet. Add a headline above to show it in the Breaking News slider along with AI Trade News.
          </p>
        )}
      </section>

      {/* Slider Time Speed & Playback Controls */}
      <section className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm p-gutter-lg flex flex-col gap-gutter-lg">
        <div className="flex items-start justify-between gap-4 border-b border-light-outline-variant/40 pb-4">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Slider Time Speed &amp; Playback
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
              Increase or decrease the time interval per trade headline (lower seconds = faster slider).
            </p>
          </div>
          <div className="text-right shrink-0">
            <div className="font-mono text-2xl font-bold text-light-primary tabular-nums">
              {sliderConfig.speedSeconds.toFixed(1)}s
            </div>
            <div className="font-label text-label-sm text-light-on-surface-variant">
              {speedDescriptor} pace
            </div>
          </div>
        </div>

        {/* Step Buttons + Range Slider */}
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-3">
            <button
              type="button"
              onClick={() => handleStepSpeed(-0.5)}
              disabled={sliderConfig.speedSeconds <= 1}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant text-light-on-surface font-label text-label-md disabled:opacity-40 transition-colors shrink-0"
            >
              <i className="fa-solid fa-minus text-xs" aria-hidden="true" />
              <span>Decrease (-0.5s)</span>
            </button>

            <div className="flex-1 min-w-[180px] flex flex-col gap-1.5">
              <input
                type="range"
                aria-label="Slider time speed in seconds"
                min={1}
                max={15}
                step={0.5}
                value={sliderConfig.speedSeconds}
                onChange={(e) =>
                  updateSlider({ speedSeconds: clampSpeed(parseFloat(e.target.value)) })
                }
                className="w-full accent-light-primary cursor-pointer"
              />
              <div className="flex items-center justify-between text-[11px] font-mono text-light-on-surface-variant">
                <span>1.0s (Fastest)</span>
                <span>8.0s</span>
                <span>15.0s (Slowest)</span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleStepSpeed(0.5)}
              disabled={sliderConfig.speedSeconds >= 15}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-light-surface-container-low hover:bg-light-surface-container border border-light-outline-variant text-light-on-surface font-label text-label-md disabled:opacity-40 transition-colors shrink-0"
            >
              <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
              <span>Increase (+0.5s)</span>
            </button>
          </div>

          {/* Quick Speed Presets */}
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <span className="font-label text-label-sm text-light-on-surface-variant mr-1">
              Quick Presets:
            </span>
            {SPEED_PRESETS.map((preset) => {
              const active = Math.abs(sliderConfig.speedSeconds - preset.value) < 0.01;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    updateSlider(
                      { speedSeconds: preset.value },
                      `Speed preset set to ${preset.label} (${preset.value}s)`
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg border font-label text-label-sm transition-colors ${
                    active
                      ? 'bg-light-primary text-light-on-primary border-light-primary'
                      : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant/70 hover:bg-light-surface-container'
                  }`}
                >
                  {preset.label} ({preset.value}s)
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode, Badge, and Playback Toggles */}
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 pt-3 border-t border-light-outline-variant/40 items-end">
          <div className="md:col-span-4 flex flex-col gap-2">
            <span className="font-label text-label-md text-light-on-surface">
              Animation Style
            </span>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => updateSlider({ mode: 'slide' }, 'Switched to Title Slide mode')}
                className={`px-3 py-2 rounded-lg border font-label text-label-sm flex items-center justify-center gap-1.5 transition-colors ${
                  sliderConfig.mode === 'slide'
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant/70 hover:bg-light-surface-container'
                }`}
              >
                <i className="fa-solid fa-arrows-up-down text-xs" aria-hidden="true" />
                <span>Title Slide</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  updateSlider({ mode: 'marquee' }, 'Switched to Continuous Ticker mode')
                }
                className={`px-3 py-2 rounded-lg border font-label text-label-sm flex items-center justify-center gap-1.5 transition-colors ${
                  sliderConfig.mode === 'marquee'
                    ? 'bg-light-primary text-light-on-primary border-light-primary'
                    : 'bg-light-surface-container-low text-light-on-surface border-light-outline-variant/70 hover:bg-light-surface-container'
                }`}
              >
                <i className="fa-solid fa-left-right text-xs" aria-hidden="true" />
                <span>Ticker Scroll</span>
              </button>
            </div>
          </div>

          <div className="md:col-span-3 flex flex-col gap-2">
            <label
              htmlFor="slider-badge-label"
              className="font-label text-label-md text-light-on-surface"
            >
              Slider Badge Text
            </label>
            <input
              id="slider-badge-label"
              type="text"
              maxLength={18}
              value={sliderConfig.badgeLabel}
              onChange={(e) => updateSlider({ badgeLabel: e.target.value })}
              placeholder="BREAKING"
              className="px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
            />
          </div>

          <label className="md:col-span-2 flex items-center justify-between gap-2 p-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 cursor-pointer">
            <span className="font-label text-label-sm text-light-on-surface">Auto-Play</span>
            <input
              type="checkbox"
              checked={sliderConfig.enabled}
              onChange={(e) =>
                updateSlider(
                  { enabled: e.target.checked },
                  e.target.checked ? 'Slider enabled' : 'Slider paused'
                )
              }
              className="w-4 h-4 accent-light-primary cursor-pointer"
            />
          </label>

          <label className="md:col-span-3 flex items-center justify-between gap-2 p-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 cursor-pointer">
            <span className="font-label text-label-sm text-light-on-surface">
              Pause on Hover
            </span>
            <input
              type="checkbox"
              checked={sliderConfig.pauseOnHover}
              onChange={(e) => updateSlider({ pauseOnHover: e.target.checked })}
              className="w-4 h-4 accent-light-primary cursor-pointer"
            />
          </label>
        </div>
      </section>
    </div>
  );
};
