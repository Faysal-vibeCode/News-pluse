import React, { useState } from 'react';
import { useNewsPulse } from '../context/NewsPulseContext';
import { NewsRoomTabId } from '../types/newspulse';

interface NewsRoomTabsProps {
  showSelectAI?: boolean;
  rightSlot?: React.ReactNode;
}

const AI_OPTIONS = [
  { name: 'Open Router', model: 'anthropic/claude-3.7-sonnet', badge: 'Primary', badgeTone: 'success' },
  { name: 'Omini router', model: 'omini.router.internal/v2', badge: 'Connected', badgeTone: 'success' },
  { name: 'API Key', model: 'org_newspulse_prod', badge: 'Active', badgeTone: 'success' },
  { name: 'Local', model: 'llama-3.3-70b-instruct', badge: 'Standby', badgeTone: 'neutral' },
  { name: 'SSO Login', model: 'sso.newspulse.internal', badge: 'Verified', badgeTone: 'success' },
  { name: 'Custom config', model: 'citation_strict: true', badge: 'JSON', badgeTone: 'neutral' },
];

export const NewsRoomTabs: React.FC<NewsRoomTabsProps> = ({ showSelectAI = false, rightSlot }) => {
  const { state, setState, activeNewsRoomTab, setNewsRoomTab, navigate } = useNewsPulse();
  const [dropdownOpen, setDropdownOpen] = useState(false);

  const tabs: { id: NewsRoomTabId; label: string; icon: string }[] = [
    { id: 'edit-room', label: 'Edit Room', icon: 'fa-solid fa-feather-pointed' },
    { id: 'all-post', label: 'All Post', icon: 'fa-solid fa-layer-group' },
    { id: 'research-room', label: 'Research Room', icon: 'fa-solid fa-flask' },
    { id: 'trade-news', label: 'Trade News', icon: 'fa-solid fa-arrow-trend-up' },
  ];

  return (
    <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
      <div className="flex flex-wrap items-center gap-gutter-sm">
        <div
          role="tablist"
          aria-label="News Room Views"
          className="inline-flex items-center gap-1 p-1 rounded-md bg-light-surface-container-low border border-light-outline-variant/60"
        >
          {tabs.map((tab) => {
            const isSelected = activeNewsRoomTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setNewsRoomTab(tab.id)}
                className={`px-4 py-2 rounded font-label text-label-md transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                <i className={`${tab.icon} mr-1.5`} aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </div>

        {showSelectAI ? (
          <div className="relative">
            <button
              type="button"
              aria-expanded={dropdownOpen}
              onClick={() => setDropdownOpen((o) => !o)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md bg-light-surface-container-lowest border border-light-primary/30 shadow-sm text-light-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change whitespace-nowrap"
            >
              <span className="w-2 h-2 rounded-full bg-success shrink-0" />
              <i className="fa-solid fa-microchip text-light-primary" aria-hidden="true" />
              <span className="font-label text-label-md">
                Select AI: <strong className="text-light-primary">{state.activeAIProvider}</strong>
              </span>
              <i className="fa-solid fa-chevron-down text-light-on-surface-variant" aria-hidden="true" />
            </button>

            {dropdownOpen ? (
              <div className="absolute left-0 mt-2 w-80 z-30 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant shadow-lg p-2 flex flex-col gap-1">
                <div className="px-2.5 py-1.5 flex items-center justify-between border-b border-light-outline-variant/40">
                  <span className="font-label text-label-sm text-light-on-surface-variant uppercase tracking-wide">
                    Configured AI Providers
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDropdownOpen(false);
                      navigate('ai-config');
                    }}
                    className="font-label text-label-sm text-light-primary hover:underline"
                  >
                    Manage
                  </button>
                </div>

                {AI_OPTIONS.map((opt) => {
                  const isActive = state.activeAIProvider === opt.name;
                  return (
                    <button
                      key={opt.name}
                      type="button"
                      onClick={() => {
                        setState((prev) => ({ ...prev, activeAIProvider: opt.name }));
                        setDropdownOpen(false);
                      }}
                      className={`w-full flex items-center justify-between px-2.5 py-2 rounded-md text-left transition-colors ${
                        isActive
                          ? 'bg-light-secondary-container/60'
                          : 'hover:bg-light-surface-container-low'
                      }`}
                    >
                      <span className="flex flex-col">
                        <span className="font-label text-label-md text-light-on-surface">
                          {opt.name}
                        </span>
                        <span className="font-mono text-mono-sm text-light-on-surface-variant">
                          {opt.model}
                        </span>
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                          opt.badgeTone === 'success'
                            ? 'bg-success-container text-on-success-container'
                            : 'bg-light-surface-container text-light-on-surface-variant'
                        }`}
                      >
                        {opt.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>

      {rightSlot}
    </div>
  );
};
