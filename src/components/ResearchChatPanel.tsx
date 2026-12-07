import React, { useEffect, useRef, useState } from 'react';
import { fetchGemini } from '../lib/geminiApi';
import { useNewsPulse } from '../context/NewsPulseContext';

export type ResearchChatRoleKey = 'analyst' | 'verifier' | 'strategist' | 'wire';
export type ResearchChatModelId =
  | 'gemini-4-hydrogen'
  | 'gemini-4-neon'
  | 'gemini-4-carbon'
  | 'gemini-3.1-flash-lite';

export interface ResearchChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  timestamp: string;
  modelLabel?: string;
  roleLabel?: string;
}

interface ResearchChatPanelProps {
  currentTopic: string;
  currentDesk: string;
  currentSourceUrls: string;
  queuedTopics: string[];
  externalPrompt?: string | null;
  onExternalPromptConsumed?: () => void;
  onApplyToBrief: (headline: string) => void;
  onOpenInEditRoom: (headline: string, desk?: string) => void;
}

const STORAGE_KEY = 'newspulse_research_chat_v2';

const ROLE_OPTIONS: Array<{
  key: ResearchChatRoleKey;
  label: string;
  shortDesc: string;
  icon: string;
}> = [
  {
    key: 'analyst',
    label: 'Investigative Analyst',
    shortDesc: 'Angles, stakeholders & brief structure',
    icon: 'fa-solid fa-magnifying-glass-chart',
  },
  {
    key: 'verifier',
    label: 'Fact & Source Verifier',
    shortDesc: 'Claim audits & primary record checks',
    icon: 'fa-solid fa-shield-halved',
  },
  {
    key: 'strategist',
    label: 'Policy & Data Strategist',
    shortDesc: 'Regulation, macro data & interview Qs',
    icon: 'fa-solid fa-scale-balanced',
  },
  {
    key: 'wire',
    label: 'Rapid Wire Desk',
    shortDesc: 'Fast summaries & breaking headlines',
    icon: 'fa-solid fa-bolt',
  },
];

const MODEL_OPTIONS: Array<{
  id: ResearchChatModelId;
  label: string;
  tierNote: string;
}> = [
  {
    id: 'gemini-4-hydrogen',
    label: 'General · Hydrogen',
    tierNote: 'Balanced research & drafting',
  },
  {
    id: 'gemini-4-neon',
    label: 'Complex · Neon',
    tierNote: 'Complex interactive synthesis',
  },
  {
    id: 'gemini-4-carbon',
    label: 'Deep Reasoning · Carbon',
    tierNote: 'Deep investigative reasoning',
  },
  {
    id: 'gemini-3.1-flash-lite',
    label: 'Fast · Flash-Lite',
    tierNote: 'Ultra-fast checks & bullets',
  },
];

const STARTER_PROMPTS = [
  'Break down the strongest investigative angles for our current draft brief and list 3 primary sources to verify.',
  'Draft 5 sharp interview questions for industry and regulatory stakeholders on tomorrow’s lead story.',
  'Audit our scheduled queue for tomorrow and flag any coverage gaps across World, Tech, and Markets.',
  'Give me a 3-bullet rapid wire backgrounder and 3 crisp headline options for tomorrow’s morning drop.',
];

function formatClock(): string {
  return new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function loadMessages(storageKey: string | null): ResearchChatMessage[] {
  if (!storageKey) return [];
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function extractFirstHeadline(text: string): string {
  const lines = text
    .split('\n')
    .map((l) => l.replace(/^[\s#*\-•\d.]+/, '').trim())
    .filter((l) => l.length >= 12);
  const candidate = lines[0] || text.trim();
  return candidate.slice(0, 120);
}

export const ResearchChatPanel: React.FC<ResearchChatPanelProps> = ({
  currentTopic,
  currentDesk,
  currentSourceUrls,
  queuedTopics,
  externalPrompt,
  onExternalPromptConsumed,
  onApplyToBrief,
  onOpenInEditRoom,
}) => {
  const { storageScope } = useNewsPulse();
  const storageKey = storageScope ? `${STORAGE_KEY}:${storageScope}` : null;
  const [messages, setMessages] = useState<ResearchChatMessage[]>(() => loadMessages(storageKey));
  const [input, setInput] = useState('');
  const [roleKey, setRoleKey] = useState<ResearchChatRoleKey>('analyst');
  const [modelId, setModelId] = useState<ResearchChatModelId>('gemini-4-hydrogen');
  const [includeRoomContext, setIncludeRoomContext] = useState(true);
  const [isStreaming, setIsStreaming] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    if (!storageKey) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify(messages.slice(-40)));
    } catch {
      // ignore quota errors
    }
  }, [messages, storageKey]);

  useEffect(() => () => abortRef.current?.abort(), []);

  useEffect(() => {
    threadEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages, isStreaming]);

  useEffect(() => {
    if (externalPrompt && externalPrompt.trim()) {
      setInput(externalPrompt);
      onExternalPromptConsumed?.();
      window.setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [externalPrompt, onExternalPromptConsumed]);

  const activeRole = ROLE_OPTIONS.find((r) => r.key === roleKey) || ROLE_OPTIONS[0];
  const activeModel = MODEL_OPTIONS.find((m) => m.id === modelId) || MODEL_OPTIONS[0];

  const handleStopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  };

  const sendMessage = async (overrideText?: string) => {
    const promptText = (overrideText ?? input).trim();
    if (!promptText || isStreaming) return;

    setErrorMsg(null);
    if (!overrideText) setInput('');

    const historySnapshot = messages
      .filter((m) => m.text.trim().length > 0)
      .slice(-24)
      .map((m) => ({ role: m.role, text: m.text.slice(0, 20_000) }));

    const userMsg: ResearchChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text: promptText,
      timestamp: formatClock(),
    };

    const assistantId = `m-${Date.now() + 1}`;
    const placeholderAssistant: ResearchChatMessage = {
      id: assistantId,
      role: 'model',
      text: '',
      timestamp: formatClock(),
      modelLabel: activeModel.label,
      roleLabel: activeRole.label,
    };

    setMessages((prev) => [...prev, userMsg, placeholderAssistant]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetchGemini('/api/ai/research-chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          message: promptText,
          history: historySnapshot,
          model: modelId,
          roleKey,
          roomContext: includeRoomContext
            ? {
                topic: currentTopic.slice(0, 500),
                desk: currentDesk.slice(0, 80),
                sourceUrls: currentSourceUrls.slice(0, 6000),
                queuedTopics: queuedTopics.slice(0, 8).map((topic) => topic.slice(0, 500)),
              }
            : undefined,
        }),
      });

      if (!response.ok) {
        let serverError = `Request failed (${response.status})`;
        try {
          const errJson = (await response.json()) as { error?: string };
          if (errJson.error) serverError = errJson.error;
        } catch {
          // non-JSON response
        }
        throw new Error(serverError);
      }

      const contentType = response.headers.get('content-type') || '';
      if (contentType.includes('text/event-stream') && response.body) {
        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const events = buffer.split('\n\n');
          buffer = events.pop() || '';

          for (const rawEvent of events) {
            const dataLines = rawEvent
              .split('\n')
              .filter((l) => l.startsWith('data:'))
              .map((l) => l.slice(5).trim());
            if (dataLines.length === 0) continue;

            const payloadStr = dataLines.join('\n');
            try {
              const payload = JSON.parse(payloadStr) as {
                text?: string;
                done?: boolean;
                error?: string;
              };
              if (payload.error) {
                throw new Error(payload.error);
              }
              if (payload.text) {
                accumulated += payload.text;
                setMessages((prev) =>
                  prev.map((m) =>
                    m.id === assistantId ? { ...m, text: accumulated } : m
                  )
                );
              }
            } catch (parseErr) {
              if (parseErr instanceof Error && parseErr.message !== 'Unexpected end of JSON input') {
                throw parseErr;
              }
            }
          }
        }

        if (!accumulated.trim()) {
          setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        }
      } else {
        const json = (await response.json()) as { text?: string; error?: string };
        if (json.error) throw new Error(json.error);
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, text: json.text || '' } : m
          )
        );
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && !m.text.trim()
              ? { ...m, text: 'Response stopped by editor.' }
              : m
          )
        );
      } else {
        const msg = err instanceof Error ? err.message : 'Unable to reach Research AI Assistant.';
        setErrorMsg(msg);
        setMessages((prev) => prev.filter((m) => m.id !== assistantId || m.text.trim().length > 0));
      }
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 1800);
    } catch {
      // Clipboard blocked in iframe
    }
  };

  const handleClearThread = () => {
    if (isStreaming) handleStopStreaming();
    setMessages([]);
    setErrorMsg(null);
    try {
      if (storageKey) localStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  return (
    <article
      id="research-ai-chatbot"
      className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md"
    >
      {/* Header + Controls */}
      <header className="flex flex-wrap items-start justify-between gap-gutter-md pb-gutter-sm border-b border-light-outline-variant/40">
        <div className="flex items-start gap-3">
          <span className="w-10 h-10 rounded-lg bg-light-primary text-light-on-primary inline-flex items-center justify-center shrink-0">
            <i className="fa-solid fa-comments text-base" aria-hidden="true" />
          </span>
          <div className="flex flex-col gap-0.5">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Editorial Research Assistant
              </h2>
              <span className="px-2.5 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm whitespace-nowrap">
                Multi-Turn Chat
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant">
              Interrogate sources, stress-test story angles, and refine tomorrow&apos;s research briefs in a persistent thread.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/60">
            <i className="fa-solid fa-microchip text-xs text-light-primary" aria-hidden="true" />
            <span className="sr-only">Reasoning Tier</span>
            <select
              aria-label="Reasoning Tier"
              value={modelId}
              onChange={(e) => setModelId(e.target.value as ResearchChatModelId)}
              className="bg-transparent border-0 p-0 font-label text-label-sm text-light-on-surface focus:outline-none"
            >
              {MODEL_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={handleClearThread}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/60 font-label text-label-sm text-light-on-surface-variant hover:text-light-error hover:border-light-error/40 transition-colors whitespace-nowrap shrink-0"
            >
              <i className="fa-solid fa-trash-can text-xs" aria-hidden="true" />
              <span>Clear Thread</span>
            </button>
          )}
        </div>
      </header>

      {/* Role Persona Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="radiogroup" aria-label="Assistant editorial role" className="flex flex-wrap gap-2">
          {ROLE_OPTIONS.map((role) => {
            const active = role.key === roleKey;
            return (
              <button
                key={role.key}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => setRoleKey(role.key)}
                className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-md border font-label text-label-sm transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-light-primary text-light-on-primary border-light-primary shadow-sm'
                    : 'bg-light-surface-container-low text-light-on-surface-variant border-light-outline-variant/60 hover:text-light-on-surface hover:bg-light-surface-container'
                }`}
                title={role.shortDesc}
              >
                <i className={`${role.icon} text-xs`} aria-hidden="true" />
                <span>{role.label}</span>
              </button>
            );
          })}
        </div>

        <label className="inline-flex items-center gap-2 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeRoomContext}
            onChange={(e) => setIncludeRoomContext(e.target.checked)}
            className="rounded border-light-outline-variant text-light-primary focus:ring-light-primary"
          />
          <span className="font-body text-body-sm text-light-on-surface-variant">
            Sync brief &amp; queue context
          </span>
        </label>
      </div>

      {/* Error Alert */}
      {errorMsg && (
        <div
          role="alert"
          className="px-3.5 py-2.5 rounded-md bg-light-error-container/60 border border-light-error/30 text-light-on-error-container font-body text-body-sm flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2">
            <i className="fa-solid fa-triangle-exclamation mt-0.5 text-light-error shrink-0" aria-hidden="true" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="font-label text-label-sm text-light-error hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Scrollable Conversation Thread */}
      <div
        aria-live="polite"
        className="h-[360px] overflow-y-auto rounded-lg bg-light-surface-container-low/70 border border-light-outline-variant/50 p-gutter-md flex flex-col gap-3"
      >
        {messages.length === 0 ? (
          <div className="my-auto flex flex-col items-center text-center gap-3 py-4 px-2 max-w-2xl mx-auto">
            <span className="w-11 h-11 rounded-full bg-light-secondary-container text-light-primary inline-flex items-center justify-center">
              <i className={activeRole.icon} aria-hidden="true" />
            </span>
            <div className="flex flex-col gap-1">
              <p className="font-title text-title-md text-light-on-surface">
                {activeRole.label} Ready · {activeModel.label}
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                {activeRole.shortDesc}. Start a multi-turn research session or choose an editorial prompt below.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2 w-full mt-1">
              {STARTER_PROMPTS.map((starter) => (
                <button
                  key={starter}
                  type="button"
                  onClick={() => void sendMessage(starter)}
                  className="text-left px-3 py-2.5 rounded-md bg-light-surface-container-lowest border border-light-outline-variant/60 hover:border-light-primary hover:bg-light-surface-container-lowest font-body text-body-sm text-light-on-surface transition-colors"
                >
                  <i className="fa-solid fa-sparkles text-xs text-light-primary mr-1.5" aria-hidden="true" />
                  {starter}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user';
            return (
              <div
                key={msg.id}
                className={`flex flex-col gap-1 ${isUser ? 'items-end' : 'items-start'}`}
              >
                <div className="flex items-center gap-2 px-1">
                  <span className="font-label text-label-sm text-light-on-surface-variant">
                    {isUser ? 'You (Editor)' : msg.roleLabel || activeRole.label}
                  </span>
                  {!isUser && msg.modelLabel && (
                    <span className="px-1.5 py-0.2 rounded bg-light-surface-container-high font-mono text-[10px] text-light-on-surface-variant">
                      {msg.modelLabel}
                    </span>
                  )}
                  <span className="font-mono text-[11px] text-light-on-surface-variant/80 tabular-nums">
                    {msg.timestamp}
                  </span>
                </div>

                <div
                  className={`max-w-[88%] rounded-lg px-4 py-3 border ${
                    isUser
                      ? 'bg-light-primary text-light-on-primary border-light-primary shadow-sm'
                      : 'bg-light-surface-container-lowest text-light-on-surface border-light-outline-variant/60 shadow-xs'
                  }`}
                >
                  {msg.text ? (
                    <div className="font-body text-body-md whitespace-pre-wrap leading-relaxed break-words">
                      {msg.text}
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 font-body text-body-sm text-light-on-surface-variant">
                      <i className="fa-solid fa-circle-notch fa-spin text-light-primary" aria-hidden="true" />
                      <span>Synthesizing editorial response...</span>
                    </div>
                  )}

                  {!isUser && msg.text && (
                    <div className="mt-2.5 pt-2 border-t border-light-outline-variant/40 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => onApplyToBrief(extractFirstHeadline(msg.text))}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant/60 hover:border-light-primary hover:text-light-primary font-label text-label-sm text-light-on-surface-variant transition-colors whitespace-nowrap"
                      >
                        <i className="fa-solid fa-calendar-plus text-[11px]" aria-hidden="true" />
                        <span>Use in Brief</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenInEditRoom(extractFirstHeadline(msg.text), currentDesk)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant/60 hover:border-light-primary hover:text-light-primary font-label text-label-sm text-light-on-surface-variant transition-colors whitespace-nowrap"
                      >
                        <i className="fa-solid fa-pen-to-square text-[11px]" aria-hidden="true" />
                        <span>Draft in Edit Room</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleCopy(msg.id, msg.text)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant/60 hover:border-light-primary hover:text-light-primary font-label text-label-sm text-light-on-surface-variant transition-colors whitespace-nowrap"
                      >
                        <i
                          className={`fa-solid ${
                            copiedId === msg.id ? 'fa-check text-success' : 'fa-copy'
                          } text-[11px]`}
                          aria-hidden="true"
                        />
                        <span>{copiedId === msg.id ? 'Copied' : 'Copy'}</span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={threadEndRef} />
      </div>

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void sendMessage();
        }}
        className="flex flex-col sm:flex-row gap-2 items-stretch sm:items-end"
      >
        <label className="flex-1 flex flex-col gap-1">
          <span className="sr-only">Ask the Editorial Research Assistant</span>
          <textarea
            ref={inputRef}
            rows={2}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={`Ask ${activeRole.label} to verify claims, explore policy angles, or outline tomorrow's brief... (Enter to send)`}
            className="w-full px-3.5 py-2.5 rounded-md bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary resize-none"
          />
        </label>

        {isStreaming ? (
          <button
            type="button"
            onClick={handleStopStreaming}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-light-error-container text-light-on-error-container hover:bg-light-error hover:text-light-on-error font-label text-label-md transition-colors whitespace-nowrap shrink-0 h-[44px]"
          >
            <i className="fa-solid fa-stop text-xs" aria-hidden="true" />
            <span>Stop</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!input.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-light-primary text-light-on-primary hover:bg-light-primary-container disabled:opacity-45 font-label text-label-md transition-colors whitespace-nowrap shrink-0 h-[44px]"
          >
            <i className="fa-solid fa-paper-plane text-xs" aria-hidden="true" />
            <span>Send</span>
          </button>
        )}
      </form>

      <div className="flex flex-wrap items-center justify-between gap-2 text-light-on-surface-variant font-body text-body-sm">
        <span>
          Active Mode: <strong className="text-light-on-surface">{activeModel.label}</strong> ({activeModel.tierNote})
        </span>
        <span className="font-mono text-xs tabular-nums">
          {messages.length} {messages.length === 1 ? 'message' : 'messages'} in thread
        </span>
      </div>
    </article>
  );
};
