import React, { useState } from 'react';
import { useNewsPulse } from '../context/NewsPulseContext';
import { SocialPageConfig } from '../types/newspulse';

export const SocialShareScreen: React.FC = () => {
  const { state, setState } = useNewsPulse();
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [newKey, setNewKey] = useState('');

  const updatePage = (id: string, patch: Partial<SocialPageConfig>) => {
    setState((prev) => ({
      ...prev,
      socialPages: prev.socialPages.map((p) => {
        if (p.id !== id) return p;
        const merged = { ...p, ...patch };
        merged.status =
          merged.pageUrl.trim() && merged.apiKey.trim() ? 'API Active' : 'Setup Pending';
        return merged;
      }),
    }));
  };

  const handleAddSocialPage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const item: SocialPageConfig = {
      id: `social-${Date.now()}`,
      title: newTitle.trim(),
      icon: 'fa-solid fa-share-nodes',
      iconColorClass: 'text-light-primary',
      status: newUrl.trim() && newKey.trim() ? 'API Active' : 'Setup Pending',
      pageUrl: newUrl.trim(),
      apiKey: newKey.trim(),
    };
    setState((prev) => ({ ...prev, socialPages: [...prev.socialPages, item] }));
    setNewTitle('');
    setNewUrl('');
    setNewKey('');
    setAddModalOpen(false);
    setSavedNotice(`Added "${item.title}" to Social Share Config.`);
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Top Action Bar Card */}
      <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Connected Social Pages
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Add each channel&apos;s Page URL and API key for one-click story distribution.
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
        {state.socialPages.map((page) => {
          const isRevealed = Boolean(revealedIds[page.id]);
          return (
            <article
              key={page.id}
              className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
            >
              <header className="flex items-center justify-between gap-2">
                <span className="font-title text-title-lg text-light-on-surface">
                  <i className={`${page.icon} mr-2 ${page.iconColorClass}`} aria-hidden="true" />
                  {page.title}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                      page.status === 'API Active'
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-light-surface-container text-light-on-surface-variant'
                    }`}
                  >
                    {page.status}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setRevealedIds((prev) => ({ ...prev, [page.id]: !prev[page.id] }))
                    }
                    className="px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface"
                  >
                    {isRevealed ? 'Lock' : 'Edit'}
                  </button>
                </div>
              </header>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  Page URL
                </span>
                <input
                  type="url"
                  value={page.pageUrl}
                  onChange={(e) => updatePage(page.id, { pageUrl: e.target.value })}
                  placeholder="https://instagram.com/newspulse.ai"
                  className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-light-on-surface-variant">
                  API Key
                </span>
                <input
                  type={isRevealed ? 'text' : 'password'}
                  value={page.apiKey}
                  onChange={(e) => updatePage(page.id, { apiKey: e.target.value })}
                  placeholder="Paste API token"
                  className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
                />
              </label>
            </article>
          );
        })}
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
                onChange={(e) => setNewUrl(e.target.value)}
                placeholder="https://bsky.app/profile/newspulse.ai"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">API Key</span>
              <input
                type="text"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="Paste API key or token"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm"
              />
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
