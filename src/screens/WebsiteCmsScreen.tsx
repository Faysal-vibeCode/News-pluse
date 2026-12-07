import React, { useMemo, useState } from 'react';
import { useNewsPulse } from '../context/NewsPulseContext';
import { CMSCatalog, CMSCategory, CMSMenuItem } from '../types/newspulse';
import { HeadlineTitleSlider } from '../components/HeadlineTitleSlider';
import {
  PortalSyncValidationReport,
  validatePortalSync,
} from '../services/portalSyncValidator';
import { buildPageSlug } from '../utils/slugify';

export const WebsiteCmsScreen: React.FC = () => {
  const { state, setState, setPublicPreviewOpen } = useNewsPulse();
  const [newCategory, setNewCategory] = useState('');
  const [newCatalog, setNewCatalog] = useState('');
  const [newMenu, setNewMenu] = useState('');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [cmsValidationError, setCmsValidationError] = useState<string | null>(null);
  const [syncReport, setSyncReport] = useState<PortalSyncValidationReport | null>(null);
  const [validatingSync, setValidatingSync] = useState(false);

  const livePosts = useMemo(
    () => state.posts.filter((p) => p.status === 'Live'),
    [state.posts]
  );

  const addCategory = (e?: React.FormEvent) => {
    e?.preventDefault();
    const name = newCategory.trim();
    if (!name) return;
    if (state.cmsCategories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
      setCmsValidationError(`Category "${name}" already exists.`);
      return;
    }
    setCmsValidationError(null);
    const item: CMSCategory = {
      id: 'cat-' + Date.now(),
      name,
      slug: buildPageSlug(name, 'category'),
      postCount: 0,
    };
    setState((prev) => ({
      ...prev,
      cmsCategories: [...prev.cmsCategories, item],
    }));
    setNewCategory('');
  };

  const removeCategory = (id: string) => {
    setState((prev) => ({
      ...prev,
      cmsCategories: prev.cmsCategories.filter((c) => c.id !== id),
    }));
  };

  const addCatalog = (e?: React.FormEvent) => {
    e?.preventDefault();
    const name = newCatalog.trim();
    if (!name) return;
    const item: CMSCatalog = {
      id: 'catalog-' + Date.now(),
      name,
      typeLabel: 'Custom Series',
      storyCount: 0,
    };
    setState((prev) => ({
      ...prev,
      cmsCatalogs: [...prev.cmsCatalogs, item],
    }));
    setNewCatalog('');
  };

  const removeCatalog = (id: string) => {
    setState((prev) => ({
      ...prev,
      cmsCatalogs: prev.cmsCatalogs.filter((c) => c.id !== id),
    }));
  };

  const addMenu = (e?: React.FormEvent) => {
    e?.preventDefault();
    const label = newMenu.trim();
    if (!label) return;
    if (state.cmsMenus.some((m) => m.label.toLowerCase() === label.toLowerCase())) {
      setCmsValidationError(`Menu link "${label}" already exists.`);
      return;
    }
    setCmsValidationError(null);
    const item: CMSMenuItem = {
      id: 'menu-' + Date.now(),
      label,
      placement: 'Header Nav',
      slug: buildPageSlug(label, 'menu'),
    };
    setState((prev) => ({
      ...prev,
      cmsMenus: [...prev.cmsMenus, item],
    }));
    setNewMenu('');
  };

  const removeMenu = (id: string) => {
    setState((prev) => ({
      ...prev,
      cmsMenus: prev.cmsMenus.filter((m) => m.id !== id),
    }));
  };

  const moveMenu = (index: number, dir: -1 | 1) => {
    const targetIndex = index + dir;
    if (targetIndex < 0 || targetIndex >= state.cmsMenus.length) return;
    setState((prev) => {
      const next = [...prev.cmsMenus];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return { ...prev, cmsMenus: next };
    });
  };

  const handleDropOnMenu = (targetId: string) => {
    if (!draggedId || draggedId === targetId) {
      setDraggedId(null);
      setDragOverId(null);
      return;
    }
    setState((prev) => {
      const list = [...prev.cmsMenus];
      const fromIndex = list.findIndex((m) => m.id === draggedId);
      const toIndex = list.findIndex((m) => m.id === targetId);
      if (fromIndex === -1 || toIndex === -1) return prev;
      const [moved] = list.splice(fromIndex, 1);
      list.splice(toIndex, 0, moved);
      return { ...prev, cmsMenus: list };
    });
    setDraggedId(null);
    setDragOverId(null);
  };

  const headerPreviewLinks = state.cmsMenus.filter(
    (m) => !m.placement.toLowerCase().includes('footer')
  );

  const runBackendSyncValidation = async () => {
    setValidatingSync(true);
    const payload = {
      companyName: state.companyName,
      footerTagline: state.footerTagline,
      footerLogoDataUrl: state.footerLogoDataUrl,
      globalLanguage: state.globalLanguage,
      sliderConfig: state.sliderConfig,
      cmsCategories: state.cmsCategories,
      cmsMenus: state.cmsMenus,
      posts: state.posts,
      footerSocials: state.footerSocials,
      legalPages: state.legalPages,
      locales: state.locales,
    };
    try {
      const res = await fetch('/api/validate-portal-sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        const data = (await res.json()) as PortalSyncValidationReport;
        setSyncReport(data);
      } else {
        setSyncReport(validatePortalSync(payload));
      }
    } catch {
      setSyncReport(validatePortalSync(payload));
    } finally {
      setValidatingSync(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {cmsValidationError ? (
        <div className="px-4 py-2.5 rounded-lg bg-light-error-container/70 border border-light-error/30 text-light-on-error-container font-body text-body-sm flex items-center justify-between gap-2">
          <span>{cmsValidationError}</span>
          <button
            type="button"
            onClick={() => setCmsValidationError(null)}
            className="text-xs font-label hover:underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}
      {/* 3-Column Bento CMS Management Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
        {/* Categories Management Card */}
        <article className="lg:col-span-4 h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-light-secondary-container/70 text-light-primary flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-folder-tree text-sm" aria-hidden="true" />
                </span>
                <h2 className="font-headline text-title-lg text-light-on-surface">Categories</h2>
              </div>
              <span className="px-2 py-0.5 rounded bg-light-surface-container-high font-label text-label-sm text-light-on-surface-variant tabular-nums whitespace-nowrap shrink-0">
                {state.cmsCategories.length} active
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Primary newsroom desks and URL slugs.
            </p>

            <ul className="flex flex-col gap-2 mt-1">
              {state.cmsCategories.map((cat) => (
                <li
                  key={cat.id}
                  className="flex items-center justify-between px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant/50"
                >
                  <div className="min-w-0">
                    <p className="font-label text-label-md text-light-on-surface truncate">
                      {cat.name}
                    </p>
                    <p className="font-mono text-xs text-light-on-surface-variant truncate tabular-nums">
                      {cat.slug} · {cat.postCount} posts
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCategory(cat.id)}
                    className="text-light-on-surface-variant hover:text-light-error p-1 shrink-0 transition-colors"
                    aria-label={`Remove category ${cat.name}`}
                  >
                    <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
                  </button>
                </li>
              ))}
              {state.cmsCategories.length === 0 && (
                <li className="px-3 py-4 text-center rounded bg-light-surface-container-low/60 font-body text-body-sm text-light-on-surface-variant">
                  No categories configured. Add one below.
                </li>
              )}
            </ul>
          </div>

          <form onSubmit={addCategory} className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant/40">
            <div className="flex gap-2">
              <input
                type="text"
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value)}
                placeholder="New category name..."
                className="flex-1 min-w-0 px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0"
              >
                Add
              </button>
            </div>
            {newCategory.trim() ? (
              <span className="font-mono text-[11px] text-light-on-surface-variant truncate">
                Auto slug: <strong className="text-light-primary">{buildPageSlug(newCategory, 'category')}</strong>
              </span>
            ) : null}
          </form>
        </article>

        {/* Catalogs Management Card */}
        <article className="lg:col-span-4 h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-light-secondary-container/70 text-light-on-secondary-container flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-layer-group text-sm" aria-hidden="true" />
                </span>
                <h2 className="font-headline text-title-lg text-light-on-surface">Catalogs</h2>
              </div>
              <span className="px-2 py-0.5 rounded bg-light-surface-container-high font-label text-label-sm text-light-on-surface-variant tabular-nums whitespace-nowrap shrink-0">
                {state.cmsCatalogs.length} collections
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Curated editorial series &amp; special dossiers.
            </p>

            <ul className="flex flex-col gap-2 mt-1">
              {state.cmsCatalogs.map((cat) => (
                <li
                  key={cat.id}
                  className="flex items-center justify-between px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant/50"
                >
                  <div className="min-w-0">
                    <p className="font-label text-label-md text-light-on-surface truncate">
                      {cat.name}
                    </p>
                    <p className="font-mono text-xs text-light-on-surface-variant truncate tabular-nums">
                      {cat.typeLabel} · {cat.storyCount} stories
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeCatalog(cat.id)}
                    className="text-light-on-surface-variant hover:text-light-error p-1 shrink-0 transition-colors"
                    aria-label={`Remove catalog ${cat.name}`}
                  >
                    <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
                  </button>
                </li>
              ))}
              {state.cmsCatalogs.length === 0 && (
                <li className="px-3 py-4 text-center rounded bg-light-surface-container-low/60 font-body text-body-sm text-light-on-surface-variant">
                  No catalogs configured. Add one below.
                </li>
              )}
            </ul>
          </div>

          <form onSubmit={addCatalog} className="flex gap-2 pt-2 border-t border-light-outline-variant/40">
            <input
              type="text"
              value={newCatalog}
              onChange={(e) => setNewCatalog(e.target.value)}
              placeholder="New catalog title..."
              className="flex-1 min-w-0 px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
            <button
              type="submit"
              className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0"
            >
              Add
            </button>
          </form>
        </article>

        {/* Menus Management Card */}
        <article className="lg:col-span-4 h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="w-8 h-8 rounded-lg bg-light-tertiary-container/15 text-light-tertiary flex items-center justify-center shrink-0">
                  <i className="fa-solid fa-bars-staggered text-sm" aria-hidden="true" />
                </span>
                <h2 className="font-headline text-title-lg text-light-on-surface">Menus</h2>
              </div>
              <span className="px-2 py-0.5 rounded bg-light-surface-container-high font-label text-label-sm text-light-on-surface-variant tabular-nums whitespace-nowrap shrink-0">
                {state.cmsMenus.length} links
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Header &amp; footer navigation placements.
            </p>

            <ul className="flex flex-col gap-2 mt-1">
              {state.cmsMenus.map((menu, index) => {
                const isDragging = draggedId === menu.id;
                const isDragOver = dragOverId === menu.id && draggedId !== menu.id;
                return (
                  <li
                    key={menu.id}
                    draggable
                    onDragStart={(e) => {
                      setDraggedId(menu.id);
                      e.dataTransfer.effectAllowed = 'move';
                    }}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setDragOverId(menu.id);
                    }}
                    onDragLeave={() => {
                      if (dragOverId === menu.id) setDragOverId(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      handleDropOnMenu(menu.id);
                    }}
                    onDragEnd={() => {
                      setDraggedId(null);
                      setDragOverId(null);
                    }}
                    className={`flex items-center justify-between gap-2 px-3 py-2 rounded bg-light-surface-container-low border transition-colors cursor-grab active:cursor-grabbing ${
                      isDragging
                        ? 'opacity-50 border-light-primary'
                        : isDragOver
                        ? 'border-light-primary ring-1 ring-light-primary/40'
                        : 'border-light-outline-variant/50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <i
                        className="fa-solid fa-grip-vertical text-xs text-light-on-surface-variant/60 shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <p className="font-label text-label-md text-light-on-surface truncate">
                          {menu.label}
                        </p>
                        <p className="font-mono text-xs text-light-on-surface-variant truncate">
                          {menu.placement} · {menu.slug}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => moveMenu(index, -1)}
                        disabled={index === 0}
                        className="text-light-on-surface-variant hover:text-light-primary disabled:opacity-30 p-1"
                        aria-label={`Move ${menu.label} up`}
                      >
                        <i className="fa-solid fa-chevron-up text-xs" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMenu(index, 1)}
                        disabled={index === state.cmsMenus.length - 1}
                        className="text-light-on-surface-variant hover:text-light-primary disabled:opacity-30 p-1"
                        aria-label={`Move ${menu.label} down`}
                      >
                        <i className="fa-solid fa-chevron-down text-xs" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeMenu(menu.id)}
                        className="text-light-on-surface-variant hover:text-light-error p-1"
                        aria-label={`Remove menu item ${menu.label}`}
                      >
                        <i className="fa-solid fa-xmark text-xs" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <form onSubmit={addMenu} className="flex flex-col gap-1.5 pt-2 border-t border-light-outline-variant/40">
            <div className="flex gap-2">
              <input
                type="text"
                value={newMenu}
                onChange={(e) => setNewMenu(e.target.value)}
                placeholder="New menu link..."
                className="flex-1 min-w-0 px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded bg-light-primary text-light-on-primary font-label text-label-md hover:bg-light-primary-container transition-colors whitespace-nowrap shrink-0"
              >
                Add
              </button>
            </div>
            {newMenu.trim() ? (
              <span className="font-mono text-[11px] text-light-on-surface-variant truncate">
                Auto slug: <strong className="text-light-primary">{buildPageSlug(newMenu, 'menu')}</strong>
              </span>
            ) : null}
          </form>
        </article>

        {/* Live Public-Site Header & Menus Preview */}
        <article className="lg:col-span-12 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <i className="fa-solid fa-desktop text-sm text-light-primary" aria-hidden="true" />
              <h2 className="font-headline text-title-md text-light-on-surface">
                Live Public-Site Header &amp; Menus Preview
              </h2>
            </div>
            <div className="flex items-center gap-3">
              <span className="font-body text-body-sm text-light-on-surface-variant">
                Top bar shows your live Title Slider; navigation menus sit cleanly below.
              </span>
              <button
                type="button"
                onClick={() => setPublicPreviewOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm hover:bg-light-primary hover:text-light-on-primary transition-colors whitespace-nowrap shrink-0"
              >
                <i className="fa-solid fa-arrow-up-right-from-square text-[11px]" aria-hidden="true" />
                <span>Open Full Site Preview</span>
              </button>
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
            <div className="px-4 py-3 border-b border-gray-100 flex flex-wrap md:flex-nowrap items-center justify-between gap-3">
              <span className="font-title font-bold text-base tracking-tight text-[#D00000] shrink-0">
                {state.companyName || 'NewsPulse Media Group'}
              </span>

              <HeadlineTitleSlider
                config={state.sliderConfig}
                livePosts={livePosts}
                className="flex-1 min-w-[200px]"
              />

              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-gray-200 bg-white text-xs font-medium text-gray-700 shrink-0">
                <i className="fa-solid fa-globe text-[#D00000] text-[11px]" aria-hidden="true" />
                <span>
                  {state.locales.find((l) => l.code === state.globalLanguage)?.name || 'English'}
                </span>
              </span>
            </div>

            <nav
              aria-label="Public Header Preview"
              className="px-4 py-2.5 bg-gray-50/60 flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-xs font-medium text-gray-700"
            >
              <span className="font-bold text-gray-900">Home</span>
              {state.cmsCategories.slice(0, 5).map((cat) => (
                <span key={cat.id}>{cat.name}</span>
              ))}
              {headerPreviewLinks
                .filter(
                  (menu) =>
                    menu.label.toLowerCase() !== 'top headlines' &&
                    !state.cmsCategories.some(
                      (c) => c.name.toLowerCase() === menu.label.toLowerCase()
                    )
                )
                .map((menu) => (
                  <span key={menu.id} className="text-[#D00000] font-semibold">
                    {menu.label}
                  </span>
                ))}
              <span>Blog</span>
              <span>FAQ</span>
            </nav>
          </div>
        </article>

        {/* Backend ↔ Frontend Sync Validator */}
        <article className="lg:col-span-12 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-headline text-title-md text-light-on-surface">
                Backend &harr; Frontend Validation Check
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Verify branding, slider speed &amp; titles, CMS menus, live posts, FOLLOW US social URLs, legal pages, and locales against the server validator.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {syncReport ? (
                <span
                  className={`px-3 py-1 rounded-full font-label text-label-sm ${
                    syncReport.valid
                      ? 'bg-success-container text-on-success-container'
                      : 'bg-light-error-container text-light-on-error-container'
                  }`}
                >
                  {syncReport.valid ? 'Synced' : `${syncReport.failedCount} Issue(s)`} ·{' '}
                  {syncReport.score}%
                </span>
              ) : null}
              <button
                type="button"
                disabled={validatingSync}
                onClick={runBackendSyncValidation}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md disabled:opacity-50 transition-colors whitespace-nowrap"
              >
                <i
                  className={`fa-solid ${validatingSync ? 'fa-spinner fa-spin' : 'fa-shield-check'} text-xs`}
                  aria-hidden="true"
                />
                <span>{validatingSync ? 'Validating...' : 'Validate Frontend Sync'}</span>
              </button>
            </div>
          </div>

          {syncReport ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {syncReport.checks.map((check) => (
                <div
                  key={check.id}
                  className="p-3 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm text-light-on-surface-variant">
                      {check.section}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full font-label text-[11px] uppercase ${
                        check.status === 'pass'
                          ? 'bg-success-container text-on-success-container'
                          : check.status === 'warn'
                          ? 'bg-warning-container text-on-warning-container'
                          : 'bg-light-error-container text-light-on-error-container'
                      }`}
                    >
                      {check.status}
                    </span>
                  </div>
                  <p className="font-label text-label-md text-light-on-surface">{check.title}</p>
                  <p className="font-body text-body-sm text-light-on-surface-variant leading-snug">
                    {check.detail}
                  </p>
                </div>
              ))}
            </div>
          ) : null}
        </article>
      </section>
    </div>
  );
};
