import React, { useState } from 'react';
import { PublicConfigUrlInput } from '../components/PublicConfigUrlInput';
import { useNewsPulse } from '../context/NewsPulseContext';
import { useAuth } from '../context/AuthContext';
import { firebaseSsoConfig } from '../lib/firebase';
import { AIProviderItem } from '../types/newspulse';
import { normalizePublicConfigUrl, PUBLIC_CONFIG_URL_ERROR } from '../utils/publicConfigUrl';

export const AIConfigScreen: React.FC = () => {
  const { state, setState } = useNewsPulse();
  const { user, userRole, authLoading, authError, signInWithGoogleSSO, signOutSSO } = useAuth();
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newEndpoint, setNewEndpoint] = useState('');
  const [endpointInvalid, setEndpointInvalid] = useState(false);
  const [newModel, setNewModel] = useState('');

  const updateProvider = (id: string, patch: Partial<AIProviderItem>) => {
    setState((prev) => ({
      ...prev,
      aiProviders: prev.aiProviders.map((p) => (p.id === id ? { ...p, ...patch } : p)),
    }));
  };

  const handleTestAll = async () => {
    setTesting(true);
    setStatusBanner(null);
    const start = performance.now();
    try {
      const [healthRes, configRes] = await Promise.all([
        fetch('/api/health'),
        fetch('/api/config/status'),
      ]);
      const elapsed = Math.round(performance.now() - start);
      if (!healthRes.ok || !configRes.ok) {
        setStatusBanner('Backend route check returned a non-200 status. Verify server configuration.');
        return;
      }
      const cfg = (await configRes.json()) as {
        geminiConfigured?: boolean;
        ssoConfigured?: boolean;
      };
      setStatusBanner(
        `Backend responded in ${elapsed}ms · Gemini ${
          cfg.geminiConfigured ? 'Ready' : 'Key Missing in Secrets'
        } · Google SSO ${cfg.ssoConfigured ? 'Configured' : 'Pending'}`
      );
    } catch {
      setStatusBanner('Unable to reach backend /api/health endpoint.');
    } finally {
      setTesting(false);
    }
  };

  const handleSaveConfig = () => {
    setEditingId(null);
    setStatusBanner('AI provider settings saved.');
  };

  const handleAddProvider = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const endpoint = normalizePublicConfigUrl(newEndpoint);
    if (endpoint === null) {
      setEndpointInvalid(true);
      return;
    }
    const item: AIProviderItem = {
      id: `prov-${Date.now()}`,
      key: newTitle.trim(),
      title: newTitle.trim(),
      icon: 'fa-solid fa-microchip',
      badgeText: 'Connected',
      badgeVariant: 'success',
      field1Label: 'Endpoint URL',
      field1Value: endpoint || 'https://api.custom-llm.internal/v1',
      field1Type: 'url',
      field2Label: 'Default Model',
      field2Value: newModel.trim() || 'custom-editorial-v1',
    };
    setState((prev) => ({ ...prev, aiProviders: [...prev.aiProviders, item] }));
    setNewTitle('');
    setNewEndpoint('');
    setNewModel('');
    setAddOpen(false);
    setStatusBanner(`Added provider "${item.title}" to AI Config.`);
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Top Routing Summary Bento Card */}
      <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-wrap items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-1">
          <h2 className="font-headline text-headline-md text-light-on-surface">
            Active Model Routing Policy
          </h2>
          <p className="font-body text-body-md text-light-on-surface-variant">
            Primary: <strong className="text-light-on-surface">Open Router</strong> → Failover:{' '}
            <strong className="text-light-on-surface">Omini router</strong> → Fallback:{' '}
            <strong className="text-light-on-surface">Local</strong>
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-gutter-sm">
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container whitespace-nowrap"
          >
            <i className="fa-solid fa-plus" aria-hidden="true" />
            <span>Add Provider</span>
          </button>
          <button
            type="button"
            disabled={testing}
            onClick={handleTestAll}
            className="px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface hover:bg-light-surface-container whitespace-nowrap"
          >
            {testing ? 'Testing Endpoints...' : 'Test All Endpoints'}
          </button>
          <button
            type="button"
            onClick={handleSaveConfig}
            className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-lg whitespace-nowrap"
          >
            Save AI Config
          </button>
        </div>
      </article>

      {statusBanner ? (
        <div className="px-4 py-2.5 rounded-lg bg-success-container text-on-success-container font-label text-label-md flex items-center justify-between">
          <span>{statusBanner}</span>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="font-label text-label-sm underline"
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {/* 6-Card Bento Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-gutter-md">
        {state.aiProviders.map((prov) => {
          const isEditing = editingId === prov.id;
          const isSsoCard = prov.key.toLowerCase().includes('sso');
          const isServerManaged = prov.field1Type === 'server-secret';
          const resolvedField1 = isSsoCard
            ? `https://${firebaseSsoConfig.authDomain}`
            : prov.field1Value;
          const resolvedField2 = isSsoCard
            ? user
              ? `${user.email} (${userRole})`
              : firebaseSsoConfig.oAuthClientId
            : prov.field2Value;
          const resolvedBadge = isSsoCard ? (user ? 'Signed In' : 'Ready') : isServerManaged ? 'Server-managed' : prov.badgeText;
          return (
            <article
              key={prov.id}
              className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md"
            >
              <header className="flex items-center justify-between gap-2">
                <span className="font-title text-title-lg text-light-on-surface truncate">
                  <i className={`${prov.icon} mr-2 text-light-primary`} aria-hidden="true" />
                  {prov.title}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                      prov.badgeVariant === 'success' || (isSsoCard && user)
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-light-surface-container text-light-on-surface-variant'
                    }`}
                  >
                    {resolvedBadge}
                  </span>
                  {!isSsoCard ? (
                    <button
                      type="button"
                      onClick={() => setEditingId(isEditing ? null : prov.id)}
                      className="px-2.5 py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary"
                    >
                      {isEditing ? 'Done' : 'Edit'}
                    </button>
                  ) : null}
                </div>
              </header>

              {prov.isJsonConfig ? (
                <div className="flex flex-col gap-2">
                  <label className="flex flex-col gap-1 font-label text-label-md text-light-on-surface-variant">
                    Temperature
                    <input
                      type="number"
                      step="0.01"
                      value={prov.parameters?.temperature ?? ''}
                      readOnly={!isEditing}
                      onChange={(e) => updateProvider(prov.id, { parameters: { ...prov.parameters, temperature: e.currentTarget.value === '' ? undefined : e.currentTarget.valueAsNumber } })}
                      className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm"
                    />
                  </label>
                  <label className="flex flex-col gap-1 font-label text-label-md text-light-on-surface-variant">
                    Maximum tokens
                    <input
                      type="number"
                      min="1"
                      value={prov.parameters?.max_tokens ?? ''}
                      readOnly={!isEditing}
                      onChange={(e) => updateProvider(prov.id, { parameters: { ...prov.parameters, max_tokens: e.currentTarget.valueAsNumber || undefined } })}
                      className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm"
                    />
                  </label>
                  <label className="flex items-center gap-2 font-label text-label-md text-light-on-surface-variant">
                    <input
                      type="checkbox"
                      checked={prov.parameters?.citation_strict ?? false}
                      disabled={!isEditing}
                      onChange={(e) => updateProvider(prov.id, { parameters: { ...prov.parameters, citation_strict: e.currentTarget.checked } })}
                    />
                    Require citations
                  </label>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {isServerManaged ? (
                    <p className="font-body text-body-sm text-light-on-surface-variant">
                      Configure <code>GEMINI_API_KEY</code> in the server environment.
                    </p>
                  ) : (
                    <label className="flex flex-col gap-1">
                      <span className="font-label text-label-md text-light-on-surface-variant">
                        {isSsoCard ? 'Google SSO Auth Domain' : prov.field1Label}
                      </span>
                      {prov.field1Type === 'url' ? (
                        <PublicConfigUrlInput
                          value={resolvedField1}
                          readOnly={!isEditing}
                          onCommit={(url) => updateProvider(prov.id, { field1Value: url })}
                        />
                      ) : (
                        <input
                          type="text"
                          value={resolvedField1}
                          readOnly={isSsoCard || !isEditing}
                          onChange={(e) => updateProvider(prov.id, { field1Value: e.target.value })}
                          className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
                        />
                      )}
                    </label>
                  )}
                  <label className="flex flex-col gap-1">
                    <span className="font-label text-label-md text-light-on-surface-variant">
                      {isSsoCard ? (user ? 'Active SSO Account' : 'OAuth Client ID') : prov.field2Label}
                    </span>
                    <input
                      type="text"
                      value={resolvedField2}
                      readOnly={isSsoCard || !isEditing}
                      onChange={(e) => updateProvider(prov.id, { field2Value: e.target.value })}
                      className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
                    />
                  </label>
                  {isSsoCard ? (
                    <div className="flex flex-col gap-1.5 pt-1">
                      {authError ? (
                        <p className="font-body text-body-sm text-light-error">{authError}</p>
                      ) : null}
                      {user ? (
                        <button
                          type="button"
                          disabled={authLoading}
                          onClick={() => void signOutSSO()}
                          className="w-full px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:border-light-primary disabled:opacity-50"
                        >
                          Sign Out ({user.email})
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={authLoading}
                          onClick={async () => {
                            const ok = await signInWithGoogleSSO();
                            if (ok) {
                              setStatusBanner('Google SSO login verified and connected.');
                            }
                          }}
                          className="w-full inline-flex items-center justify-center gap-2 px-3 py-1.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm disabled:opacity-50"
                        >
                          <i className="fa-brands fa-google text-xs" aria-hidden="true" />
                          <span>{authLoading ? 'Signing in...' : 'Sign In with Google SSO'}</span>
                        </button>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </article>
          );
        })}
      </div>

      {/* Add Provider Modal */}
      {addOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Add AI Provider"
          className="fixed inset-0 z-50 bg-light-on-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleAddProvider}
            className="bg-light-surface-container-lowest w-full max-w-md rounded-xl border border-light-outline-variant shadow-xl p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md text-light-on-surface">
              Add AI Provider
            </h2>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Provider Name</span>
              <input
                type="text"
                required
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="e.g. Vertex Enterprise Gateway"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Endpoint URL</span>
              <input
                type="url"
                value={newEndpoint}
                aria-invalid={endpointInvalid || undefined}
                aria-describedby={endpointInvalid ? 'new-provider-endpoint-error' : undefined}
                onChange={(e) => {
                  setNewEndpoint(e.target.value);
                  setEndpointInvalid(false);
                }}
                placeholder="https://api.example.com/v1"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm"
              />
              {endpointInvalid && <span id="new-provider-endpoint-error" role="alert" className="font-body text-body-sm text-light-error">{PUBLIC_CONFIG_URL_ERROR}</span>}
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Default Model</span>
              <input
                type="text"
                value={newModel}
                onChange={(e) => setNewModel(e.target.value)}
                placeholder="e.g. editorial-reasoning-v2"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm"
              />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Add Provider
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};
