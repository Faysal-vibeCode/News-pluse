import React, { useRef, useState } from 'react';
import { extractFaClass, useNewsPulse } from '../context/NewsPulseContext';
import { FooterSocialLink, LegalPageItem, LocaleMetaEntry } from '../types/newspulse';
import { isSafeHttpUrl, isValidSlug } from '../services/portalSyncValidator';
import { buildPageSlug, ensureSlugFromTitle } from '../utils/slugify';
import { normalizePngDataUrl } from '../utils/renderUrls';

const DEFAULT_LOCALE_JSON = JSON.stringify(
  {
    header: { settings_title: 'Settings', open_edit_room: 'Open Edit Room' },
    settings: { save_settings: 'Save Settings' },
  },
  null,
  2
);

export const SettingsScreen: React.FC = () => {
  const { state, setState, t, applyLanguage } = useNewsPulse();
  const logoSrc = normalizePngDataUrl(state.footerLogoDataUrl);

  // Logo upload feedback
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const [logoStatusError, setLogoStatusError] = useState(false);

  // Legal pages state
  const [activeLegalKey, setActiveLegalKey] = useState<string>(
    state.legalPages[0]?.key || 'about'
  );
  const activeLegal =
    state.legalPages.find((p) => p.key === activeLegalKey) || state.legalPages[0];
  const [legalTitle, setLegalTitle] = useState(activeLegal?.title || '');
  const [legalSlug, setLegalSlug] = useState(activeLegal?.slug || '');
  const [legalSlugAutoSync, setLegalSlugAutoSync] = useState(true);
  const [legalContent, setLegalContent] = useState(activeLegal?.content || '');
  const [legalBadgeText, setLegalBadgeText] = useState<string | null>(null);

  // Custom Countries & Languages (i18n JSON)
  const countryFormRef = useRef<HTMLInputElement | null>(null);
  const [customCountry, setCustomCountry] = useState('');
  const [customLangName, setCustomLangName] = useState('');
  const [customLangCode, setCustomLangCode] = useState('');
  const [customLangDir, setCustomLangDir] = useState<'ltr' | 'rtl'>('ltr');
  const [localeJsonText, setLocaleJsonText] = useState(DEFAULT_LOCALE_JSON);
  const [localeError, setLocaleError] = useState<string | null>(null);

  // Footer Socials & Save Banner
  const [editingSocialId, setEditingSocialId] = useState<string | null>(null);
  const [addingSocial, setAddingSocial] = useState(false);
  const [newSocialPlatform, setNewSocialPlatform] = useState('');
  const [newSocialUrl, setNewSocialUrl] = useState('');
  const [newSocialFa, setNewSocialFa] = useState('fa-brands fa-youtube');
  const [socialValidationError, setSocialValidationError] = useState<string | null>(null);
  const [legalValidationError, setLegalValidationError] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const selectLegalTab = (page: LegalPageItem) => {
    setActiveLegalKey(page.key);
    setLegalTitle(page.title);
    setLegalSlug(page.slug);
    setLegalSlugAutoSync(true);
    setLegalContent(page.content);
    setLegalValidationError(null);
  };

  const handleSaveLegalPage = () => {
    if (!activeLegal) return;
    if (!legalTitle.trim() || !legalContent.trim()) {
      setLegalValidationError('Legal page title and content cannot be empty.');
      return;
    }
    const normalizedSlug = ensureSlugFromTitle(legalSlug, legalTitle.trim());
    if (!isValidSlug(normalizedSlug)) {
      setLegalValidationError('Slug must start with "/" and use letters, numbers, or hyphens.');
      return;
    }
    setLegalValidationError(null);
    setLegalSlug(normalizedSlug);
    setState((prev) => ({
      ...prev,
      legalPages: prev.legalPages.map((p) =>
        p.key === activeLegal.key
          ? {
              ...p,
              title: legalTitle.trim(),
              slug: normalizedSlug,
              content: legalContent.trim(),
            }
          : p
      ),
    }));
    setLegalBadgeText(`${activeLegal.label} Saved`);
    window.setTimeout(() => setLegalBadgeText(null), 2000);
  };

  const handleAddLegalPage = () => {
    const idx = state.legalPages.length + 1;
    const key = `custom-${idx}`;
    const label = `Cookie Policy ${idx}`;
    const newPage: LegalPageItem = {
      key,
      label,
      title: label,
      slug: `/cookie-policy-${idx}`,
      content: `Describe your ${label.toLowerCase()} details here.`,
    };
    setState((prev) => ({
      ...prev,
      legalPages: [...prev.legalPages, newPage],
    }));
    selectLegalTab(newPage);
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const isPng =
      file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');
    if (!isPng) {
      if (logoInputRef.current) logoInputRef.current.value = '';
      setLogoStatusError(true);
      setState((prev) => ({
        ...prev,
        footerLogoFilename: 'PNG only allowed for icons & logos',
      }));
      return;
    }
    const reader = new FileReader();
    const showInvalidLogo = () => {
      if (logoInputRef.current) logoInputRef.current.value = '';
      setLogoStatusError(true);
      setState((prev) => ({ ...prev, footerLogoFilename: 'Choose a valid PNG up to 1 MB' }));
    };
    reader.onerror = showInvalidLogo;
    reader.onload = (ev) => {
      const dataUrl = normalizePngDataUrl(ev.target?.result);
      if (!dataUrl) {
        showInvalidLogo();
        return;
      }
      setLogoStatusError(false);
      setState((prev) => ({
        ...prev,
        footerLogoDataUrl: dataUrl,
        footerLogoFilename: file.name,
      }));
    };
    reader.readAsDataURL(file);
  };

  const handleResetLogo = () => {
    if (logoInputRef.current) logoInputRef.current.value = '';
    setLogoStatusError(false);
    setState((prev) => ({
      ...prev,
      footerLogoDataUrl: null,
      footerLogoFilename: 'Default NewsPulse Mark',
    }));
  };

  const handleLoadLocaleForEdit = (locale: LocaleMetaEntry) => {
    setCustomCountry(locale.country);
    setCustomLangName(locale.name);
    setCustomLangCode(locale.code);
    setCustomLangDir(locale.dir);
    setLocaleJsonText(JSON.stringify(locale.dict, null, 2));
    setLocaleError(null);
    countryFormRef.current?.focus();
  };

  const handleAddOrUpdateLocale = () => {
    const country = customCountry.trim() || 'Japan';
    const name = customLangName.trim() || '日本語 (Japanese)';
    const code = (customLangCode.trim() || 'ja').toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!code) return;

    let parsedDict: Record<string, unknown>;
    try {
      parsedDict = JSON.parse(localeJsonText) as Record<string, unknown>;
      setLocaleError(null);
    } catch {
      setLocaleError('Invalid JSON syntax — fell back to default English keys merged.');
      const enLocale = state.locales.find((l) => l.code === 'en');
      parsedDict = enLocale?.dict ? { ...enLocale.dict } : {};
    }

    const enLocale = state.locales.find((l) => l.code === 'en');
    const mergedDict: Record<string, unknown> = {
      ...(enLocale?.dict || {}),
      ...parsedDict,
      meta: { code, name, country, dir: customLangDir },
    };

    setState((prev) => {
      const exists = prev.locales.some((l) => l.code === code);
      const nextEntry: LocaleMetaEntry = {
        code,
        country,
        name,
        dir: customLangDir,
        dict: mergedDict,
      };
      return {
        ...prev,
        globalLanguage: code,
        locales: exists
          ? prev.locales.map((l) => (l.code === code ? nextEntry : l))
          : [...prev.locales, nextEntry],
      };
    });
  };

  const handleUpdateSocial = (id: string, patch: Partial<FooterSocialLink>) => {
    setState((prev) => ({
      ...prev,
      footerSocials: prev.footerSocials.map((s) =>
        s.id === id ? { ...s, ...patch } : s
      ),
    }));
  };

  const handleAddSocialLink = (e: React.FormEvent) => {
    e.preventDefault();
    const platform = newSocialPlatform.trim();
    const url = newSocialUrl.trim() || 'https://newspulse.ai';
    if (!platform) return;
    if (!isSafeHttpUrl(url)) {
      setSocialValidationError('Social profile URL must start with https:// or http://.');
      return;
    }
    setSocialValidationError(null);
    const item: FooterSocialLink = {
      id: 'soc-' + Date.now(),
      platform,
      url,
      faClass: extractFaClass(newSocialFa),
    };
    setState((prev) => ({
      ...prev,
      footerSocials: [...prev.footerSocials, item],
    }));
    setNewSocialPlatform('');
    setNewSocialUrl('');
    setNewSocialFa('fa-brands fa-youtube');
    setAddingSocial(false);
  };

  const handleSaveAllSettings = () => {
    if (!state.companyName.trim()) {
      setState((prev) => ({ ...prev, companyName: 'NewsPulse Media Group' }));
    }
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-md items-start">
      {/* Company Name & Global Language (6 cols) */}
      <article className="md:col-span-6 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-light-on-surface">
          {t('settings.company_lang_title', 'Company & Global Language')}
        </h2>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">
            {t('settings.company_name', 'Company name')}
          </span>
          <input
            type="text"
            value={state.companyName}
            onChange={(e) =>
              setState((prev) => ({ ...prev, companyName: e.target.value }))
            }
            className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">
            {t('settings.global_language', 'Global language')}
          </span>
          <select
            value={state.globalLanguage}
            onChange={(e) => applyLanguage(e.target.value)}
            className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
          >
            {state.locales.map((loc) => (
              <option key={loc.code} value={loc.code}>
                {loc.name} ({loc.country}
                {loc.dir === 'rtl' ? ' · RTL' : ''})
              </option>
            ))}
          </select>
        </label>
      </article>

      {/* Footer & Logo Upload Section (6 cols) */}
      <article className="md:col-span-6 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md text-light-on-surface">
          {t('settings.footer_legal_title', 'Footer & Logo')}
        </h2>

        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">
            {t('settings.footer_logo', 'Footer Logo Upload')}
          </span>
          <div className="flex flex-wrap items-center gap-gutter-md p-3 rounded-lg bg-light-surface-container-low border border-dashed border-light-outline-variant">
            <div className="w-16 h-12 rounded bg-light-surface-container-lowest border border-light-outline-variant/60 flex items-center justify-center overflow-hidden shrink-0">
              {logoSrc ? (
                <img
                  src={logoSrc}
                  alt="Footer logo preview"
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <i
                  className="fa-solid fa-newspaper text-lg text-light-primary"
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="flex-1 min-w-[160px] flex flex-col gap-1">
              <span
                className={`font-label text-label-md truncate ${
                  logoStatusError ? 'text-light-error' : 'text-light-on-surface'
                }`}
              >
                {state.footerLogoFilename}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant">
                PNG only (Icons &amp; Logos) · Recommended 240×64px
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <label
                htmlFor="footer-logo-upload"
                className="cursor-pointer inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors whitespace-nowrap"
              >
                <i className="fa-solid fa-cloud-arrow-up text-xs" aria-hidden="true" />
                <span>Upload PNG</span>
              </label>
              <input
                ref={logoInputRef}
                id="footer-logo-upload"
                type="file"
                accept=".png,image/png"
                onChange={handleLogoUpload}
                className="sr-only"
              />
              <button
                type="button"
                onClick={handleResetLogo}
                className="px-2.5 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-on-surface-variant hover:text-light-error transition-colors whitespace-nowrap"
              >
                Reset
              </button>
            </div>
          </div>
        </div>

        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface">
            Footer Tagline
          </span>
          <input
            type="text"
            value={state.footerTagline}
            onChange={(e) =>
              setState((prev) => ({ ...prev, footerTagline: e.target.value }))
            }
            className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
          />
        </label>

        <p className="font-body text-body-sm text-light-on-surface-variant">
          Media Policy: AI-generated posters use{' '}
          <strong className="text-light-on-surface">WebP / AVIF</strong> · Icons &amp; logos use{' '}
          <strong className="text-light-on-surface">PNG only</strong>.
        </p>
      </article>

      {/* Legal Pages Editor (12 cols) */}
      <article className="md:col-span-12 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {t('settings.legal_section', 'Legal & Info Pages')}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Edit or add public pages for About, Contact Us, Privacy Policy, and Terms &amp; Conditions.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums whitespace-nowrap">
              {legalBadgeText || `${state.legalPages.length} Pages Active`}
            </span>
            <button
              type="button"
              onClick={handleAddLegalPage}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant hover:bg-light-surface-container font-label text-label-md text-light-on-surface transition-colors whitespace-nowrap shrink-0"
            >
              <i className="fa-solid fa-plus text-xs" aria-hidden="true" />
              <span>Add Page</span>
            </button>
          </div>
        </header>

        <div
          role="tablist"
          aria-label="Legal pages"
          className="flex flex-wrap gap-2 p-1.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50"
        >
          {state.legalPages.map((page) => {
            const isSelected = page.key === activeLegal?.key;
            return (
              <button
                key={page.key}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => selectLegalTab(page)}
                className={`px-3 py-1.5 rounded font-label text-label-md transition-colors whitespace-nowrap ${
                  isSelected
                    ? 'bg-light-surface-container-lowest text-light-primary shadow-sm'
                    : 'text-light-on-surface-variant hover:text-light-on-surface'
                }`}
              >
                {page.label}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm">
          <label className="md:col-span-6 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">Page Title</span>
            <input
              type="text"
              value={legalTitle}
              onChange={(e) => {
                const nextTitle = e.target.value;
                setLegalTitle(nextTitle);
                if (legalSlugAutoSync || !legalSlug.trim()) {
                  setLegalSlug(buildPageSlug(nextTitle, 'legal-page'));
                }
              }}
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>
          <div className="md:col-span-4 flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="legal-slug-input"
                className="font-label text-label-md text-light-on-surface"
              >
                Page URL Slug
              </label>
              <button
                type="button"
                onClick={() => {
                  setLegalSlugAutoSync(true);
                  setLegalSlug(buildPageSlug(legalTitle, 'legal-page'));
                }}
                className="font-label text-[11px] text-light-primary hover:underline"
              >
                {legalSlugAutoSync ? 'Auto-slug ON' : 'Sync from Title'}
              </button>
            </div>
            <input
              id="legal-slug-input"
              type="text"
              value={legalSlug}
              onChange={(e) => {
                setLegalSlugAutoSync(false);
                setLegalSlug(e.target.value);
              }}
              onBlur={() => {
                if (!legalSlug.trim() && legalTitle.trim()) {
                  setLegalSlugAutoSync(true);
                  setLegalSlug(buildPageSlug(legalTitle, 'legal-page'));
                }
              }}
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </div>
          <div className="md:col-span-2 flex items-end">
            <button
              type="button"
              onClick={handleSaveLegalPage}
              className="w-full px-3 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors whitespace-nowrap"
            >
              Save Page
            </button>
          </div>
          <label className="md:col-span-12 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">
              Page Content
            </span>
            <textarea
              rows={4}
              value={legalContent}
              onChange={(e) => setLegalContent(e.target.value)}
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>
          {legalValidationError ? (
            <p className="md:col-span-12 font-body text-body-sm text-light-error">
              {legalValidationError}
            </p>
          ) : null}
        </div>
      </article>

      {/* Custom Countries & Languages (i18n JSON) (12 cols) */}
      <article className="md:col-span-12 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {t('settings.countries_title', 'Countries & Languages (i18n JSON)')}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              {t(
                'settings.countries_subtitle',
                'Add custom countries and languages with JSON translation files synced to the header switcher.'
              )}
            </p>
          </div>
          <button
            type="button"
            onClick={() => countryFormRef.current?.focus()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors whitespace-nowrap shrink-0"
          >
            <i className="fa-solid fa-plus" aria-hidden="true" />
            <span>{t('settings.add_country_lang', 'Add Country / Language')}</span>
          </button>
        </header>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
          {state.locales.map((loc) => (
            <div
              key={loc.code}
              className={`p-gutter-md rounded-lg bg-light-surface-container-low border flex items-center justify-between gap-2 ${
                state.globalLanguage === loc.code
                  ? 'border-light-primary/60 ring-1 ring-light-primary/20'
                  : 'border-light-outline-variant/50'
              }`}
            >
              <div className="flex flex-col min-w-0">
                <span className="font-title text-title-md text-light-on-surface truncate">
                  {loc.country}
                </span>
                <span className="font-mono text-mono-sm text-light-on-surface-variant truncate">
                  {loc.name} · {loc.code}.json{loc.dir === 'rtl' ? ' (RTL)' : ''}
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleLoadLocaleForEdit(loc)}
                className="px-2.5 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container transition-colors whitespace-nowrap shrink-0"
              >
                Edit
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-gutter-sm pt-2 border-t border-light-outline-variant/40 items-end">
          <label className="md:col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">
              Custom Country
            </span>
            <input
              ref={countryFormRef}
              type="text"
              value={customCountry}
              onChange={(e) => setCustomCountry(e.target.value)}
              placeholder="e.g. Japan, Germany, Brazil"
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>
          <label className="md:col-span-3 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">
              Language Name
            </span>
            <input
              type="text"
              value={customLangName}
              onChange={(e) => setCustomLangName(e.target.value)}
              placeholder="e.g. 日本語 (Japanese)"
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>
          <label className="md:col-span-2 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">
              Locale JSON Code
            </span>
            <input
              type="text"
              value={customLangCode}
              onChange={(e) => setCustomLangCode(e.target.value)}
              placeholder="ja"
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>
          <label className="md:col-span-2 flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">
              Text Direction
            </span>
            <select
              value={customLangDir}
              onChange={(e) => setCustomLangDir(e.target.value as 'ltr' | 'rtl')}
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface"
            >
              <option value="ltr">LTR</option>
              <option value="rtl">RTL</option>
            </select>
          </label>
          <div className="md:col-span-2">
            <button
              type="button"
              onClick={handleAddOrUpdateLocale}
              className="w-full px-3 py-2 rounded bg-light-secondary-container text-light-on-secondary-container hover:bg-light-primary hover:text-light-on-primary font-label text-label-md transition-colors whitespace-nowrap"
            >
              Add JSON
            </button>
          </div>
        </div>

        <label className="flex flex-col gap-1">
          <span className="font-label text-label-md text-light-on-surface">
            JSON Translation File Content
          </span>
          <textarea
            rows={4}
            value={localeJsonText}
            onChange={(e) => setLocaleJsonText(e.target.value)}
            className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
          />
          {localeError && (
            <span className="font-body text-body-sm text-warning">{localeError}</span>
          )}
        </label>
      </article>

      {/* Footer "Follow Us" Social Media Links & Icons (12 cols) */}
      <article className="md:col-span-12 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Footer Section — Follow Us Social Media Links &amp; Icons
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Set your public newsroom social links and paste Font Awesome icon classes for the footer “Follow us” bar.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            <div className="flex items-center gap-3 px-4 py-2 rounded-full bg-light-surface-container-low border border-light-outline-variant/60">
              <span className="font-label text-label-md text-light-on-surface-variant whitespace-nowrap">
                Follow us:
              </span>
              {state.footerSocials.map((soc) => (
                <span key={soc.id} className="text-light-primary" title={soc.platform}>
                  <i className={extractFaClass(soc.faClass)} aria-hidden="true" />
                </span>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setAddingSocial((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container transition-colors whitespace-nowrap shrink-0"
            >
              <i className="fa-solid fa-plus" aria-hidden="true" />
              <span>Add Social Link</span>
            </button>
          </div>
        </header>

        {addingSocial && (
          <form
            onSubmit={handleAddSocialLink}
            className="p-gutter-md rounded-lg bg-light-secondary-container/25 border border-light-primary/30 grid grid-cols-1 md:grid-cols-12 gap-2 items-end"
          >
            <label className="md:col-span-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Platform Name
              </span>
              <input
                type="text"
                required
                value={newSocialPlatform}
                onChange={(e) => setNewSocialPlatform(e.target.value)}
                placeholder="e.g. YouTube"
                className="px-3 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-body text-body-sm"
              />
            </label>
            <label className="md:col-span-4 flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Profile URL
              </span>
              <input
                type="url"
                value={newSocialUrl}
                onChange={(e) => setNewSocialUrl(e.target.value)}
                placeholder="https://youtube.com/@newspulse"
                className="px-3 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-sm"
              />
            </label>
            <label className="md:col-span-3 flex flex-col gap-1">
              <span className="font-label text-label-sm text-light-on-surface">
                Font Awesome Class
              </span>
              <input
                type="text"
                value={newSocialFa}
                onChange={(e) => setNewSocialFa(e.target.value)}
                className="px-3 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-sm"
              />
            </label>
            <div className="md:col-span-2 flex gap-1.5">
              <button
                type="submit"
                className="flex-1 px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-sm whitespace-nowrap"
              >
                Add
              </button>
              <button
                type="button"
                onClick={() => setAddingSocial(false)}
                className="px-2.5 py-1.5 rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm"
              >
                Cancel
              </button>
            </div>
          </form>
        )}

        {socialValidationError ? (
          <p className="font-body text-body-sm text-light-error">{socialValidationError}</p>
        ) : null}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
          {state.footerSocials.map((soc) => {
            const isEditing = editingSocialId === soc.id;
            const urlValid = isSafeHttpUrl(soc.url);
            return (
              <div
                key={soc.id}
                className="p-gutter-md rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  {isEditing ? (
                    <input
                      type="text"
                      value={soc.platform}
                      onChange={(e) =>
                        handleUpdateSocial(soc.id, { platform: e.target.value })
                      }
                      className="px-2 py-0.5 rounded bg-light-surface-container-lowest border border-light-primary font-title text-title-md text-light-on-surface"
                    />
                  ) : (
                    <span className="font-title text-title-md text-light-on-surface">
                      {soc.platform}
                    </span>
                  )}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        setEditingSocialId(isEditing ? null : soc.id)
                      }
                      className="px-2.5 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container transition-colors whitespace-nowrap"
                    >
                      {isEditing ? 'Done' : 'Edit'}
                    </button>
                    {state.footerSocials.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setState((prev) => ({
                            ...prev,
                            footerSocials: prev.footerSocials.filter(
                              (item) => item.id !== soc.id
                            ),
                          }))
                        }
                        className="p-1 text-light-on-surface-variant hover:text-light-error"
                        aria-label={`Remove ${soc.platform}`}
                      >
                        <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="url"
                  value={soc.url}
                  onChange={(e) =>
                    handleUpdateSocial(soc.id, { url: e.target.value })
                  }
                  placeholder="https://..."
                  className={`px-3 py-2 rounded bg-light-surface-container-lowest border font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary ${
                    urlValid ? 'border-light-outline-variant' : 'border-light-error'
                  }`}
                />
                {!urlValid ? (
                  <span className="font-body text-body-sm text-light-error">
                    Enter a valid https:// or http:// URL so this link is clickable in the footer.
                  </span>
                ) : null}
                <input
                  type="text"
                  value={soc.faClass}
                  onChange={(e) =>
                    handleUpdateSocial(soc.id, { faClass: e.target.value })
                  }
                  placeholder="Paste Font Awesome icon"
                  className="px-3 py-2 rounded bg-light-surface-container-lowest border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </div>
            );
          })}
        </div>
      </article>

      {/* Font Awesome Icon Paste Box (Icon Only Preview, No Name Shown) */}
      <article className="md:col-span-12 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex items-center gap-gutter-md flex-1 min-w-[260px]">
          <span
            aria-label="Icon preview"
            className="w-12 h-12 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center text-headline-md shrink-0"
          >
            <i className={extractFaClass(state.brandFaClass)} aria-hidden="true" />
          </span>
          <label className="flex flex-col gap-1 flex-1">
            <span className="font-title text-title-md text-light-on-surface">
              Icon Box
            </span>
            <input
              type="text"
              value={state.brandFaClass}
              onChange={(e) =>
                setState((prev) => ({
                  ...prev,
                  brandFaClass: e.target.value,
                }))
              }
              placeholder="Paste Font Awesome class or <i> tag..."
              className="w-full px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>
        </div>

        <div className="flex items-center gap-3">
          {savedNotice && (
            <span className="px-3 py-1.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm whitespace-nowrap">
              <i className="fa-solid fa-circle-check mr-1.5" aria-hidden="true" />
              Settings Saved
            </span>
          )}
          <button
            type="button"
            onClick={handleSaveAllSettings}
            className="px-5 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors whitespace-nowrap shrink-0"
          >
            {t('settings.save_settings', 'Save Settings')}
          </button>
        </div>
      </article>
    </div>
  );
};
