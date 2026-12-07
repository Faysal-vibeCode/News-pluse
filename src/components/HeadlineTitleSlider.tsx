import React, { useEffect, useMemo, useState } from 'react';
import { NewsPost, SliderConfig } from '../types/newspulse';
import { isTradeMarketHeadline } from '../services/tradeNewsFilter';
import { isSafeHttpUrl } from '../services/portalSyncValidator';

interface SliderEntry {
  id: string;
  text: string;
  badgeTag?: string;
  impact?: 'High' | 'Medium' | 'Low';
  sourceUrl?: string;
  post?: NewsPost;
}

interface HeadlineTitleSliderProps {
  config: SliderConfig;
  livePosts?: NewsPost[];
  onSelectPost?: (post: NewsPost) => void;
  className?: string;
}

export const HeadlineTitleSlider: React.FC<HeadlineTitleSliderProps> = ({
  config,
  className = '',
}) => {
  const [activeIndex, setActiveIndex] = useState(0);
  const [hovered, setHovered] = useState(false);

  // Breaking News slider prioritizes Manual News Override / Custom News titles and optionally bypasses AI Trade News
  const items = useMemo<SliderEntry[]>(() => {
    const list: SliderEntry[] = [];
    const seen = new Set<string>();
    const allowedMarkets = new Set(
      Array.isArray(config.tradeMarkets) && config.tradeMarkets.length > 0
        ? config.tradeMarkets
        : ['Forex', 'Commodities', 'Stocks', 'Crypto', 'Central Banks']
    );

    // 1. Admin-published Manual News Override & Custom News titles (pinned items first)
    const orderedManual = [...(config.customTitles || [])].sort(
      (a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned))
    );
    orderedManual.forEach((item) => {
      const key = item.text.trim().toLowerCase();
      if (!key || seen.has(key)) return;
      seen.add(key);
      const tagParts = [item.symbol?.trim(), item.category?.trim()].filter(Boolean);
      list.push({
        id: item.id,
        text: item.text.trim(),
        badgeTag: tagParts[0] || 'OVERRIDE',
        impact: item.impact,
        sourceUrl: item.sourceUrl && isSafeHttpUrl(item.sourceUrl) ? item.sourceUrl : undefined,
      });
    });

    // If Manual Override Only mode is active and manual breaking headlines exist, bypass AI feed completely
    if (config.manualOverrideOnly && list.length > 0) {
      return list;
    }

    // 2. AI-discovered Forex & Trade Market headlines (strictly filtered)
    (config.tradeNewsItems || []).forEach((item) => {
      if (!allowedMarkets.has(item.market)) return;
      const key = item.headline.trim().toLowerCase();
      if (!key || seen.has(key)) return;
      if (!isTradeMarketHeadline(item.headline, `${item.market} ${item.symbol || ''}`)) return;
      seen.add(key);
      list.push({
        id: item.id,
        text: item.headline,
        badgeTag: item.symbol || item.market,
        impact: item.impact,
        sourceUrl: item.sourceUrl && isSafeHttpUrl(item.sourceUrl) ? item.sourceUrl : undefined,
      });
    });

    return list;
  }, [config.tradeNewsItems, config.tradeMarkets, config.customTitles, config.manualOverrideOnly]);

  useEffect(() => {
    if (activeIndex >= items.length && items.length > 0) {
      setActiveIndex(0);
    }
  }, [items.length, activeIndex]);

  const safeSpeed = Math.max(1, Math.min(20, Number(config.speedSeconds) || 4));
  const isPaused = !config.enabled || (config.pauseOnHover && hovered);

  useEffect(() => {
    if (config.mode !== 'slide' || isPaused || items.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, Math.round(safeSpeed * 1000));
    return () => window.clearInterval(timer);
  }, [config.mode, isPaused, items.length, safeSpeed]);

  if (items.length === 0) {
    return (
      <div
        className={`flex items-center gap-2 px-3 py-1.5 rounded-full bg-gray-50 border border-gray-200/80 text-xs text-gray-500 min-w-0 ${className}`}
      >
        <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-[#D00000] text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
          {config.badgeLabel || 'BREAKING'}
        </span>
        <span className="truncate">Waiting for AI Forex &amp; Trade Market breaking news...</span>
      </div>
    );
  }

  const currentItem = items[activeIndex % items.length];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + items.length) % items.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % items.length);
  };

  // Marquee duration scales with speedSeconds so lower seconds = faster scroll
  const marqueeDurationSec = Math.max(6, Math.round(safeSpeed * Math.max(3, items.length) * 1.4));

  return (
    <div
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      aria-label="Breaking Forex and Trade Market news slider"
      className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-full bg-gray-50/95 border border-gray-200/90 min-w-0 overflow-hidden ${
        config.pauseOnHover ? 'hover-pause-marquee' : ''
      } ${className}`}
    >
      {/* Crimson Badge */}
      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#D00000] text-white text-[10px] font-bold uppercase tracking-wider shrink-0">
        <span
          className={`w-1.5 h-1.5 rounded-full bg-white ${
            config.enabled ? 'animate-pulse' : 'opacity-60'
          }`}
        />
        <span>{config.badgeLabel?.trim() || 'BREAKING'}</span>
      </span>

      {/* Title Content Area */}
      {config.mode === 'marquee' ? (
        <div className="flex-1 min-w-0 overflow-hidden relative">
          <div
            className="animate-headline-marquee items-center"
            style={{
              animationDuration: `${marqueeDurationSec}s`,
              animationPlayState: config.enabled ? undefined : 'paused',
            }}
          >
            {[0, 1].map((dupIndex) => (
              <div key={dupIndex} className="inline-flex items-center shrink-0">
                {items.map((item) =>
                  item.sourceUrl ? (
                    <a
                      key={`${dupIndex}-${item.id}`}
                      href={item.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 mr-8 text-[13px] font-medium text-gray-800 hover:text-[#D00000] whitespace-nowrap"
                    >
                      {item.badgeTag ? (
                        <span className="text-[11px] font-bold text-[#D00000]">
                          [{item.badgeTag}]
                        </span>
                      ) : null}
                      <span>{item.text}</span>
                      <span className="text-gray-300 ml-4" aria-hidden="true">
                        •
                      </span>
                    </a>
                  ) : (
                    <span
                      key={`${dupIndex}-${item.id}`}
                      className="inline-flex items-center gap-2 mr-8 text-[13px] font-medium text-gray-800 whitespace-nowrap"
                    >
                      {item.badgeTag ? (
                        <span className="text-[11px] font-bold text-[#D00000]">
                          [{item.badgeTag}]
                        </span>
                      ) : null}
                      <span>{item.text}</span>
                      <span className="text-gray-300 ml-4" aria-hidden="true">
                        •
                      </span>
                    </span>
                  )
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="flex-1 min-w-0 flex items-center justify-between gap-2 overflow-hidden">
          <div
            key={`${currentItem.id}-${activeIndex}`}
            className="animate-headline-slide flex-1 min-w-0 flex items-center gap-2 overflow-hidden"
          >
            {currentItem.badgeTag ? (
              <span className="hidden sm:inline-block px-1.5 py-0.5 rounded bg-red-50 text-[10px] font-bold font-mono text-[#D00000] shrink-0">
                {currentItem.badgeTag}
              </span>
            ) : null}
            {currentItem.sourceUrl ? (
              <a
                href={currentItem.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-left text-[13px] font-semibold text-gray-900 hover:text-[#D00000] transition-colors truncate"
                title={currentItem.text}
              >
                {currentItem.text}
              </a>
            ) : (
              <span
                className="text-[13px] font-semibold text-gray-900 truncate"
                title={currentItem.text}
              >
                {currentItem.text}
              </span>
            )}
          </div>

          {items.length > 1 ? (
            <div className="flex items-center gap-1 shrink-0 pl-1 border-l border-gray-200/80">
              <span className="hidden md:inline text-[10px] font-mono text-gray-400 mr-0.5 tabular-nums">
                {(activeIndex % items.length) + 1}/{items.length}
              </span>
              <button
                type="button"
                onClick={handlePrev}
                aria-label="Previous trade headline"
                className="w-5 h-5 rounded-full hover:bg-gray-200/80 text-gray-500 hover:text-gray-900 inline-flex items-center justify-center transition-colors"
              >
                <i className="fa-solid fa-chevron-left text-[9px]" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                aria-label="Next trade headline"
                className="w-5 h-5 rounded-full hover:bg-gray-200/80 text-gray-500 hover:text-gray-900 inline-flex items-center justify-center transition-colors"
              >
                <i className="fa-solid fa-chevron-right text-[9px]" aria-hidden="true" />
              </button>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
};
