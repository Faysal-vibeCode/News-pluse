import React from 'react';
import { useNewsPulse } from '../context/NewsPulseContext';

export const HelpScreen: React.FC = () => {
  const { navigate } = useNewsPulse();

  const guides = [
    {
      title: 'AI Edit Room & Multi-Provider Routing',
      icon: 'fa-solid fa-pen-nib',
      description:
        'Select between Open Router, Omini router, API Key, Local, SSO Login, or Custom config directly inside Edit Room, or manage routing policy in AI Config.',
      target: 'ai-news-room' as const,
      cta: 'Open Edit Room',
    },
    {
      title: 'Research Gate & Next-Day Scheduling',
      icon: 'fa-solid fa-flask',
      description:
        'Verify breaking topics across Google News, Bing News, Reuters Wire, or custom URLs, then schedule 06:00 AM drops from Research Room.',
      target: 'ai-news-room' as const,
      cta: 'Go to Research Room',
    },
    {
      title: 'SEO/AEO/GEO/SXO/AIO & Tracking Pixels',
      icon: 'fa-solid fa-rocket',
      description:
        'Configure URL, Description, and Banner Image ranking signals alongside Google Tags, Meta Pixel, TikTok Pixel, and custom head verification scripts.',
      target: 'seo-ai' as const,
      cta: 'Open SEO & AI',
    },
    {
      title: 'Website CMS, i18n JSON & Icon Box',
      icon: 'fa-solid fa-sitemap',
      description:
        'Reorder public header menus via drag-and-drop, upload PNG logos, manage legal pages, and paste Font Awesome classes to update brand icons live.',
      target: 'website-cms' as const,
      cta: 'Open Website CMS',
    },
  ];

  return (
    <div className="flex flex-col gap-gutter-md">
      <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-2">
        <h2 className="font-headline text-headline-md text-light-on-surface">
          Help &amp; Documentation
        </h2>
        <p className="font-body text-body-md text-light-on-surface-variant">
          Guides for configuring Open Router / Omini router, scheduling Research Room posts, and
          pasting Font Awesome icon classes.
        </p>
      </article>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
        {guides.map((g) => (
          <article
            key={g.title}
            className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md"
          >
            <div className="flex flex-col gap-2">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-primary inline-flex items-center justify-center">
                  <i className={g.icon} aria-hidden="true" />
                </span>
                <h3 className="font-title text-title-lg text-light-on-surface">{g.title}</h3>
              </div>
              <p className="font-body text-body-md text-light-on-surface-variant">{g.description}</p>
            </div>
            <div>
              <button
                type="button"
                onClick={() =>
                  navigate(
                    g.target,
                    g.cta.includes('Research')
                      ? 'research-room'
                      : g.target === 'ai-news-room'
                      ? 'edit-room'
                      : undefined
                  )
                }
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded bg-light-secondary-container text-light-on-secondary-container hover:bg-light-primary hover:text-light-on-primary font-label text-label-md transition-colors"
              >
                <span>{g.cta}</span>
                <i className="fa-solid fa-arrow-right text-xs" aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
};
