import React, { useState } from 'react';
import { DESK_REPORTS } from '../data/initialData';
import { useNewsPulse } from '../context/NewsPulseContext';

export const ReportsScreen: React.FC = () => {
  const { navigate } = useNewsPulse();
  const [sortBy, setSortBy] = useState<'pageviews' | 'published' | 'citations'>('pageviews');

  const sortedRows = [...DESK_REPORTS].sort((a, b) => b[sortBy] - a[sortBy]);

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Top 3 KPI Bento Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="block font-label text-label-md text-light-on-surface-variant">
              Total Pageviews
            </span>
            <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
              842K
            </span>
          </div>
          <span className="w-10 h-10 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center">
            <i className="fa-solid fa-eye" aria-hidden="true" />
          </span>
        </article>

        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="block font-label text-label-md text-light-on-surface-variant">
              AI Search Citations
            </span>
            <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
              53.4K
            </span>
          </div>
          <span className="w-10 h-10 rounded-md bg-success-container text-on-success-container inline-flex items-center justify-center">
            <i className="fa-solid fa-wand-magic-sparkles" aria-hidden="true" />
          </span>
        </article>

        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="block font-label text-label-md text-light-on-surface-variant">
              Avg. Read Time
            </span>
            <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
              4m 18s
            </span>
          </div>
          <span className="w-10 h-10 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center">
            <i className="fa-solid fa-clock" aria-hidden="true" />
          </span>
        </article>
      </div>

      {/* Main Desk Performance Table Card */}
      <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div>
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Editorial &amp; Traffic Reports
            </h2>
            <p className="font-body text-body-md text-light-on-surface-variant">
              Last 30 days across all newsroom desks.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <select
              aria-label="Sort desk metrics"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'pageviews' | 'published' | 'citations')}
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface"
            >
              <option value="pageviews">Sort: Pageviews</option>
              <option value="citations">Sort: AI Citations</option>
              <option value="published">Sort: Published</option>
            </select>
            <button
              type="button"
              onClick={() => navigate('analyze-report')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg whitespace-nowrap shrink-0"
            >
              <i className="fa-solid fa-chart-line" aria-hidden="true" />
              <span>Open Analyze Report</span>
            </button>
          </div>
        </header>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-light-outline-variant/60 text-light-on-surface-variant font-label text-label-md">
                <th className="py-3 px-4">Desk / Category</th>
                <th className="py-3 px-4">Published</th>
                <th className="py-3 px-4">Pageviews</th>
                <th className="py-3 px-4">AI Citations</th>
                <th className="py-3 px-4">Trend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant/40 font-body text-body-md">
              {sortedRows.map((row) => (
                <tr key={row.desk} className="hover:bg-light-surface-container-low/50 transition-colors">
                  <td className="py-3.5 px-4 font-title text-title-md text-light-on-surface">
                    {row.desk}
                  </td>
                  <td className="py-3.5 px-4 tabular-nums">{row.published}</td>
                  <td className="py-3.5 px-4 tabular-nums">{row.pageviews.toLocaleString()}</td>
                  <td className="py-3.5 px-4 tabular-nums">{row.citations.toLocaleString()}</td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2.5 py-0.5 rounded-full font-label text-label-sm tabular-nums ${
                        row.positive
                          ? 'bg-success-container text-on-success-container'
                          : 'bg-light-surface-container text-light-on-surface-variant'
                      }`}
                    >
                      {row.trend}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
};
