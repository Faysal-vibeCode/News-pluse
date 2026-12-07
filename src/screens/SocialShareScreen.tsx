import React, { useState } from 'react';
import { PublicConfigUrlInput } from '../components/PublicConfigUrlInput';
import { useNewsPulse } from '../context/NewsPulseContext';
import { SocialPageConfig } from '../types/newspulse';
import { normalizePublicConfigUrl, PUBLIC_CONFIG_URL_ERROR } from '../utils/publicConfigUrl';

export const SocialShareScreen: React.FC = () => {
  const { state, setState } = useNewsPulse();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [urlInvalid, setUrlInvalid] = useState(false);
  const updatePageUrl = (id: string, pageUrl: string) => {
    setState((prev) => ({
      ...prev,
      socialPages: prev.socialPages.map((page) => page.id === id ? { ...page, pageUrl } : page),
    }));
  };

  const handleAddSocialPage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const pageUrl = normalizePublicConfigUrl(newUrl);
    if (pageUrl === null) {
      setUrlInvalid(true);
      return;
    }
    const item: SocialPageConfig = {
      id: `social-${Date.now()}`,
      title: newTitle.trim(),
      icon: 'fa-solid fa-share-nodes',
      iconColorClass: 'text-light-primary',
      pageUrl,
    };
    setState((prev) => ({ ...prev, socialPages: [...prev.socialPages, item] }));
    setNewTitle('');
    setNewUrl('');
    setAddModalOpen(false);
    setSavedNotice(`Added "${item.title}" to Social Share Config.`);
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Top Action Bar Card */}
      <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Social Pages
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Save public profile URLs for your distribution channels.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setAddModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container whitespace-nowrap"
          >
            <i className="fa-solid fa-plus" aria-hidden="true" />
            <span>Add Social Page</span>
          </button>
          <button
            type="button"
            onClick={() =>
              setSavedNotice(`Saved ${state.socialPages.length} social distribution channels.`)
            }
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg whitespace-nowrap"
          >
            Save Social Pages
          </button>
        </div>
      </article>

      {savedNotice ? (
        <div className="px-4 py-2.5 rounded-lg bg-success-container text-on-success-container font-label text-label-md flex items-center justify-between">
          <span>{savedNotice}</span>
          <button
            type="button"
            onClick={() => setSavedNotice(null)}
            className="font-label text-label-sm underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* 2x2 Bento Grid of Social Pages */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
        {state.socialPages.map((page) => (
          <article
            key={page.id}
            className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
          >
            <header className="flex items-center justify-between gap-2">
              <span className="font-title text-title-lg text-light-on-surface">
                <i className={`${page.icon} mr-2 ${page.iconColorClass}`} aria-hidden="true" />
                {page.title}
              </span>
              {!page.pageUrl.trim() && (
                <span className="px-2.5 py-1 rounded-full bg-light-surface-container text-light-on-surface-variant font-label text-label-sm">
                  Setup Pending
                </span>
              )}
            </header>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface-variant">
                Page URL
              </span>
              <PublicConfigUrlInput
                value={page.pageUrl}
                onCommit={(url) => updatePageUrl(page.id, url)}
                placeholder="https://instagram.com/newspulse.ai"
              />
            </label>
          </article>
        ))}
      </div>

      {/* Add Social Page Modal */}
      {addModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add Social Page"
          className="fixed inset-0 z-50 bg-light-on-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleAddSocialPage}
            className="bg-light-surface-container-lowest w-full max-w-md rounded-xl border border-light-outline-variant shadow-xl p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Add Social Page
            </h2>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Channel Name</span>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Threads / Bluesky Feed"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Page URL</span>
              <input
                type="url"
                value={newUrl}
                aria-invalid={urlInvalid || undefined}
                aria-describedby={urlInvalid ? 'new-social-page-url-error' : undefined}
                onChange={(e) => {
                  setNewUrl(e.target.value);
                  setUrlInvalid(false);
                }}
                placeholder="https://bsky.app/profile/newspulse.ai"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm"
              />
              {urlInvalid && <span id="new-social-page-url-error" role="alert" className="font-body text-body-sm text-light-error">{PUBLIC_CONFIG_URL_ERROR}</span>}
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Add Page
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};
