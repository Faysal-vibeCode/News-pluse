import React, { useMemo, useState } from 'react';
import { useNewsPulse } from '../context/NewsPulseContext';
import { NewsRoomTabs } from '../components/NewsRoomTabs';
import { HeadlineTitleSlider } from '../components/HeadlineTitleSlider';
import {
  SliderConfig,
  SliderTitleItem,
  TradeMarketCategory,
} from '../types/newspulse';
import {
  isTradeMarketHeadline,
  TRADE_MARKET_CATEGORIES,
} from '../services/tradeNewsFilter';
import { isSafeHttpUrl } from '../services/portalSyncValidator';

const TAG_PRESETS = ['BREAKING', 'FLASH', 'FOREX', 'MARKET ALERT', 'URGENT'];
const REFRESH_OPTIONS = [1, 5, 15, 30];

export const TradeNewsRoomView: React.FC = () => {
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
  const manualOverrides = sliderConfig.customTitles || [];

  // Manual News Override form state
  const [headline, setHeadline] = useState('');
  const [badgeTag, setBadgeTag] = useState('BREAKING');
  const [symbol, setSymbol] = useState('EUR/USD');
  const [impact, setImpact] = useState<'High' | 'Medium' | 'Low'>('High');
  const [sourceUrl, setSourceUrl] = useState('');
  const [bypassAiDiscovery, setBypassAiDiscovery] = useState(true);
  const [pinToTop, setPinToTop] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const showNotice = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(null), 3000);
  };

  const updateSlider = (patch: Partial<SliderConfig>, toastMsg?: string) => {
    setState((prev) => ({
      ...prev,
      sliderConfig: {
        ...prev.sliderConfig,
        ...patch,
      },
    }));
    if (toastMsg) showNotice(toastMsg);
  };

  const activeAiTradeItems = useMemo(() => {
    const allowed = new Set(sliderConfig.tradeMarkets || TRADE_MARKET_CATEGORIES);
    return (sliderConfig.tradeNewsItems || []).filter(
      (item) =>
        allowed.has(item.market) &&
        isTradeMarketHeadline(item.headline, `${item.market} ${item.symbol || ''}`)
    );
  }, [sliderConfig.tradeNewsItems, sliderConfig.tradeMarkets]);

  const overrideBypassActive = Boolean(
    sliderConfig.manualOverrideOnly && manualOverrides.length > 0
  );

  const liveTickerCount = overrideBypassActive
    ? manualOverrides.length
    : manualOverrides.length + activeAiTradeItems.length;

  const handlePublishOverride = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedHeadline = headline.trim();
    const trimmedUrl = sourceUrl.trim();

    if (!trimmedHeadline) {
      setFormError('Enter a breaking news headline to publish to the live ticker.');
      return;
    }
    if (trimmedHeadline.length < 8) {
      setFormError('Headline must be at least 8 characters long.');
      return;
    }
    if (trimmedHeadline.length > 180) {
      setFormError('Keep ticker headlines under 180 characters for clean display.');
      return;
    }
    if (trimmedUrl && !isSafeHttpUrl(trimmedUrl)) {
      setFormError('Source URL must start with https:// or http://.');
      return;
    }
    if (
      manualOverrides.some(
        (item) => item.text.trim().toLowerCase() === trimmedHeadline.toLowerCase()
      )
    ) {
      setFormError('This breaking headline is already live on the ticker.');
      return;
    }

    setFormError(null);

    const timeLabel = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });

    const newItem: SliderTitleItem = {
      id: `override-${Date.now()}`,
      text: trimmedHeadline,
      category: badgeTag.trim() || 'BREAKING',
      symbol: symbol.trim() || undefined,
      impact,
      sourceUrl: trimmedUrl || undefined,
      publishedAt: `Manual · ${timeLabel}`,
      pinned: pinToTop,
      isOverride: true,
    };

    const nextOverrides = [newItem, ...manualOverrides];

    updateSlider(
      {
        enabled: true,
        customTitles: nextOverrides,
        manualOverrideOnly: bypassAiDiscovery ? true : sliderConfig.manualOverrideOnly,
        autoFetchTradeNews: bypassAiDiscovery ? false : sliderConfig.autoFetchTradeNews,
      },
      bypassAiDiscovery
        ? 'Published directly to ticker — AI discovery bypassed'
        : 'Published directly to live ticker'
    );

    setHeadline('');
    setSourceUrl('');
  };

  const handleTogglePin = (id: string) => {
    const updated = manualOverrides.map((item) =>
      item.id === id ? { ...item, pinned: !item.pinned } : item
    );
    updateSlider({ customTitles: updated }, 'Ticker pin priority updated');
  };

  const handleMoveOverride = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= manualOverrides.length) return;
    const copy = [...manualOverrides];
    const [moved] = copy.splice(index, 1);
    copy.splice(target, 0, moved);
    updateSlider({ customTitles: copy });
  };

  const handleDeleteOverride = (id: string) => {
    const next = manualOverrides.filter((item) => item.id !== id);
    updateSlider(
      {
        customTitles: next,
        manualOverrideOnly: next.length === 0 ? false : sliderConfig.manualOverrideOnly,
      },
      'Manual override removed from ticker'
    );
  };

  const handleResumeAiDiscovery = () => {
    updateSlider(
      {
        manualOverrideOnly: false,
        autoFetchTradeNews: true,
      },
      'AI auto-discovery resumed alongside manual headlines'
    );
  };

  const handleToggleMarket = (market: TradeMarketCategory) => {
    const current = sliderConfig.tradeMarkets || TRADE_MARKET_CATEGORIES;
    const exists = current.includes(market);
    if (exists && current.length === 1) {
      showNotice('Keep at least one trade market selected');
      return;
    }
    const next = exists ? current.filter((m) => m !== market) : [...current, market];
    updateSlider({ tradeMarkets: next }, `${market} ${exists ? 'hidden' : 'enabled'}`);
  };

  const handleRemoveAiItem = (id: string) => {
    updateSlider(
      { tradeNewsItems: sliderConfig.tradeNewsItems.filter((item) => item.id !== id) },
      'AI trade headline removed'
    );
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <NewsRoomTabs
        rightSlot={
          <div className="flex flex-wrap items-center gap-2">
            {overrideBypassActive ? (
              <span className="px-3 py-1 rounded-full bg-light-error-container text-light-on-error-container font-label text-label-sm inline-flex items-center gap-1.5">
                <i className="fa-solid fa-bolt text-[10px]" aria-hidden="true" />
                <span>Manual Override Active · AI Bypassed</span>
              </span>
            ) : (
              <span className="px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
                {liveTickerCount} Live on Ticker
              </span>
            )}
            {notice ? (
              <span className="px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                {notice}
              </span>
            ) : null}
          </div>
        }
      />

      {/* Live Breaking Ticker Monitor */}
      <section className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm p-gutter-md flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-title text-title-sm text-light-on-surface">
              Live Public Breaking Ticker
            </span>
            <span className="px-2 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant/60 font-mono text-[11px] text-light-on-surface-variant tabular-nums">
              {sliderConfig.speedSeconds.toFixed(1)}s · {sliderConfig.mode === 'marquee' ? 'Ticker Scroll' : 'Title Slide'}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                updateSlider(
                  { mode: sliderConfig.mode === 'marquee' ? 'slide' : 'marquee' },
                  sliderConfig.mode === 'marquee' ? 'Switched to Title Slide' : 'Switched to Ticker Scroll'
                )
              }
              className="px-3 py-1.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 text-light-on-surface font-label text-label-sm inline-flex items-center gap-1.5"
            >
              <i
                className={`fa-solid ${
                  sliderConfig.mode === 'marquee' ? 'fa-arrows-up-down' : 'fa-left-right'
                } text-[11px]`}
                aria-hidden="true"
              />
              <span>{sliderConfig.mode === 'marquee' ? 'Switch to Slide' : 'Switch to Ticker'}</span>
            </button>
            <button
              type="button"
              onClick={() => navigate('slider')}
              className="px-3 py-1.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 text-light-on-surface font-label text-label-sm inline-flex items-center gap-1.5"
            >
              <i className="fa-solid fa-gauge-high text-[11px] text-light-primary" aria-hidden="true" />
              <span>Speed Controls</span>
            </button>
            <button
              type="button"
              onClick={() => setPublicPreviewOpen(true)}
              className="px-3.5 py-1.5 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm inline-flex items-center gap-1.5"
            >
              <i className="fa-solid fa-arrow-up-right-from-square text-[11px]" aria-hidden="true" />
              <span>Preview Site</span>
            </button>
          </div>
        </div>

        <div className="rounded-lg border border-gray-200 bg-white px-3.5 py-2.5 flex items-center gap-3">
          <span className="font-title font-bold text-sm text-[#D00000] shrink-0">
            {state.companyName || 'NewsPulse Media Group'}
          </span>
          <HeadlineTitleSlider config={sliderConfig} className="flex-1 min-w-0" />
        </div>
      </section>

      {/* Main 12-Column Trade News Dashboard: Manual News Override (Left 7) + Active Manual Queue (Right 5) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-md items-start">
        {/* Manual News Override Form */}
        <section
          aria-labelledby="manual-override-heading"
          className="xl:col-span-7 rounded-xl bg-light-surface-container-lowest border border-light-primary/30 shadow-sm p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 border-b border-light-outline-variant/40 pb-4">
            <div className="flex items-start gap-3">
              <span className="w-10 h-10 rounded-lg bg-light-primary text-light-on-primary inline-flex items-center justify-center shrink-0">
                <i className="fa-solid fa-tower-broadcast text-base" aria-hidden="true" />
              </span>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h2
                    id="manual-override-heading"
                    className="font-headline text-headline-md text-light-on-surface"
                  >
                    Manual News Override
                  </h2>
                  <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
                    Direct to Ticker
                  </span>
                </div>
                <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                  Publish urgent breaking news straight to the public breaking ticker without waiting for or filtering through automatic AI discovery.
                </p>
              </div>
            </div>
          </div>

          <form onSubmit={handlePublishOverride} className="flex flex-col gap-4">
            {/* Breaking Headline */}
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="manual-override-headline"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Breaking Ticker Headline <span className="text-light-error">*</span>
                </label>
                <span className="font-mono text-[11px] text-light-on-surface-variant tabular-nums">
                  {headline.trim().length}/180
                </span>
              </div>
              <textarea
                id="manual-override-headline"
                rows={2}
                maxLength={180}
                value={headline}
                onChange={(e) => {
                  setHeadline(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="e.g. FLASH: Federal Reserve announces emergency 50 bps rate cut — USD index drops sharply across major pairs"
                className="w-full px-3.5 py-2.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary resize-none"
              />
            </div>

            {/* Badge Tag Presets + Symbol + Impact */}
            <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
              <div className="md:col-span-5 flex flex-col gap-1.5">
                <label
                  htmlFor="manual-override-tag"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Ticker Badge / Category
                </label>
                <input
                  id="manual-override-tag"
                  type="text"
                  maxLength={22}
                  value={badgeTag}
                  onChange={(e) => setBadgeTag(e.target.value)}
                  placeholder="BREAKING"
                  className="px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 font-label text-label-md text-light-on-surface focus:outline-none focus:border-light-primary"
                />
                <div className="flex flex-wrap gap-1.5 pt-0.5">
                  {TAG_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setBadgeTag(preset)}
                      className={`px-2 py-0.5 rounded font-label text-[10px] border transition-colors ${
                        badgeTag.toUpperCase() === preset
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant/60 hover:text-light-on-surface'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-4 flex flex-col gap-1.5">
                <label
                  htmlFor="manual-override-symbol"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Pair / Asset Symbol
                </label>
                <input
                  id="manual-override-symbol"
                  type="text"
                  maxLength={18}
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  placeholder="EUR/USD, XAU/USD, BTC"
                  className="px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary"
                />
                <span className="font-body text-[11px] text-light-on-surface-variant">
                  Leave blank to use Badge tag instead.
                </span>
              </div>

              <div className="md:col-span-3 flex flex-col gap-1.5">
                <label
                  htmlFor="manual-override-impact"
                  className="font-label text-label-md text-light-on-surface"
                >
                  Impact Priority
                </label>
                <select
                  id="manual-override-impact"
                  value={impact}
                  onChange={(e) => setImpact(e.target.value as 'High' | 'Medium' | 'Low')}
                  className="px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 font-label text-label-md text-light-on-surface focus:outline-none focus:border-light-primary"
                >
                  <option value="High">High Impact</option>
                  <option value="Medium">Medium Impact</option>
                  <option value="Low">Low Impact</option>
                </select>
              </div>
            </div>

            {/* Optional Source Link */}
            <div className="flex flex-col gap-1.5">
              <label
                htmlFor="manual-override-url"
                className="font-label text-label-md text-light-on-surface"
              >
                Click-Through Reference URL <span className="text-light-on-surface-variant font-normal">(Optional)</span>
              </label>
              <input
                id="manual-override-url"
                type="url"
                value={sourceUrl}
                onChange={(e) => {
                  setSourceUrl(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="https://reuters.com/markets/..."
                className="px-3 py-2 rounded-lg bg-light-surface-container-low border border-light-outline-variant/70 font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary"
              />
            </div>

            {/* Bypass AI Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60">
              <label
                htmlFor="manual-override-bypass"
                className="flex items-start gap-2.5 cursor-pointer"
              >
                <input
                  id="manual-override-bypass"
                  type="checkbox"
                  checked={bypassAiDiscovery}
                  onChange={(e) => setBypassAiDiscovery(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-light-primary cursor-pointer shrink-0"
                />
                <span className="flex flex-col">
                  <span className="font-label text-label-md text-light-on-surface">
                    Bypass Automatic AI Discovery
                  </span>
                  <span className="font-body text-[11px] text-light-on-surface-variant leading-snug">
                    Pauses AI polling and broadcasts only manual override headlines on the ticker.
                  </span>
                </span>
              </label>

              <label
                htmlFor="manual-override-pin"
                className="flex items-start gap-2.5 cursor-pointer"
              >
                <input
                  id="manual-override-pin"
                  type="checkbox"
                  checked={pinToTop}
                  onChange={(e) => setPinToTop(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-light-primary cursor-pointer shrink-0"
                />
                <span className="flex flex-col">
                  <span className="font-label text-label-md text-light-on-surface">
                    Pin to First Ticker Slot
                  </span>
                  <span className="font-body text-[11px] text-light-on-surface-variant leading-snug">
                    Displays immediately ahead of all other breaking headlines.
                  </span>
                </span>
              </label>
            </div>

            {formError ? (
              <div className="p-3 rounded-lg bg-light-error-container/70 border border-light-error/30 text-light-on-error-container font-body text-body-sm flex items-center gap-2">
                <i className="fa-solid fa-circle-exclamation shrink-0" aria-hidden="true" />
                <span>{formError}</span>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Publishes instantly to the live header ticker with zero AI keyword filtering.
              </span>
              <button
                type="submit"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors whitespace-nowrap"
              >
                <i className="fa-solid fa-bolt text-xs" aria-hidden="true" />
                <span>Publish Directly to Ticker</span>
              </button>
            </div>
          </form>
        </section>

        {/* Active Manual Override Queue */}
        <section className="xl:col-span-5 rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm p-gutter-lg flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-light-outline-variant/40 pb-3">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="font-headline text-headline-sm text-light-on-surface">
                  Manual Ticker Broadcasts
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm tabular-nums">
                  {manualOverrides.length}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                Live headlines published manually by the newsroom desk.
              </p>
            </div>

            {overrideBypassActive ? (
              <button
                type="button"
                onClick={handleResumeAiDiscovery}
                className="px-3 py-1.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant text-light-on-surface font-label text-label-sm inline-flex items-center gap-1.5"
              >
                <i className="fa-solid fa-rotate text-[11px] text-light-primary" aria-hidden="true" />
                <span>Resume AI Feed</span>
              </button>
            ) : null}
          </div>

          {/* Global Override-Only Toggle */}
          <label
            htmlFor="global-override-only-toggle"
            className="flex items-center justify-between gap-3 p-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 cursor-pointer"
          >
            <div className="flex flex-col">
              <span className="font-label text-label-md text-light-on-surface">
                Override-Only Ticker Mode
              </span>
              <span className="font-body text-[11px] text-light-on-surface-variant">
                Hide AI-discovered headlines whenever manual overrides are present.
              </span>
            </div>
            <input
              id="global-override-only-toggle"
              type="checkbox"
              checked={sliderConfig.manualOverrideOnly}
              onChange={(e) => {
                const nextOverrideOnly = e.target.checked;
                updateSlider(
                  {
                    manualOverrideOnly: nextOverrideOnly,
                    autoFetchTradeNews: nextOverrideOnly ? false : sliderConfig.autoFetchTradeNews,
                  },
                  nextOverrideOnly
                    ? 'Override-Only mode active — AI feed bypassed'
                    : 'Blended ticker mode active'
                );
              }}
              className="w-4 h-4 accent-light-primary cursor-pointer shrink-0"
            />
          </label>

          {manualOverrides.length > 0 ? (
            <div className="flex flex-col gap-2.5 max-h-[380px] overflow-y-auto pr-1">
              {manualOverrides.map((item, idx) => (
                <div
                  key={item.id}
                  className={`p-3 rounded-lg border flex items-start justify-between gap-2.5 ${
                    item.pinned
                      ? 'bg-light-secondary-container/35 border-light-primary/35'
                      : 'bg-light-surface-container-low border-light-outline-variant/60'
                  }`}
                >
                  <div className="min-w-0 flex-1 flex flex-col gap-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded bg-light-primary text-light-on-primary font-mono text-[10px] font-bold">
                        {item.symbol || item.category || 'OVERRIDE'}
                      </span>
                      {item.category && item.symbol ? (
                        <span className="px-1.5 py-0.5 rounded bg-light-surface-container-highest text-light-on-surface-variant font-label text-[10px]">
                          {item.category}
                        </span>
                      ) : null}
                      {item.impact ? (
                        <span className="px-1.5 py-0.5 rounded bg-light-error-container text-light-on-error-container font-label text-[10px]">
                          {item.impact}
                        </span>
                      ) : null}
                      {item.pinned ? (
                        <span className="px-1.5 py-0.5 rounded bg-warning-container text-on-warning-container font-label text-[10px] inline-flex items-center gap-1">
                          <i className="fa-solid fa-thumbtack text-[8px]" aria-hidden="true" />
                          <span>Pinned</span>
                        </span>
                      ) : null}
                    </div>
                    <p className="font-body text-body-sm font-semibold text-light-on-surface leading-snug">
                      {item.text}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-light-on-surface-variant">
                      <span>{item.publishedAt || 'Manual Override'}</span>
                      {item.sourceUrl && isSafeHttpUrl(item.sourceUrl) ? (
                        <a
                          href={item.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-light-primary hover:underline truncate max-w-[180px]"
                        >
                          Source Link
                        </a>
                      ) : null}
                    </div>
                  </div>

                  <div className="flex flex-col gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleTogglePin(item.id)}
                      aria-label={item.pinned ? 'Unpin override headline' : 'Pin override headline'}
                      title={item.pinned ? 'Unpin' : 'Pin to top'}
                      className={`w-6 h-6 rounded border inline-flex items-center justify-center ${
                        item.pinned
                          ? 'bg-light-primary text-light-on-primary border-light-primary'
                          : 'bg-light-surface-container-lowest border-light-outline-variant/60 text-light-on-surface-variant hover:text-light-on-surface'
                      }`}
                    >
                      <i className="fa-solid fa-thumbtack text-[9px]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveOverride(idx, -1)}
                      disabled={idx === 0}
                      aria-label="Move override up"
                      className="w-6 h-6 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 inline-flex items-center justify-center"
                    >
                      <i className="fa-solid fa-arrow-up text-[9px]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleMoveOverride(idx, 1)}
                      disabled={idx === manualOverrides.length - 1}
                      aria-label="Move override down"
                      className="w-6 h-6 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 text-light-on-surface-variant hover:text-light-on-surface disabled:opacity-35 inline-flex items-center justify-center"
                    >
                      <i className="fa-solid fa-arrow-down text-[9px]" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteOverride(item.id)}
                      aria-label="Remove override headline"
                      className="w-6 h-6 rounded bg-light-error-container/50 text-light-error hover:bg-light-error-container inline-flex items-center justify-center"
                    >
                      <i className="fa-solid fa-trash text-[9px]" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 rounded-lg border border-dashed border-light-outline-variant/80 bg-light-surface-container-low/60 text-center flex flex-col items-center gap-1.5">
              <i className="fa-solid fa-tower-broadcast text-light-on-surface-variant text-lg" aria-hidden="true" />
              <p className="font-label text-label-md text-light-on-surface">
                No manual override headlines active
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant max-w-xs">
                Use the Manual News Override form to push urgent breaking news straight to the ticker.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Automatic AI Trade News Discovery Feed */}
      <section className="rounded-xl bg-light-surface-container-lowest border border-light-outline-variant/60 shadow-sm p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-light-outline-variant/40 pb-4">
          <div className="flex items-start gap-3">
            <span className="w-10 h-10 rounded-lg bg-light-secondary-container text-light-primary inline-flex items-center justify-center shrink-0">
              <i className="fa-solid fa-arrow-trend-up text-base" aria-hidden="true" />
            </span>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  Automatic AI Trade News Feed
                </h2>
                {overrideBypassActive ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm">
                    Bypassed by Manual Override
                  </span>
                ) : sliderConfig.autoFetchTradeNews ? (
                  <span className="px-2.5 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
                    AI Auto-Discovery On
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm">
                    AI Auto-Discovery Paused
                  </span>
                )}
                <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container-low border border-light-outline-variant/60 font-label text-label-sm tabular-nums text-light-on-surface-variant">
                  {activeAiTradeItems.length} Trade Headlines
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant mt-0.5">
                Live AI discovery scans Forex pairs, Commodities, Stocks, Crypto, and Central Bank policy headlines.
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
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md disabled:opacity-55 transition-colors whitespace-nowrap"
            >
              <i
                className={`fa-solid ${tradeNewsLoading ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'} text-xs`}
                aria-hidden="true"
              />
              <span>{tradeNewsLoading ? 'AI Searching Markets...' : 'Auto-Fetch Trade News (AI)'}</span>
            </button>
          </div>
        </div>

        {/* Market Filter Chips & Interval */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Tracked Markets:
            </span>
            {TRADE_MARKET_CATEGORIES.map((market) => {
              const selected = (sliderConfig.tradeMarkets || TRADE_MARKET_CATEGORIES).includes(market);
              return (
                <button
                  key={market}
                  type="button"
                  onClick={() => handleToggleMarket(market)}
                  className={`px-3 py-1.5 rounded-lg border font-label text-label-sm transition-colors ${
                    selected
                      ? 'bg-light-on-surface text-light-surface border-light-on-surface'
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

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 cursor-pointer">
              <input
                type="checkbox"
                checked={sliderConfig.autoFetchTradeNews}
                onChange={(e) =>
                  updateSlider(
                    {
                      autoFetchTradeNews: e.target.checked,
                      manualOverrideOnly: e.target.checked ? false : sliderConfig.manualOverrideOnly,
                    },
                    e.target.checked ? 'AI auto-discovery enabled' : 'AI auto-discovery paused'
                  )
                }
                className="w-4 h-4 accent-light-primary cursor-pointer"
              />
              <span className="font-label text-label-sm text-light-on-surface">
                Auto-Find with AI
              </span>
            </label>

            <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60">
              <span className="font-label text-label-sm text-light-on-surface-variant">Every</span>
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

        {tradeNewsError ? (
          <div className="p-3 rounded-lg bg-warning-container/70 border border-warning/30 text-on-warning-container font-body text-body-sm flex items-start gap-2.5">
            <i className="fa-solid fa-triangle-exclamation mt-0.5 shrink-0" aria-hidden="true" />
            <span>{tradeNewsError}</span>
          </div>
        ) : null}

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

        <div
          className={`grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-[300px] overflow-y-auto pr-1 ${
            overrideBypassActive ? 'opacity-55' : ''
          }`}
        >
          {sliderConfig.tradeNewsItems.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant/60 flex items-start justify-between gap-2.5"
            >
              <div className="min-w-0 flex-1 flex flex-col gap-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded bg-light-secondary-container text-light-on-secondary-container font-mono text-[10px] font-bold">
                    {item.symbol || item.market}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-light-surface-container-highest text-light-on-surface-variant font-label text-[10px]">
                    {item.market}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-light-error-container text-light-on-error-container font-label text-[10px]">
                    {item.impact} Impact
                  </span>
                </div>
                <p className="font-body text-body-sm font-semibold text-light-on-surface leading-snug">
                  {item.headline}
                </p>
                <span className="font-mono text-[11px] text-light-on-surface-variant">
                  {item.sourceName || 'Trade Desk'} · {item.publishedAt}
                </span>
              </div>

              <button
                type="button"
                onClick={() => handleRemoveAiItem(item.id)}
                aria-label="Remove AI trade headline"
                className="w-6 h-6 rounded bg-light-error-container/50 text-light-error hover:bg-light-error-container inline-flex items-center justify-center shrink-0"
              >
                <i className="fa-solid fa-trash text-[9px]" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
