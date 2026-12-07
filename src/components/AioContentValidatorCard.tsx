import React, { useEffect, useMemo, useState } from 'react';
import { fetchGemini } from '../lib/geminiApi';
import {
  AioValidationReport,
  autoCleanAiPatterns,
  validateAioArticle,
} from '../services/aioValidator';

interface AioContentValidatorCardProps {
  headline: string;
  body: string;
  tone?: string;
  newsType?: string;
  companyName?: string;
  title?: string;
  subtitle?: string;
  headerRightSlot?: React.ReactNode;
  onApplyCleanedContent?: (nextHeadline: string, nextBody: string, notice: string) => void;
}

export const AioContentValidatorCard: React.FC<AioContentValidatorCardProps> = ({
  headline,
  body,
  tone = 'Objective',
  newsType = 'Breaking News',
  companyName = 'NewsPulse Media Group',
  title = 'AIO Content Validation Service',
  subtitle = 'Audits generated articles against common AI model patterns, Flesch human-readability, and brand alignment.',
  headerRightSlot,
  onApplyCleanedContent,
}) => {
  const liveReport = useMemo(
    () => validateAioArticle({ headline, body, tone, newsType, companyName }),
    [headline, body, tone, newsType, companyName]
  );

  const [serverReport, setServerReport] = useState<AioValidationReport | null>(null);
  const [validating, setValidating] = useState(false);
  const [humanizing, setHumanizing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Clear stale server report when draft changes so live scores stay exact
  useEffect(() => {
    setServerReport(null);
  }, [headline, body, tone, newsType, companyName]);

  const report = serverReport || liveReport;

  const handleRunServerValidation = async () => {
    setValidating(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetch('/api/ai/validate-aio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ headline, body, tone, newsType, companyName }),
      });
      const data = (await res.json()) as AioValidationReport & { error?: string };
      if (!res.ok) throw new Error(data.error || 'Validation service error');
      setServerReport(data);
      setNotice(
        `Server AIO audit verified at ${data.validatedAt} — Status: ${data.status} (${data.overallScore}/100).`
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AIO Validation Service.');
    } finally {
      setValidating(false);
    }
  };

  const handleAutoCleanPatterns = () => {
    if (!onApplyCleanedContent) return;
    setErrorMsg(null);
    const cleanedHeadline = autoCleanAiPatterns(headline);
    const cleanedBody = autoCleanAiPatterns(body);
    const total = cleanedHeadline.replacements + cleanedBody.replacements;
    if (total === 0) {
      setNotice('No auto-replaceable AI cliché phrases found — review cadence or sourcing suggestions below.');
      return;
    }
    onApplyCleanedContent(
      cleanedHeadline.cleanedText,
      cleanedBody.cleanedText,
      `Cleaned ${total} AI cliché pattern${total > 1 ? 's' : ''} for human readability.`
    );
    setNotice(`Replaced ${total} flagged AI cliché pattern${total > 1 ? 's' : ''} in the article draft.`);
  };

  const handleHumanizeRewrite = async () => {
    if (!onApplyCleanedContent) return;
    setHumanizing(true);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res = await fetchGemini('/api/ai/humanize-aio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          headline,
          body,
          tone,
          companyName,
          flaggedPhrases: report.flaggedPatterns.map((p) => p.phrase),
        }),
      });
      const data = (await res.json()) as {
        headline?: string;
        body?: string;
        report?: AioValidationReport;
        error?: string;
      };
      if (!res.ok) throw new Error(data.error || 'AI humanize rewrite failed');
      if (data.body) {
        onApplyCleanedContent(
          data.headline || headline,
          data.body,
          'Article rewritten for natural human cadence & AIO alignment.'
        );
      }
      if (data.report) setServerReport(data.report);
      setNotice('Rewritten for natural human cadence while preserving verified facts.');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'AI humanize rewrite unavailable.');
    } finally {
      setHumanizing(false);
    }
  };

  const statusBadgeClass =
    report.status === 'Approved'
      ? 'bg-success-container text-on-success-container'
      : report.status === 'Needs Revision'
      ? 'bg-warning-container text-on-warning-container'
      : 'bg-light-error-container text-light-on-error-container';

  const riskBadgeClass =
    report.aiPatternRisk === 'Low'
      ? 'bg-success-container text-on-success-container'
      : report.aiPatternRisk === 'Moderate'
      ? 'bg-warning-container text-on-warning-container'
      : 'bg-light-error-container text-light-on-error-container';

  return (
    <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
      {/* Header */}
      <header className="flex flex-wrap items-start justify-between gap-gutter-sm pb-gutter-sm border-b border-light-outline-variant/40">
        <div className="flex items-start gap-3 min-w-0">
          <span className="w-9 h-9 rounded-md bg-light-secondary-container text-light-primary inline-flex items-center justify-center shrink-0">
            <i className="fa-solid fa-user-check text-sm" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-headline text-headline-md text-light-on-surface">{title}</h2>
              <span
                className={`px-2.5 py-0.5 rounded-full font-label text-label-sm tabular-nums whitespace-nowrap ${statusBadgeClass}`}
              >
                {report.status} · {report.overallScore}/100
              </span>
              {serverReport && (
                <span className="px-2 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant/60 font-mono text-[11px] text-light-on-surface-variant whitespace-nowrap">
                  Service Verified
                </span>
              )}
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">{subtitle}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {headerRightSlot}
          <button
            type="button"
            disabled={validating}
            onClick={() => void handleRunServerValidation()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <i
              className={`fa-solid ${validating ? 'fa-spinner fa-spin' : 'fa-shield-halved'} text-xs`}
              aria-hidden="true"
            />
            <span>{validating ? 'Auditing...' : 'Validate AIO Content'}</span>
          </button>

          {onApplyCleanedContent && report.flaggedPatterns.length > 0 && (
            <button
              type="button"
              onClick={handleAutoCleanPatterns}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-light-secondary-container text-light-on-secondary-container hover:bg-light-primary hover:text-light-on-primary font-label text-label-sm transition-colors whitespace-nowrap shrink-0"
            >
              <i className="fa-solid fa-broom text-xs" aria-hidden="true" />
              <span>Auto-Clean Clichés</span>
            </button>
          )}

          {onApplyCleanedContent && (
            <button
              type="button"
              disabled={humanizing}
              onClick={() => void handleHumanizeRewrite()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant hover:border-light-primary hover:text-light-primary font-label text-label-sm text-light-on-surface transition-colors whitespace-nowrap shrink-0 disabled:opacity-60"
            >
              <i
                className={`fa-solid ${
                  humanizing ? 'fa-spinner fa-spin' : 'fa-wand-magic-sparkles'
                } text-xs`}
                aria-hidden="true"
              />
              <span>{humanizing ? 'Rewriting...' : 'AI Humanize'}</span>
            </button>
          )}
        </div>
      </header>

      {/* Inline Feedback */}
      {notice && (
        <div className="px-3.5 py-2 rounded-md bg-success-container/70 text-on-success-container font-body text-body-sm flex items-center justify-between gap-2">
          <span>
            <i className="fa-solid fa-circle-check mr-2" aria-hidden="true" />
            {notice}
          </span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-label text-label-sm underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="px-3.5 py-2 rounded-md bg-light-error-container/70 text-light-on-error-container font-body text-body-sm flex items-center justify-between gap-2">
          <span>
            <i className="fa-solid fa-triangle-exclamation mr-2" aria-hidden="true" />
            {errorMsg}
          </span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="font-label text-label-sm underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 4 Core KPI Meters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-gutter-sm">
        <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Human Readability
            </span>
            <span className="font-mono text-mono-sm font-bold text-light-on-surface tabular-nums">
              {report.humanReadabilityScore}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-light-surface-container-high overflow-hidden">
            <div
              className={`h-full rounded-full ${
                report.humanReadabilityScore >= 80
                  ? 'bg-success'
                  : report.humanReadabilityScore >= 60
                  ? 'bg-warning'
                  : 'bg-light-error'
              }`}
              style={{ width: `${report.humanReadabilityScore}%` }}
            />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            Flesch {report.metrics.fleschReadingEase} · {report.metrics.avgWordsPerSentence} w/sent
          </span>
        </div>

        <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              Brand Alignment
            </span>
            <span className="font-mono text-mono-sm font-bold text-light-on-surface tabular-nums">
              {report.brandAlignmentScore}%
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-light-surface-container-high overflow-hidden">
            <div
              className={`h-full rounded-full ${
                report.brandAlignmentScore >= 80
                  ? 'bg-success'
                  : report.brandAlignmentScore >= 60
                  ? 'bg-warning'
                  : 'bg-light-error'
              }`}
              style={{ width: `${report.brandAlignmentScore}%` }}
            />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant truncate">
            {tone} tone · {report.metrics.attributionSignalCount} citation signal
            {report.metrics.attributionSignalCount === 1 ? '' : 's'}
          </span>
        </div>

        <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              AI Pattern Risk
            </span>
            <span className={`px-2 py-0.5 rounded-full font-label text-label-sm ${riskBadgeClass}`}>
              {report.aiPatternRisk}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-light-surface-container-high overflow-hidden">
            <div
              className={`h-full rounded-full ${
                report.aiAuthenticityScore >= 82
                  ? 'bg-success'
                  : report.aiAuthenticityScore >= 60
                  ? 'bg-warning'
                  : 'bg-light-error'
              }`}
              style={{ width: `${report.aiAuthenticityScore}%` }}
            />
          </div>
          <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
            {report.metrics.aiPatternHits} cliché hit{report.metrics.aiPatternHits === 1 ? '' : 's'} ·
            SD {report.metrics.sentenceLengthStdDev}
          </span>
        </div>

        <div className="p-3.5 rounded-lg bg-light-surface-container-low border border-light-outline-variant/50 flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-1">
            <span className="font-label text-label-sm text-light-on-surface-variant">
              AIO Evidence Density
            </span>
            <span className="font-mono text-mono-sm font-bold text-light-primary tabular-nums">
              {report.metrics.numericFactCount} facts
            </span>
          </div>
          <span className="font-title text-title-md text-light-on-surface tabular-nums">
            {report.metrics.wordCount} words · {report.metrics.sentenceCount} sentences
          </span>
          <span className="font-body text-body-sm text-light-on-surface-variant truncate">
            {report.metrics.readabilityBand}
          </span>
        </div>
      </div>

      {/* Flagged AI Model Patterns (if any) */}
      {report.flaggedPatterns.length > 0 ? (
        <div className="p-3.5 rounded-lg bg-warning-container/35 border border-warning/30 flex flex-col gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-label text-label-md text-on-warning-container">
              <i className="fa-solid fa-robot mr-2" aria-hidden="true" />
              Detected Common AI Model Patterns ({report.metrics.aiPatternHits})
            </span>
            <span className="font-body text-body-sm text-on-warning-container">
              Replace synthetic phrasing to maximize human trust &amp; AIO citations
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {report.flaggedPatterns.map((match) => (
              <div
                key={match.id}
                className="px-3 py-2 rounded bg-light-surface-container-lowest border border-warning/30 flex flex-col gap-0.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-mono-sm text-light-on-surface font-medium">
                    &ldquo;{match.phrase}&rdquo;
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-warning-container text-on-warning-container font-label text-label-sm tabular-nums shrink-0">
                    {match.category} · ×{match.count}
                  </span>
                </div>
                <span className="font-body text-body-sm text-light-on-surface-variant">
                  {match.suggestion}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="px-3.5 py-2.5 rounded-lg bg-success-container/45 border border-success/25 flex items-center gap-2 font-body text-body-sm text-on-success-container">
          <i className="fa-solid fa-check-circle shrink-0" aria-hidden="true" />
          <span>
            No common AI boilerplate phrases or formulaic clichés detected in this article.
          </span>
        </div>
      )}

      {/* Detailed Check Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-sm">
        {report.checks.map((chk) => (
          <div
            key={chk.id}
            className="p-3 rounded-lg bg-light-surface-container-low/70 border border-light-outline-variant/50 flex flex-col gap-1"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex flex-col min-w-0">
                <span className="font-mono text-[10px] uppercase tracking-wider text-light-on-surface-variant">
                  {chk.group}
                </span>
                <span className="font-label text-label-md text-light-on-surface truncate">
                  {chk.label}
                </span>
              </div>
              <span
                className={`px-2 py-0.5 rounded-full font-label text-label-sm uppercase shrink-0 ${
                  chk.status === 'pass'
                    ? 'bg-success-container text-on-success-container'
                    : chk.status === 'warn'
                    ? 'bg-warning-container text-on-warning-container'
                    : 'bg-light-error-container text-light-on-error-container'
                }`}
              >
                {chk.status === 'pass' ? 'Pass' : chk.status === 'warn' ? 'Review' : 'Flagged'}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">{chk.detail}</p>
          </div>
        ))}
      </div>
    </article>
  );
};
