import React, { useState } from 'react';
import { DEFAULT_BANNER_SRC } from '../data/initialData';
import { useNewsPulse } from '../context/NewsPulseContext';
import { NewsPost } from '../types/newspulse';
import { NewsRoomTabs } from '../components/NewsRoomTabs';
import { buildPostSlug } from '../utils/slugify';

export const AllPostView: React.FC = () => {
  const { state, setState, openPostInEditRoom, setNewsRoomTab } = useNewsPulse();
  const [searchQuery, setSearchQuery] = useState('');
  const [deskFilter, setDeskFilter] = useState('All Desks');
  const [statusFilter, setStatusFilter] = useState('All Statuses');

  const liveAddedCount = Math.max(0, state.posts.filter((p) => p.status === 'Live').length - 2);
  const reviewAddedCount = Math.max(
    0,
    state.posts.filter((p) => p.status === 'In Review').length - 1
  );
  const scheduledAddedCount = Math.max(
    0,
    state.posts.filter((p) => p.status === 'Scheduled').length - 1 + state.researchQueue.length - 3
  );

  const liveCount = 1428 + liveAddedCount;
  const reviewCount = 19 + reviewAddedCount;
  const scheduledCount = state.tomorrowScheduledBaseCount + scheduledAddedCount;
  const totalCount = liveCount + reviewCount + scheduledCount;

  const filteredPosts = state.posts.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !q || p.headline.toLowerCase().includes(q) || p.author.toLowerCase().includes(q);
    const matchesDesk = deskFilter === 'All Desks' || p.desk === deskFilter;
    const matchesStatus = statusFilter === 'All Statuses' || p.status === statusFilter;
    return matchesQuery && matchesDesk && matchesStatus;
  });

  const handleAddNewPost = () => {
    const newId = `post-${Date.now()}`;
    const newPost: NewsPost = {
      id: newId,
      draftNumber: `Draft #${411 + state.posts.length}`,
      headline: 'Untitled Breaking Story',
      body: 'Write or paste reporting notes here, or use Research Gate to verify claims across multiple outlets.',
      newsType: 'Breaking News',
      desk: 'Technology & AI',
      author: 'Elena Vance',
      timestampLabel: 'Just now',
      views: 0,
      status: 'In Review',
      slug: buildPostSlug(`Untitled Breaking Story ${411 + state.posts.length}`, 'Tech & AI'),
      category: 'Tech & AI',
      catalog: 'Top Breaking',
      tags: '#NewsPulse',
      metaTitle: 'Untitled Breaking Story',
      metaDescription: 'Editorial draft in preparation.',
      bannerSrc: DEFAULT_BANNER_SRC,
      bannerLabel: 'Default Banner',
      tone: 'Objective',
      factCheckConfidence: 90,
      factCheckNote: 'Awaiting source verification.',
    };
    setState((prev) => ({
      ...prev,
      posts: [newPost, ...prev.posts],
      activeDraftId: newId,
    }));
    setNewsRoomTab('edit-room');
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <NewsRoomTabs
        rightSlot={
          <span className="px-3 py-1 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm tabular-nums">
            {totalCount.toLocaleString()} Total Stories
          </span>
        }
      />

      {/* Top 3 KPI Bento Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="block font-label text-label-md text-light-on-surface-variant">
              Published Live
            </span>
            <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {liveCount.toLocaleString()}
            </span>
          </div>
          <span className="w-10 h-10 rounded-md bg-success-container text-on-success-container inline-flex items-center justify-center">
            <i className="fa-solid fa-circle-check" aria-hidden="true" />
          </span>
        </article>

        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="block font-label text-label-md text-light-on-surface-variant">
              In Editorial Review
            </span>
            <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {reviewCount}
            </span>
          </div>
          <span className="w-10 h-10 rounded-md bg-warning-container text-on-warning-container inline-flex items-center justify-center">
            <i className="fa-solid fa-pen-nib" aria-hidden="true" />
          </span>
        </article>

        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="block font-label text-label-md text-light-on-surface-variant">
              Next-Day Scheduled
            </span>
            <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {scheduledCount}
            </span>
          </div>
          <span className="w-10 h-10 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center">
            <i className="fa-solid fa-calendar-check" aria-hidden="true" />
          </span>
        </article>
      </div>

      {/* All Post Archive Bento Card */}
      <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search stories by headline or author..."
            className="w-full sm:w-80 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
          />
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select
              aria-label="Filter by Desk"
              value={deskFilter}
              onChange={(e) => setDeskFilter(e.target.value)}
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface"
            >
              <option>All Desks</option>
              <option>Technology &amp; AI</option>
              <option>World &amp; Policy</option>
              <option>Markets &amp; Finance</option>
            </select>
            <select
              aria-label="Filter by Status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface"
            >
              <option>All Statuses</option>
              <option>Live</option>
              <option>In Review</option>
              <option>Scheduled</option>
            </select>
            <button
              type="button"
              onClick={handleAddNewPost}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md whitespace-nowrap"
            >
              <i className="fa-solid fa-plus" aria-hidden="true" />
              <span>Add Post</span>
            </button>
          </div>
        </header>

        <div className="divide-y divide-light-outline-variant/40">
          {filteredPosts.length === 0 ? (
            <p className="py-6 text-center font-body text-body-md text-light-on-surface-variant">
              No stories match your current search or filters.
            </p>
          ) : (
            filteredPosts.map((post) => (
              <div
                key={post.id}
                className="py-3.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-title-md text-light-on-surface">
                    {post.headline}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    {post.desk} · {post.author} · {post.timestampLabel}
                    {post.views > 0 ? ` · ${post.views.toLocaleString()} views` : ''}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                      post.status === 'Live'
                        ? 'bg-success-container text-on-success-container'
                        : post.status === 'In Review'
                        ? 'bg-warning-container text-on-warning-container'
                        : 'bg-light-secondary-container text-light-on-secondary-container'
                    }`}
                  >
                    {post.status}
                  </span>
                  {post.status === 'Scheduled' ? (
                    <button
                      type="button"
                      onClick={() => setNewsRoomTab('research-room')}
                      className="px-3 py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary hover:text-light-primary"
                    >
                      Queue
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => openPostInEditRoom(post.id)}
                      className="px-3 py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary hover:text-light-primary"
                    >
                      Edit
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </article>
    </div>
  );
};
