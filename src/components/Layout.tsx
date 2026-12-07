import React, { useState } from 'react';
import { EDITOR_AVATAR } from '../data/initialData';
import { normalizeImageSrc } from '../utils/renderUrls';
import { extractFaClass, useNewsPulse } from '../context/NewsPulseContext';
import { useAuth } from '../context/AuthContext';
import { NavSectionId } from '../types/newspulse';
import { ResilientImage } from './ResilientImage';
import { PublicNewsModal } from './PublicNewsModal';

interface LayoutProps {
  children: React.ReactNode;
}

const SECTION_META: Record<NavSectionId, { title: string; subtitle: string }> = {
  statistics: {
    title: 'Statistics',
    subtitle: 'Real-time newsroom output, AI routing health, and scheduled publishing.',
  },
  reports: {
    title: 'Reports',
    subtitle: 'Desk-by-desk publishing volume, readership, and AI citations.',
  },
  'analyze-report': {
    title: 'Analyze report',
    subtitle: 'AI diagnostics and attribution insights across search and social.',
  },
  'ai-news-room': {
    title: 'AI & News Room',
    subtitle: 'Write, fact-check, and generate all types of news articles with AI co-editing.',
  },
  'ai-config': {
    title: 'AI Config',
    subtitle: 'Manage API Key, Local, SSO Login, Open Router, Omini router, and Custom config.',
  },
  'social-share': {
    title: 'Social Share Config',
    subtitle: 'Connect social page URLs and API keys for automated distribution.',
  },
  'seo-ai': {
    title: 'SEO & AI',
    subtitle:
      'Ranking via URL, description, and banner image across SEO/meta, AEO, GEO, SXO, and AIO.',
  },
  ads: {
    title: 'Ads',
    subtitle: 'Ad placements, sponsor inventory, and programmatic RPM optimization.',
  },
  'website-cms': {
    title: 'Website CMS',
    subtitle: 'Manage public site categories, editorial catalogs, and navigation menus.',
  },
  slider: {
    title: 'Slider',
    subtitle: 'Control the public header title slider time speed, animation mode, and headlines.',
  },
  'user-access': {
    title: 'User & Access',
    subtitle: 'Editorial team roles and workspace permissions.',
  },
  settings: {
    title: 'Settings',
    subtitle:
      'Configure company name, countries & languages (i18n JSON), footer, legal, and icons.',
  },
  help: {
    title: 'Help',
    subtitle: 'NewsPulse AI documentation and support resources.',
  },
};

export const Layout: React.FC<LayoutProps> = ({ children }) => {
  const {
    state,
    activeSection,
    activeNewsRoomTab,
    navigate,
    setPublicPreviewOpen,
    logoutModalOpen,
    setLogoutModalOpen,
    t,
    applyLanguage,
  } = useNewsPulse();
  const {
    user,
    authLoading,
    authError,
    userRole,
    signInWithGoogleSSO,
    signOutSSO,
    verifySsoSession,
    clearAuthError,
  } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(true);
  const [ssoNotice, setSsoNotice] = useState<string | null>(null);

  const navItems: {
    id: NavSectionId;
    i18nKey: string;
    fallback: string;
    icon: string;
    badge?: string;
    badgeType?: 'secondary' | 'primary';
  }[] = [
    { id: 'statistics', i18nKey: 'nav.statistics', fallback: 'Statistics', icon: 'fa-solid fa-chart-pie' },
    { id: 'reports', i18nKey: 'nav.reports', fallback: 'Reports', icon: 'fa-solid fa-file-lines' },
    { id: 'analyze-report', i18nKey: 'nav.analyze_report', fallback: 'Analyze report', icon: 'fa-solid fa-chart-line' },
    {
      id: 'ai-news-room',
      i18nKey: 'nav.ai_news_room',
      fallback: 'AI & News Room',
      icon: 'fa-solid fa-pen-nib',
      badge: '4',
      badgeType: 'secondary',
    },
    { id: 'ai-config', i18nKey: 'nav.ai_config', fallback: 'AI Config', icon: 'fa-solid fa-sliders' },
    { id: 'social-share', i18nKey: 'nav.social_share', fallback: 'Social Share Config', icon: 'fa-solid fa-share-nodes' },
    { id: 'seo-ai', i18nKey: 'nav.seo_ai', fallback: 'SEO & AI', icon: 'fa-solid fa-rocket' },
    {
      id: 'ads',
      i18nKey: 'nav.ads',
      fallback: 'Ads',
      icon: 'fa-solid fa-rectangle-ad',
      badge: activeSection === 'ads' || activeSection === 'settings' ? 'Live' : undefined,
      badgeType: 'primary',
    },
    {
      id: 'website-cms',
      i18nKey: 'nav.website_cms',
      fallback: 'Website CMS',
      icon: 'fa-solid fa-sitemap',
      badge: activeSection === 'website-cms' ? 'Synced' : undefined,
      badgeType: 'secondary',
    },
    {
      id: 'slider',
      i18nKey: 'nav.slider',
      fallback: 'Slider',
      icon: 'fa-solid fa-forward-fast',
      badge: `${state.sliderConfig.speedSeconds}s`,
      badgeType: 'secondary',
    },
    { id: 'user-access', i18nKey: 'nav.user_access', fallback: 'User & Access', icon: 'fa-solid fa-users-gear' },
    { id: 'settings', i18nKey: 'nav.settings', fallback: 'Settings', icon: 'fa-solid fa-gear' },
  ];

  let headerTitle = SECTION_META[activeSection].title;
  let headerSubtitle = SECTION_META[activeSection].subtitle;

  if (activeSection === 'ai-news-room') {
    if (activeNewsRoomTab === 'edit-room') {
      headerTitle = 'AI Edit Room';
      headerSubtitle =
        'Write, fact-check, and generate all types of news articles with AI co-editing.';
    } else if (activeNewsRoomTab === 'all-post') {
      headerTitle = 'All Post';
      headerSubtitle = 'Manage published, draft, and scheduled news stories across every desk.';
    } else if (activeNewsRoomTab === 'trade-news') {
      headerTitle = 'Trade News Dashboard';
      headerSubtitle =
        'Manual News Override and live Forex & Trade Market breaking ticker control.';
    } else {
      headerTitle = 'Research Room';
      headerSubtitle = 'Create, verify sources, and schedule news posts for tomorrow.';
    }
  } else if (activeSection === 'settings') {
    headerTitle = t('header.settings_title', SECTION_META.settings.title);
    headerSubtitle = t('header.settings_subtitle', SECTION_META.settings.subtitle);
  }

  return (
    <>
      <div className="editorial-backend min-h-screen flex flex-col lg:flex-row bg-light-surface">
      {/* Persistent Left Navigation Rail */}
      <aside
        id="sidebar"
        className="w-full lg:w-64 shrink-0 lg:min-h-screen bg-light-surface-container-low border-b lg:border-b-0 lg:border-r border-light-outline-variant/60 flex flex-col justify-between p-gutter-md gap-gutter-lg"
      >
        <div className="flex flex-col gap-gutter-lg">
          {/* Brand Header */}
          <div className="flex items-center justify-between px-2 pt-1">
            <button
              type="button"
              onClick={() => navigate('statistics')}
              className="flex items-center gap-gutter-sm text-left"
            >
              <span className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-light-primary text-light-on-primary shrink-0">
                <i className="fa-solid fa-newspaper text-body-lg" aria-hidden="true" />
              </span>
              <div className="flex flex-col">
                <span className="font-title text-title-md text-light-on-surface leading-tight">
                  NewsPulse AI
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  Editorial OS
                </span>
              </div>
            </button>

            <button
              type="button"
              aria-label="Toggle navigation"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded bg-light-surface-container text-light-on-surface"
            >
              <i className="fa-solid fa-bars" aria-hidden="true" />
            </button>
          </div>

          {/* Primary Navigation */}
          <nav
            aria-label="Dashboard sections"
            className={`${mobileNavOpen ? 'flex' : 'hidden'} lg:flex flex-col gap-2`}
          >
            {navItems.filter((item) => item.id !== 'user-access' || (user && userRole === 'Admin')).map((item) => {
              const isActive = activeSection === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id, item.id === 'ai-news-room' ? 'edit-room' : undefined)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg backdrop-blur-md border text-left transition-colors duration-state-change ${
                    isActive
                      ? 'bg-light-primary/90 border-light-primary-container/50 shadow-md text-light-on-primary'
                      : 'bg-light-surface-container-lowest/75 border-light-outline-variant/40 shadow-sm text-light-on-surface-variant hover:bg-light-surface-container-lowest hover:text-light-on-surface'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-md border inline-flex items-center justify-center shrink-0 ${
                        isActive
                          ? 'bg-light-on-primary/15 border-light-on-primary/25 text-light-on-primary'
                          : 'bg-light-surface-container-low/90 border-light-outline-variant/40 text-light-primary'
                      }`}
                    >
                      <i className={item.icon} aria-hidden="true" />
                    </span>
                    <span className="font-label text-label-lg truncate">
                      {t(item.i18nKey, item.fallback)}
                    </span>
                  </span>
                  {item.badge ? (
                    <span
                      className={`px-2 py-0.5 rounded-full font-label text-label-sm shrink-0 ${
                        isActive
                          ? 'bg-light-on-primary/20 text-light-on-primary'
                          : item.badgeType === 'primary'
                          ? 'bg-light-primary-container/90 text-light-on-primary-container'
                          : 'bg-light-secondary-container/90 text-light-on-secondary-container'
                      }`}
                    >
                      {item.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Bottom Utility Links */}
        <div
          className={`${mobileNavOpen ? 'flex' : 'hidden'} lg:flex flex-col gap-2 pt-gutter-md border-t border-light-outline-variant/60`}
        >
          <button
            type="button"
            onClick={() => setPublicPreviewOpen(true)}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg bg-light-surface-container-lowest/75 backdrop-blur-md border border-light-outline-variant/40 shadow-sm text-light-primary hover:bg-light-surface-container-lowest text-left transition-colors duration-state-change"
          >
            <i className="fa-solid fa-arrow-up-right-from-square w-4 text-center" aria-hidden="true" />
            <span className="font-label text-label-lg whitespace-nowrap">
              {t('nav.visit_news', 'Visit News Page')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => navigate('help')}
            aria-current={activeSection === 'help' ? 'page' : undefined}
            className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg backdrop-blur-md border shadow-sm text-left transition-colors duration-state-change ${
              activeSection === 'help'
                ? 'bg-light-primary/90 border-light-primary-container/50 text-light-on-primary'
                : 'bg-light-surface-container-lowest/75 border-light-outline-variant/40 text-light-on-surface-variant hover:bg-light-surface-container-lowest hover:text-light-on-surface'
            }`}
          >
            <i className="fa-solid fa-circle-question w-4 text-center" aria-hidden="true" />
            <span className="font-label text-label-lg whitespace-nowrap">
              {t('nav.help', 'Help')}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              clearAuthError();
              setSsoNotice(null);
              setLogoutModalOpen(true);
            }}
            className="w-full flex items-center gap-3 px-3 py-2 rounded-lg bg-light-error-container/40 backdrop-blur-md border border-light-error/20 shadow-sm text-light-error hover:bg-light-error-container/70 text-left transition-colors duration-state-change"
          >
            <i
              className={`fa-solid ${user ? 'fa-right-from-bracket' : 'fa-right-to-bracket'} w-4 text-center`}
              aria-hidden="true"
            />
            <span className="font-label text-label-lg whitespace-nowrap">
              {user ? t('nav.logout', 'Logout') : 'Google SSO Login'}
            </span>
          </button>
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="bg-light-surface border-b border-light-outline-variant/50 px-gutter-lg py-gutter-md flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h1 className="font-headline text-headline-lg text-light-on-surface">{headerTitle}</h1>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {headerSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-gutter-sm md:gap-gutter-md flex-wrap">
            {activeSection === 'settings' ? (
              <>
                <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/60">
                  <i className="fa-solid fa-globe text-light-primary" aria-hidden="true" />
                  <select
                    aria-label="Language switcher"
                    value={state.globalLanguage}
                    onChange={(e) => applyLanguage(e.target.value)}
                    className="bg-transparent border-0 p-0 pr-2 font-label text-label-md text-light-on-surface focus:outline-none"
                  >
                    {state.locales.map((loc) => (
                      <option key={loc.code} value={loc.code}>
                        {loc.name}
                      </option>
                    ))}
                  </select>
                </label>

                <span
                  aria-label="Brand icon"
                  className="w-9 h-9 rounded-full bg-light-surface-container-low border border-light-outline-variant/60 inline-flex items-center justify-center text-light-primary shrink-0"
                >
                  <i className={extractFaClass(state.brandFaClass)} aria-hidden="true" />
                </span>
              </>
            ) : (
              <div className="hidden md:flex items-center gap-gutter-sm px-3 py-1.5 rounded-full bg-light-surface-container-low border border-light-outline-variant/60">
                <span className="text-light-primary text-body-md">
                  <i className={extractFaClass(state.brandFaClass)} aria-hidden="true" />
                </span>
                <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                  {activeSection === 'website-cms' ? 'Live Sync Active' : 'Font Awesome Ready'}
                </span>
              </div>
            )}

            {activeSection === 'ai-news-room' && activeNewsRoomTab === 'edit-room' ? (
              <button
                type="button"
                onClick={() => navigate('ai-news-room', 'research-room')}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <i className="fa-solid fa-flask text-sm" aria-hidden="true" />
                <span className="font-label text-label-lg">Research Room</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => navigate('ai-news-room', 'edit-room')}
                className="inline-flex items-center justify-center gap-gutter-sm px-gutter-md py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap shrink-0"
              >
                <i className="fa-solid fa-pen-to-square text-sm" aria-hidden="true" />
                <span className="font-label text-label-lg">
                  {t('header.open_edit_room', 'Open Edit Room')}
                </span>
              </button>
            )}

            {user ? (
              <button
                type="button"
                onClick={() => {
                  clearAuthError();
                  setSsoNotice(null);
                  setLogoutModalOpen(true);
                }}
                title={`${user.displayName || user.email || 'SSO User'} (${userRole})`}
                className="inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-full bg-light-surface-container-low border border-light-outline-variant/70 hover:border-light-primary transition-colors shrink-0"
              >
                <ResilientImage
                  src={normalizeImageSrc(user.photoURL) ?? EDITOR_AVATAR}
                  referrerPolicy="no-referrer"
                  alt={user.displayName || 'Signed in editorial user'}
                  fallbackLabel={(user.displayName || user.email || 'NP').slice(0, 2).toUpperCase()}
                  className="w-7 h-7 rounded-full object-cover border border-light-outline-variant shrink-0"
                />
                <span className="hidden sm:inline font-label text-label-sm text-light-on-surface max-w-[120px] truncate">
                  {user.displayName || user.email?.split('@')[0]}
                </span>
              </button>
            ) : (
              <button
                type="button"
                disabled={authLoading}
                onClick={() => void signInWithGoogleSSO()}
                className="inline-flex items-center gap-2 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant text-light-on-surface hover:border-light-primary font-label text-label-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
              >
                <i
                  className={`fa-brands fa-google text-xs text-light-primary`}
                  aria-hidden="true"
                />
                <span>{authLoading ? 'Signing in...' : 'Google SSO'}</span>
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 p-gutter-lg max-w-7xl w-full mx-auto">{children}</main>
      </div>

      {/* Google SSO Session & Sign-Out Modal */}
      {logoutModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Google SSO Session"
          className="fixed inset-0 z-50 bg-light-on-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="bg-light-surface-container-lowest w-full max-w-md rounded-xl border border-light-outline-variant shadow-xl p-gutter-lg flex flex-col gap-gutter-md">
            <div className="flex items-center gap-3">
              <span className="w-10 h-10 rounded-lg bg-light-secondary-container text-light-primary inline-flex items-center justify-center shrink-0">
                <i className="fa-solid fa-shield-halved" aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <h2 className="font-headline text-headline-md text-light-on-surface">
                  {user ? 'Google SSO Session Active' : 'Sign in with Google SSO'}
                </h2>
                <p className="font-body text-body-sm text-light-on-surface-variant truncate">
                  {user
                    ? `${user.displayName || 'Editorial Member'} (${user.email}) · ${userRole}`
                    : 'Authenticate via Firebase Google SSO to sync your newsroom workspace.'}
                </p>
              </div>
            </div>

            {authError ? (
              <div className="p-3 rounded-lg bg-light-error-container/70 border border-light-error/30 text-light-on-error-container font-body text-body-sm">
                {authError}
              </div>
            ) : null}

            {ssoNotice ? (
              <div className="p-3 rounded-lg bg-success-container text-on-success-container font-body text-body-sm">
                {ssoNotice}
              </div>
            ) : null}

            <p className="font-body text-body-md text-light-on-surface-variant">
              {user
                ? 'Your editorial settings, CMS menus, and trade ticker overrides automatically sync to your cloud workspace while signed in.'
                : 'Sign in with your Google account to start a secure newsroom session.'}
            </p>

            <div className="flex flex-wrap items-center justify-end gap-gutter-sm pt-2">
              <button
                type="button"
                onClick={() => setLogoutModalOpen(false)}
                className="px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface"
              >
                Close
              </button>
              {user ? (
                <>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={async () => {
                      const verified = await verifySsoSession();
                      if (verified) {
                        setSsoNotice('Newsroom session verified.');
                      }
                    }}
                    className="px-4 py-2 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-md disabled:opacity-50"
                  >
                    Re-Verify SSO
                  </button>
                  <button
                    type="button"
                    disabled={authLoading}
                    onClick={async () => {
                      if (await signOutSSO()) setLogoutModalOpen(false);
                    }}
                    className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md disabled:opacity-50"
                  >
                    Sign Out
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  disabled={authLoading}
                  onClick={async () => {
                    const ok = await signInWithGoogleSSO();
                    if (ok) {
                      setSsoNotice('Signed in with Google SSO.');
                      window.setTimeout(() => setLogoutModalOpen(false), 700);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md disabled:opacity-50"
                >
                  <i className="fa-brands fa-google text-xs" aria-hidden="true" />
                  <span>{authLoading ? 'Connecting...' : 'Sign In with Google'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      ) : null}
      </div>

      {/* Live Public News Page Preview Modal */}
      <PublicNewsModal />
    </>
  );
};
