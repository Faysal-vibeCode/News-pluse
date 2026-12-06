import React, { useState } from 'react';
import { AD_NETWORK_PRESETS } from '../data/initialData';
import { useNewsPulse } from '../context/NewsPulseContext';
import { AdSlotItem } from '../types/newspulse';

export const AdsScreen: React.FC = () => {
  const { state, setState, navigate } = useNewsPulse();
  const [adSaveStatus, setAdSaveStatus] = useState(
    `Active: ${state.adSetup.companyName} · ${state.adSetup.placement}`
  );
  const [slotModalOpen, setSlotModalOpen] = useState(false);
  const [editingSlotId, setEditingSlotId] = useState<string | null>(null);
  const [slotName, setSlotName] = useState('');
  const [slotMeta, setSlotMeta] = useState('');
  const [slotStatus, setSlotStatus] = useState<'Active' | 'Paused'>('Active');

  const activeSlotsCount = 4 + state.adSlots.filter((s) => s.status === 'Active').length;

  const handleNetworkChange = (networkKey: string) => {
    const preset = AD_NETWORK_PRESETS[networkKey];
    if (!preset) return;
    setState((prev) => ({
      ...prev,
      adSetup: {
        ...prev.adSetup,
        networkKey,
        companyName: preset.name,
        publisherId: preset.id,
        code: preset.code,
      },
    }));
    setAdSaveStatus(
      preset.name
        ? `Ready: ${preset.name} · ${state.adSetup.placement}`
        : 'Enter custom ad company name, ID, and script tag.'
    );
  };

  const handleNewCompany = () => {
    setState((prev) => ({
      ...prev,
      adSetup: {
        ...prev.adSetup,
        networkKey: 'Custom',
        companyName: '',
        publisherId: '',
        code: '',
      },
    }));
    setAdSaveStatus('Ready for any custom ad company setup.');
  };

  const handleSaveDeployAd = () => {
    const label = state.adSetup.companyName.trim() || state.adSetup.networkKey;
    setAdSaveStatus(`Saved & deployed: ${label} · ${state.adSetup.placement}`);
  };

  const openAddSlotModal = () => {
    setEditingSlotId(null);
    setSlotName('');
    setSlotMeta('Article Footer · Programmatic · 0 impressions');
    setSlotStatus('Active');
    setSlotModalOpen(true);
  };

  const openEditSlotModal = (slot: AdSlotItem) => {
    setEditingSlotId(slot.id);
    setSlotName(slot.name);
    setSlotMeta(slot.meta);
    setSlotStatus(slot.status);
    setSlotModalOpen(true);
  };

  const handleSaveSlot = (e: React.FormEvent) => {
    e.preventDefault();
    if (!slotName.trim()) return;
    if (editingSlotId) {
      setState((prev) => ({
        ...prev,
        adSlots: prev.adSlots.map((s) =>
          s.id === editingSlotId
            ? { ...s, name: slotName.trim(), meta: slotMeta.trim(), status: slotStatus }
            : s
        ),
      }));
    } else {
      const created: AdSlotItem = {
        id: `ad-${Date.now()}`,
        name: slotName.trim(),
        meta: slotMeta.trim() || `${state.adSetup.placement} · ${state.adSetup.companyName || 'Custom Network'}`,
        status: slotStatus,
        network: state.adSetup.companyName || 'Custom',
        placement: state.adSetup.placement,
      };
      setState((prev) => ({ ...prev, adSlots: [created, ...prev.adSlots] }));
    }
    setSlotModalOpen(false);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-stretch">
      {/* Top 4 KPI Bento Cards */}
      <article className="lg:col-span-3 h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
        <header className="flex items-center justify-between">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Monthly Ad Revenue
          </span>
          <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center">
            <i className="fa-solid fa-dollar-sign" aria-hidden="true" />
          </span>
        </header>
        <div className="flex items-center justify-between gap-2">
          <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
            $18,420
          </span>
          <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
            +12.4%
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Programmatic &amp; direct sponsors
        </p>
      </article>

      <article className="lg:col-span-3 h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
        <header className="flex items-center justify-between">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Active Ad Slots
          </span>
          <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center">
            <i className="fa-solid fa-layer-group" aria-hidden="true" />
          </span>
        </header>
        <div className="flex items-center justify-between gap-2">
          <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
            {activeSlotsCount + 1}
          </span>
          <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm">
            Live
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          6 web · 2 newsletter slots
        </p>
      </article>

      <article className="lg:col-span-3 h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
        <header className="flex items-center justify-between">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Avg. Viewability
          </span>
          <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center">
            <i className="fa-solid fa-eye" aria-hidden="true" />
          </span>
        </header>
        <div className="flex items-center justify-between gap-2">
          <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
            74.8%
          </span>
          <span className="px-2 py-0.5 rounded-full bg-success-container text-on-success-container font-label text-label-sm tabular-nums">
            +3.1%
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Above IAB newsroom benchmark
        </p>
      </article>

      <article className="lg:col-span-3 h-full bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-sm">
        <header className="flex items-center justify-between">
          <span className="font-label text-label-md text-light-on-surface-variant">
            Average RPM
          </span>
          <span className="w-8 h-8 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center">
            <i className="fa-solid fa-chart-simple" aria-hidden="true" />
          </span>
        </header>
        <div className="flex items-center justify-between gap-2">
          <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
            $14.65
          </span>
          <span className="shrink-0 px-2 py-0.5 rounded-full bg-light-secondary-container text-light-on-secondary-container font-label text-label-sm">
            Optimal
          </span>
        </div>
        <p className="font-body text-body-sm text-light-on-surface-variant">
          Per 1,000 monetized pageviews
        </p>
      </article>

      {/* Left 7-col: Ad Placements & Sponsor Slots */}
      <article className="lg:col-span-7 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Ad Placements &amp; Sponsors
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Control display, native, and newsletter ad slots.
              </p>
            </div>
            <button
              type="button"
              onClick={openAddSlotModal}
              className="inline-flex items-center justify-center gap-2 px-gutter-md py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change whitespace-nowrap"
            >
              <i className="fa-solid fa-plus text-sm" aria-hidden="true" />
              <span className="font-label text-label-md">Add Ad Slot</span>
            </button>
          </header>

          <div className="flex flex-col divide-y divide-light-outline-variant/50">
            {state.adSlots.map((slot) => (
              <div
                key={slot.id}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-title text-title-md text-light-on-surface">
                    {slot.name}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant tabular-nums">
                    {slot.meta}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-sm ${
                      slot.status === 'Active'
                        ? 'bg-success-container text-on-success-container'
                        : 'bg-warning-container text-on-warning-container'
                    }`}
                  >
                    {slot.status}
                  </span>
                  <button
                    type="button"
                    onClick={() => openEditSlotModal(slot)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-light-surface-container-low border border-light-outline-variant/60 text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change"
                  >
                    <i className="fa-solid fa-pen-to-square text-sm" aria-hidden="true" />
                    <span className="font-label text-label-md">Edit</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-light-outline-variant/50">
          <span className="font-body text-body-sm text-light-on-surface-variant">
            ads.txt status: <strong className="text-light-on-surface">Verified &amp; Synced</strong>
          </span>
          <button
            type="button"
            onClick={() => navigate('seo-ai')}
            className="font-label text-label-md text-light-primary hover:underline"
          >
            Manage Tracking Pixels
          </button>
        </div>
      </article>

      {/* Right 5-col: Universal Ad Company & Code Setup Box */}
      <article className="lg:col-span-5 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col justify-between gap-gutter-md">
        <div className="flex flex-col gap-gutter-sm">
          <header className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Universal Ad Setup
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Connect any ad company or paste any custom ad script.
              </p>
            </div>
            <button
              type="button"
              onClick={handleNewCompany}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-light-surface-container-low border border-light-outline-variant/60 text-light-on-surface hover:bg-light-surface-container transition-colors duration-state-change whitespace-nowrap"
            >
              <i className="fa-solid fa-plus text-sm" aria-hidden="true" />
              <span className="font-label text-label-md">New Company</span>
            </button>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                Ad Company / Network
              </span>
              <select
                value={state.adSetup.networkKey}
                onChange={(e) => handleNetworkChange(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <option value="AdSense">Google AdSense</option>
                <option value="GAM">Google Ad Manager</option>
                <option value="Media.net">Media.net</option>
                <option value="Ezoic">Ezoic</option>
                <option value="Taboola">Taboola / Outbrain</option>
                <option value="Adsterra">Adsterra / Monetag</option>
                <option value="Direct">Direct Sponsor</option>
                <option value="Custom">Custom Ad Company</option>
              </select>
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                Placement Slot
              </span>
              <select
                value={state.adSetup.placement}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    adSetup: { ...prev.adSetup, placement: e.target.value },
                  }))
                }
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
              >
                <option value="Header (728x90)">Header (728×90)</option>
                <option value="In-Article Native">In-Article Native</option>
                <option value="Sidebar (300x600)">Sidebar (300×600)</option>
                <option value="Footer Sticky">Footer Sticky</option>
                <option value="Newsletter Block">Newsletter Block</option>
              </select>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                Company Display Name
              </span>
              <input
                type="text"
                value={state.adSetup.companyName}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    adSetup: { ...prev.adSetup, companyName: e.target.value },
                  }))
                }
                placeholder="e.g. MGID, PropellerAds"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                Publisher / Zone ID
              </span>
              <input
                type="text"
                value={state.adSetup.publisherId}
                onChange={(e) =>
                  setState((prev) => ({
                    ...prev,
                    adSetup: { ...prev.adSetup, publisherId: e.target.value },
                  }))
                }
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
              />
            </label>
          </div>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-light-on-surface">
              Ad Script / Tag Paste Box (Any Network)
            </span>
            <textarea
              rows={5}
              value={state.adSetup.code}
              onChange={(e) =>
                setState((prev) => ({
                  ...prev,
                  adSetup: { ...prev.adSetup, code: e.target.value },
                }))
              }
              placeholder="Paste any ad company <script>, <div>, or HTML tag here..."
              className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-mono text-mono-sm text-light-on-surface focus:outline-none focus:border-light-primary focus-visible:ring-2 focus-visible:ring-light-primary"
            />
          </label>
        </div>

        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={handleSaveDeployAd}
            className="w-full inline-flex items-center justify-center gap-2 px-gutter-md py-2.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container transition-colors duration-state-change"
          >
            <i className="fa-solid fa-floppy-disk text-sm" aria-hidden="true" />
            <span className="font-label text-label-lg">Save &amp; Deploy Ad Setup</span>
          </button>
          <p className="font-body text-body-sm text-light-on-surface-variant text-center">
            {adSaveStatus}
          </p>
        </div>
      </article>

      {/* Add / Edit Ad Slot Modal */}
      {slotModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Configure Ad Slot"
          className="fixed inset-0 z-50 bg-light-on-surface/50 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            onSubmit={handleSaveSlot}
            className="bg-light-surface-container-lowest w-full max-w-md rounded-xl border border-light-outline-variant shadow-xl p-gutter-lg flex flex-col gap-gutter-md"
          >
            <h2 className="font-headline text-headline-md text-light-on-surface">
              {editingSlotId ? 'Edit Ad Slot' : 'Add Ad Slot'}
            </h2>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Slot Title</span>
              <input
                type="text"
                required
                value={slotName}
                onChange={(e) => setSlotName(e.target.value)}
                placeholder="e.g. Footer Anchor (320x50)"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                Placement &amp; Network Details
              </span>
              <input
                type="text"
                value={slotMeta}
                onChange={(e) => setSlotMeta(e.target.value)}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-sm"
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Status</span>
              <select
                value={slotStatus}
                onChange={(e) => setSlotStatus(e.target.value as 'Active' | 'Paused')}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md"
              >
                <option value="Active">Active</option>
                <option value="Paused">Paused</option>
              </select>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setSlotModalOpen(false)}
                className="px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary font-label text-label-md"
              >
                Save Slot
              </button>
            </div>
          </form>
        </div>
      ) : null}
    </div>
  );
};
