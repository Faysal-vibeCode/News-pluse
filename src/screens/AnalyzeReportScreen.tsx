import React, { useState } from 'react';
import { DESK_REPORTS } from '../data/initialData';
import { useNewsPulse } from '../context/NewsPulseContext';
import { fetchGemini } from '../lib/geminiApi';

export const AnalyzeReportScreen: React.FC = () => {
  const { state, setState } = useNewsPulse();
  const [timeframe, setTimeframe] = useState('Last 30 Days');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusNote, setStatusNote] = useState<string | null>(null);

  const totalStories = 1428 + Math.max(0, state.posts.filter((p) => p.status === 'Live').length - 2);

  const handleRunDeepAnalysis = async () => {
    setLoading(true);
    setErrorMsg(null);
    setStatusNote(null);
    try {
      const desksSummary = DESK_REPORTS.map(
        (d) => `${d.desk}: ${d.published} stories, ${d.pageviews} views, ${d.citations} AI citations (${d.trend})`
      ).join('\n');

      const res = await fetchGemini('/api/ai/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ timeframe, totalStories, desksSummary }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to run deep analysis');
      }
      if (Array.isArray(data.findings) && data.findings.length > 0) {
        setState((prev) => ({
          ...prev,
          diagnostics: data.findings.slice(0, 4).map((f: any, i: number) => ({
            id: `diag-ai-${Date.now()}-${i}`,
            categoryLabel: String(f.categoryLabel || 'Editorial Signal'),
            badgeText: String(f.badgeText || 'Updated'),
            badgeVariant: i === 2 ? 'secondary' : 'success',
            title: String(f.title || 'Diagnostic Finding'),
            description: String(f.description || ''),
          })),
        }));
        setStatusNote(`Deep analysis updated for ${timeframe} via Gemini AI.`);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to complete deep analysis.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Top Diagnostic Control Card */}
      <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            AI Diagnostic Synthesis
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Evaluating {totalStories.toLocaleString()} stories across SEO/meta, AEO, GEO, SXO, AIO,
            and Research Room schedules.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <select
            aria-label="Diagnostic Timeframe"
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
            className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface"
          >
            <option>Last 30 Days</option>
            <option>Last 7 Days</option>
            <option>Q4 Snapshot</option>
          </select>
          <button
            type="button"
            disabled={loading}
            onClick={handleRunDeepAnalysis}
            className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            <i className={`fa-solid ${loading ? 'fa-spinner fa-spin' : 'fa-bolt'}`} aria-hidden="true" />
            <span>{loading ? 'Analyzing...' : 'Run Deep Analysis'}</span>
          </button>
        </div>
      </article>

      {errorMsg ? (
        <div className="px-4 py-3 rounded-lg bg-light-error-container text-light-on-error-container border border-light-error/30 font-body text-body-md flex items-center justify-between gap-2">
          <span>{errorMsg}</span>
          <button type="button" onClick={() => setErrorMsg(null)} className="font-label text-label-sm underline">
            Dismiss
          </button>
        </div>
      ) : null}

      {statusNote ? (
        <div className="px-4 py-2.5 rounded-lg bg-success-container text-on-success-container font-label text-label-md">
          {statusNote}
        </div>
      ) : null}

      {/* 2x2 Bento Grid of Diagnostic Findings */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-md">
        {state.diagnostics.map((item) => (
          <article
            key={item.id}
            className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-sm"
          >
            <header className="flex items-center justify-between gap-2">
              <span className="font-label text-label-md text-light-primary">
                {item.categoryLabel}
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm tabular-nums ${
                  item.badgeVariant === 'success'
                    ? 'bg-success-container text-on-success-container'
                    : 'bg-light-secondary-container text-light-on-secondary-container'
                }`}
              >
                {item.badgeText}
              </span>
            </header>
            <h3 className="font-headline text-headline-md text-light-on-surface">{item.title}</h3>
            <p className="font-body text-body-md text-light-on-surface-variant">
              {item.description}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
};
