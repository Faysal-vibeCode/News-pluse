import React, { useState } from 'react';
import { useNewsPulse } from '../context/NewsPulseContext';
import { ResearchQueueItem } from '../types/newspulse';
import { NewsRoomTabs } from '../components/NewsRoomTabs';
import { ResearchChatPanel } from '../components/ResearchChatPanel';

export const ResearchRoomView: React.FC = () => {
  const { state, setState, openTopicInEditRoom } = useNewsPulse();
  const [topic, setTopic] = useState('');
  const [sourceUrls, setSourceUrls] = useState(
    'https://digital-strategy.ec.europa.eu/en/policies/regulatory-framework-ai'
  );
  const [desk, setDesk] = useState('World & Policy');
  const [time, setTime] = useState('06:00');
  const [chatPromptSeed, setChatPromptSeed] = useState<string | null>(null);

  const scheduledCount =
    state.tomorrowScheduledBaseCount + Math.max(0, state.researchQueue.length - 3);
  const verifiedCount = Math.min(scheduledCount, 9 + Math.max(0, state.researchQueue.length - 3));

  const formatTimeLabel = (val: string) => {
    const [hStr, mStr] = val.split(':');
    const h = Number(hStr);
    if (Number.isNaN(h)) return val;
    const ampm = h >= 12 ? 'PM' : 'AM';
    const hour12 = ((h + 11) % 12) + 1;
    return `${String(hour12).padStart(2, '0')}:${mStr || '00'} ${ampm}`;
  };

  const handleScheduleTomorrow = () => {
    const cleanTopic = topic.trim() || 'EU AI Act Enforcement Milestones for Q1';
    const newItem: ResearchQueueItem = {
      id: `rq-${Date.now()}`,
      timeLabel: formatTimeLabel(time),
      topic: cleanTopic,
      desk,
      sourcesText: `${desk} · 3 sources queued · Verifying`,
      sourceUrls,
      status: 'Queued',
    };
    setState((prev) => ({
      ...prev,
      researchQueue: [newItem, ...prev.researchQueue],
    }));
    setTopic('');
  };

  const handleAskAboutQueuedStory = (item: ResearchQueueItem) => {
    setChatPromptSeed(
      `Investigate tomorrow's ${item.desk} brief: "${item.topic}". List the top 3 verification checks, primary sources to cite, and key interview questions.`
    );
    document.getElementById('research-ai-chatbot')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      <NewsRoomTabs
        rightSlot={
          <div className="flex flex-wrap items-center gap-gutter-sm">
            <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant/60 font-label text-label-sm text-light-on-surface-variant">
              <span className="w-2 h-2 rounded-full bg-success" />
              <span>
                AI Engine: <strong className="text-light-primary">{state.activeAIProvider}</strong>
              </span>
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
              <i className="fa-regular fa-calendar" aria-hidden="true" />
              <span>Target Date: Dec 7, 2026</span>
            </span>
          </div>
        }
      />

      {/* Top 3 Summary Bento Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Tomorrow&apos;s Scheduled
            </span>
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {scheduledCount} Stories
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Queued across 4 editorial desks
            </span>
          </div>
          <span className="w-11 h-11 rounded-lg bg-light-secondary-container/80 text-light-primary inline-flex items-center justify-center shrink-0">
            <i className="fa-solid fa-calendar-check" aria-hidden="true" />
          </span>
        </article>

        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              First Morning Drop
            </span>
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              06:00 AM
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Automated dispatch enabled
            </span>
          </div>
          <span className="w-11 h-11 rounded-lg bg-light-secondary-container/80 text-light-primary inline-flex items-center justify-center shrink-0">
            <i className="fa-solid fa-clock" aria-hidden="true" />
          </span>
        </article>

        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex items-center justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-md text-light-on-surface-variant">
              Sources Verified
            </span>
            <span className="font-headline text-headline-lg text-light-on-surface tabular-nums">
              {verifiedCount} / {scheduledCount}
            </span>
            <span className="font-body text-body-sm text-on-success-container">
              Multi-source authenticity active
            </span>
          </div>
          <span className="w-11 h-11 rounded-lg bg-success-container text-on-success-container inline-flex items-center justify-center shrink-0">
            <i className="fa-solid fa-shield-halved" aria-hidden="true" />
          </span>
        </article>
      </div>

      {/* Main Bento Split: Left Brief Composer, Right Editorial Timeline Queue */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
        <article className="lg:col-span-5 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header className="flex items-start justify-between gap-2 pb-gutter-sm border-b border-light-outline-variant/40">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Plan Tomorrow&apos;s Post
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Create a verified research brief for next-day publishing.
              </p>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-light-surface-container-low border border-light-outline-variant/60 font-label text-label-sm text-light-on-surface-variant shrink-0">
              Brief #{scheduledCount + 1}
            </span>
          </header>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Story Topic / Research Angle
            </span>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g. EU AI Act Enforcement Milestones for Q1"
              className="px-3.5 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>

          <label className="flex flex-col gap-1.5">
            <span className="font-label text-label-md text-light-on-surface">
              Primary Source URLs
            </span>
            <textarea
              rows={3}
              value={sourceUrls}
              onChange={(e) => setSourceUrls(e.target.value)}
              placeholder="Paste reference links or briefing notes..."
              className="px-3.5 py-2.5 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Desk</span>
              <select
                value={desk}
                onChange={(e) => setDesk(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <option>World &amp; Policy</option>
                <option>Tech &amp; AI</option>
                <option>Markets</option>
              </select>
            </label>
            <label className="flex flex-col gap-1.5">
              <span className="font-label text-label-md text-light-on-surface">Tomorrow Time</span>
              <input
                type="time"
                value={time}
                onChange={(e) => setTime(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
              />
            </label>
          </div>

          <div className="px-3 py-2 rounded-md bg-light-surface-container-low border border-light-outline-variant/50 flex items-center justify-between gap-2">
            <span className="font-body text-body-sm text-light-on-surface-variant">
              Auto-check authenticity across 3+ outlets
            </span>
            <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
              On
            </span>
          </div>

          <button
            type="button"
            onClick={handleScheduleTomorrow}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg transition-colors duration-state-change"
          >
            <i className="fa-solid fa-calendar-plus" aria-hidden="true" />
            <span>Schedule Tomorrow&apos;s Post</span>
          </button>
        </article>

        <article className="lg:col-span-7 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-2 pb-gutter-sm border-b border-light-outline-variant/40">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Tomorrow&apos;s Scheduled Queue
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Dec 7 dispatch timeline · verified sources ready for morning drop.
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
              <span className="w-1.5 h-1.5 rounded-full bg-success" />
              <span>Auto-Publish Enabled</span>
            </span>
          </header>

          <div className="flex flex-col gap-3">
            {state.researchQueue.map((item) => (
              <div
                key={item.id}
                className="p-gutter-md rounded-lg bg-light-surface-container-low/80 border border-light-outline-variant/50 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <span className="px-2.5 py-1 rounded-md bg-light-surface-container-lowest border border-light-outline-variant/60 font-mono text-mono-sm text-light-primary shrink-0 tabular-nums">
                    {item.timeLabel}
                  </span>
                  <div className="flex flex-col gap-0.5 min-w-0">
                    <span className="font-title text-title-md text-light-on-surface">
                      {item.topic}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                      {item.desk} · {item.sourcesText}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                      item.status === 'Ready'
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {item.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAskAboutQueuedStory(item)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-secondary-container/70 text-light-on-secondary-container hover:bg-light-primary hover:text-light-on-primary font-label text-label-sm transition-colors whitespace-nowrap"
                    title="Research this story with the AI Assistant"
                  >
                    <i className="fa-solid fa-comments text-[11px]" aria-hidden="true" />
                    <span>Ask AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openTopicInEditRoom(item.topic, item.desk)}
                    className="px-3 py-1 rounded bg-light-surface-container-lowest border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary hover:text-light-primary transition-colors"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </article>
      </div>

      {/* Multi-Turn Editorial Research Assistant (Gemini Chatbot) */}
      <ResearchChatPanel
        currentTopic={topic}
        currentDesk={desk}
        currentSourceUrls={sourceUrls}
        queuedTopics={state.researchQueue.map((q) => `${q.timeLabel} [${q.desk}] ${q.topic}`)}
        externalPrompt={chatPromptSeed}
        onExternalPromptConsumed={() => setChatPromptSeed(null)}
        onApplyToBrief={(headline) => setTopic(headline)}
        onOpenInEditRoom={(headline, targetDesk) => openTopicInEditRoom(headline, targetDesk)}
      />
    </div>
  );
};

