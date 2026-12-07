import React, { useState } from 'react';
import { useNewsPulse } from '../context/NewsPulseContext';
import { useAuth } from '../context/AuthContext';
import { RoleDefaultRule, TeamMember } from '../types/newspulse';
import { ResilientImage } from '../components/ResilientImage';
import { GoogleSsoMonitorView } from './GoogleSsoMonitorView';

const ROLES: TeamMember['role'][] = ['Admin', 'Editor', 'Researcher', 'AI Admin'];
type UserAccessTab = 'team' | 'sso-monitor';

export const UserAccessScreen: React.FC = () => {
  const { state, setState } = useNewsPulse();
  const { user, configIssues } = useAuth();
  const [activeTab, setActiveTab] = useState<UserAccessTab>('team');
  const [ssoEnforced, setSsoEnforced] = useState(true);

  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteSubtitle, setInviteSubtitle] = useState('');
  const [inviteRole, setInviteRole] = useState<TeamMember['role']>('Editor');
  const [inviteNotice, setInviteNotice] = useState<string | null>(null);

  const [editingMember, setEditingMember] = useState<TeamMember | null>(null);
  const [editingRolesOpen, setEditingRolesOpen] = useState(false);
  const [draftRoles, setDraftRoles] = useState<RoleDefaultRule[]>(state.roleDefaults);

  const activeMemberCount = 4 + state.teamMembers.length; // Mirrors Stitch baseline (8) + dynamic adds

  const handleInviteSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const name = inviteName.trim();
    if (!name) return;
    const parts = name.split(/\s+/);
    const initials = parts
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() || '')
      .join('');
    const newMember: TeamMember = {
      id: 'tm-' + Date.now(),
      name,
      initials: initials || 'NP',
      subtitle: inviteSubtitle.trim() || `${inviteRole} · News Room Access`,
      role: inviteRole,
    };
    setState((prev) => ({
      ...prev,
      teamMembers: [...prev.teamMembers, newMember],
      pendingInvitesCount: prev.pendingInvitesCount + 1,
    }));
    setInviteNotice(`Invitation dispatched to ${name} (${inviteRole}).`);
    setInviteName('');
    setInviteSubtitle('');
    setInviteRole('Editor');
    setInviteOpen(false);
  };

  const handleSaveMemberEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember) return;
    setState((prev) => ({
      ...prev,
      teamMembers: prev.teamMembers.map((m) =>
        m.id === editingMember.id ? editingMember : m
      ),
    }));
    setEditingMember(null);
  };

  const handleRemoveMember = (id: string) => {
    setState((prev) => ({
      ...prev,
      teamMembers: prev.teamMembers.filter((m) => m.id !== id),
    }));
    setEditingMember(null);
  };

  const handleSaveRoleDefaults = (e: React.FormEvent) => {
    e.preventDefault();
    setState((prev) => ({ ...prev, roleDefaults: draftRoles }));
    setEditingRolesOpen(false);
  };

  const roleBadgeClass = (role: TeamMember['role']) => {
    switch (role) {
      case 'Admin':
        return 'bg-light-secondary-container text-light-on-secondary-container';
      case 'AI Admin':
        return 'bg-success-container text-on-success-container';
      default:
        return 'bg-light-surface-container text-light-on-surface-variant';
    }
  };

  const ssoErrorCount = configIssues.filter((i) => i.severity === 'error').length;

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Dedicated Sub-View Switcher inside User & Access */}
      <div
        role="tablist"
        aria-label="User Access views"
        className="flex flex-wrap items-center justify-between gap-gutter-sm bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-2 shadow-sm"
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'team'}
            onClick={() => setActiveTab('team')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md font-label text-label-md transition-colors whitespace-nowrap ${
              activeTab === 'team'
                ? 'bg-light-primary text-light-on-primary shadow-sm'
                : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface border border-light-outline-variant/60'
            }`}
          >
            <i className="fa-solid fa-users-gear" aria-hidden="true" />
            <span>Team &amp; Permissions</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'sso-monitor'}
            onClick={() => setActiveTab('sso-monitor')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-md font-label text-label-md transition-colors whitespace-nowrap ${
              activeTab === 'sso-monitor'
                ? 'bg-light-primary text-light-on-primary shadow-sm'
                : 'bg-light-surface-container-low text-light-on-surface-variant hover:text-light-on-surface border border-light-outline-variant/60'
            }`}
          >
            <i className="fa-solid fa-shield-halved" aria-hidden="true" />
            <span>Google SSO Monitor</span>
            <span
              className={`px-2 py-0.5 rounded-full font-label text-label-sm ${
                ssoErrorCount > 0
                  ? activeTab === 'sso-monitor'
                    ? 'bg-light-on-primary/20 text-light-on-primary'
                    : 'bg-light-error-container text-light-error'
                  : activeTab === 'sso-monitor'
                  ? 'bg-light-on-primary/20 text-light-on-primary'
                  : user
                  ? 'bg-success-container text-on-success-container'
                  : 'bg-light-surface-container text-light-on-surface-variant'
              }`}
            >
              {ssoErrorCount > 0
                ? `${ssoErrorCount} Error${ssoErrorCount > 1 ? 's' : ''}`
                : user
                ? 'Live'
                : 'Idle'}
            </span>
          </button>
        </div>

        <span className="hidden md:inline-flex items-center gap-2 px-3 py-1 rounded-md bg-light-surface-container-low font-mono text-mono-sm text-light-on-surface-variant">
          <span
            className={`w-2 h-2 rounded-full ${
              ssoErrorCount > 0 ? 'bg-light-error' : user ? 'bg-success' : 'bg-light-outline'
            }`}
            aria-hidden="true"
          />
          {user ? `SSO: ${user.email}` : 'Google SSO: Not signed in'}
        </span>
      </div>

      {activeTab === 'sso-monitor' ? (
        <GoogleSsoMonitorView />
      ) : (
        <>
      {/* Top 3 KPI Bento Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-md">
        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="block font-label text-label-md text-light-on-surface-variant">
              Active Team Members
            </span>
            <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {activeMemberCount}
            </span>
          </div>
          <span className="w-10 h-10 rounded-md bg-light-secondary-container text-light-on-secondary-container inline-flex items-center justify-center shrink-0">
            <i className="fa-solid fa-users-gear" aria-hidden="true" />
          </span>
        </article>

        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="block font-label text-label-md text-light-on-surface-variant">
              SSO Enforcement
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-headline text-display-lg text-light-on-surface">
                {ssoEnforced ? 'Active' : 'Optional'}
              </span>
              <button
                type="button"
                onClick={() => setSsoEnforced((v) => !v)}
                className="px-2 py-0.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-primary hover:bg-light-secondary-container transition-colors whitespace-nowrap shrink-0"
              >
                Toggle
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('sso-monitor')}
                className="px-2 py-0.5 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-sm transition-colors whitespace-nowrap shrink-0"
              >
                Live Monitor
              </button>
            </div>
          </div>
          <span
            className={`w-10 h-10 rounded-md inline-flex items-center justify-center shrink-0 ${
              ssoEnforced
                ? 'bg-success-container text-on-success-container'
                : 'bg-warning-container text-on-warning-container'
            }`}
          >
            <i className="fa-solid fa-user-shield" aria-hidden="true" />
          </span>
        </article>

        <article className="bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex items-center justify-between">
          <div>
            <span className="block font-label text-label-md text-light-on-surface-variant">
              Pending Invites
            </span>
            <span className="font-headline text-display-lg text-light-on-surface tabular-nums">
              {state.pendingInvitesCount}
            </span>
          </div>
          <span className="w-10 h-10 rounded-md bg-warning-container text-on-warning-container inline-flex items-center justify-center shrink-0">
            <i className="fa-solid fa-envelope" aria-hidden="true" />
          </span>
        </article>
      </div>

      {inviteNotice && (
        <div className="px-4 py-2.5 rounded-lg bg-success-container/70 border border-success/30 text-on-success-container font-body text-body-sm flex items-center justify-between">
          <span>
            <i className="fa-solid fa-circle-check mr-2" aria-hidden="true" />
            {inviteNotice}
          </span>
          <button
            type="button"
            onClick={() => setInviteNotice(null)}
            className="text-xs font-label hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Bento Split: Team List (8 cols) + Role Matrix (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md items-start">
        <article className="lg:col-span-8 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <div>
              <h2 className="font-headline text-headline-md text-light-on-surface">
                Editorial Team &amp; Permissions
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant">
                Assign access across News Room, AI Config, Social Share, and SEO &amp; AI.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setInviteOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md transition-colors whitespace-nowrap shrink-0"
            >
              <i className="fa-solid fa-user-plus" aria-hidden="true" />
              <span>Invite Member</span>
            </button>
          </header>

          <div className="divide-y divide-light-outline-variant/40">
            {state.teamMembers.map((member) => (
              <div
                key={member.id}
                className="py-3.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-3 min-w-0">
                  {member.avatarSrc ? (
                    <ResilientImage
                      src={member.avatarSrc}
                      alt={member.name}
                      className="w-10 h-10 rounded-full object-cover shrink-0 border border-light-outline-variant/50"
                      fallbackLabel={member.initials}
                    />
                  ) : (
                    <span className="w-10 h-10 rounded-full bg-light-surface-container flex items-center justify-center font-label text-label-md text-light-primary shrink-0">
                      {member.initials}
                    </span>
                  )}
                  <div className="min-w-0">
                    <span className="block font-title text-title-md text-light-on-surface truncate">
                      {member.name}
                    </span>
                    <span className="block font-body text-body-sm text-light-on-surface-variant truncate">
                      {member.subtitle}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span
                    className={`px-2.5 py-0.5 rounded-full font-label text-label-sm whitespace-nowrap ${roleBadgeClass(
                      member.role
                    )}`}
                  >
                    {member.role}
                  </span>
                  <button
                    type="button"
                    onClick={() => setEditingMember({ ...member })}
                    className="px-3 py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container transition-colors whitespace-nowrap shrink-0"
                  >
                    Edit
                  </button>
                </div>
              </div>
            ))}
          </div>
        </article>

        <article className="lg:col-span-4 bg-light-surface-container-lowest rounded-lg border border-light-outline-variant/60 p-gutter-lg shadow-sm flex flex-col gap-gutter-md">
          <header className="flex items-center justify-between gap-2">
            <h2 className="font-title text-title-lg text-light-on-surface">Role Access Defaults</h2>
            <button
              type="button"
              onClick={() => {
                setDraftRoles(state.roleDefaults.map((r) => ({ ...r })));
                setEditingRolesOpen(true);
              }}
              className="px-3 py-1 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface hover:bg-light-surface-container transition-colors whitespace-nowrap shrink-0"
            >
              Edit
            </button>
          </header>

          <div className="flex flex-col gap-2.5">
            {state.roleDefaults.map((rule) => (
              <div
                key={rule.id}
                className="p-3 rounded-md bg-light-surface-container-low flex items-center justify-between gap-2"
              >
                <span className="font-body text-body-md text-light-on-surface">{rule.area}</span>
                <span
                  className={`font-label text-label-sm whitespace-nowrap shrink-0 ${
                    rule.variant === 'success' ? 'text-success' : 'text-light-primary'
                  }`}
                >
                  {rule.accessLabel}
                </span>
              </div>
            ))}
          </div>
        </article>
      </div>

      {/* Invite Member Modal */}
      {inviteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="invite-member-title"
          className="fixed inset-0 z-50 bg-light-on-surface/40 backdrop-blur-xs flex items-center justify-center p-gutter-md"
        >
          <form
            onSubmit={handleInviteSubmit}
            className="w-full max-w-md bg-light-surface-container-lowest rounded-lg border border-light-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h3 id="invite-member-title" className="font-headline text-headline-md text-light-on-surface">
                Invite Editorial Member
              </h3>
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="p-1 text-light-on-surface-variant hover:text-light-on-surface"
                aria-label="Close modal"
              >
                <i className="fa-solid fa-xmark" aria-hidden="true" />
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Full Name</span>
              <input
                type="text"
                required
                value={inviteName}
                onChange={(e) => setInviteName(e.target.value)}
                placeholder="e.g. Nadia Al-Mansoor"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">
                Desk &amp; Room Scope
              </span>
              <input
                type="text"
                value={inviteSubtitle}
                onChange={(e) => setInviteSubtitle(e.target.value)}
                placeholder="e.g. Senior Desk Editor · Edit & Research Room"
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface focus:outline-none focus:border-light-primary"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Role</span>
              <select
                value={inviteRole}
                onChange={(e) => setInviteRole(e.target.value as TeamMember['role'])}
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setInviteOpen(false)}
                className="px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md whitespace-nowrap"
              >
                Send Invite
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Team Member Modal */}
      {editingMember && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-member-title"
          className="fixed inset-0 z-50 bg-light-on-surface/40 backdrop-blur-xs flex items-center justify-center p-gutter-md"
        >
          <form
            onSubmit={handleSaveMemberEdit}
            className="w-full max-w-md bg-light-surface-container-lowest rounded-lg border border-light-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h3 id="edit-member-title" className="font-headline text-headline-md text-light-on-surface">
                Edit Member Permissions
              </h3>
              <button
                type="button"
                onClick={() => setEditingMember(null)}
                className="p-1 text-light-on-surface-variant hover:text-light-on-surface"
                aria-label="Close modal"
              >
                <i className="fa-solid fa-xmark" aria-hidden="true" />
              </button>
            </div>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Member Name</span>
              <input
                type="text"
                required
                value={editingMember.name}
                onChange={(e) =>
                  setEditingMember({ ...editingMember, name: e.target.value })
                }
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Room Scope</span>
              <input
                type="text"
                value={editingMember.subtitle}
                onChange={(e) =>
                  setEditingMember({ ...editingMember, subtitle: e.target.value })
                }
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface"
              />
            </label>

            <label className="flex flex-col gap-1">
              <span className="font-label text-label-md text-light-on-surface">Role</span>
              <select
                value={editingMember.role}
                onChange={(e) =>
                  setEditingMember({
                    ...editingMember,
                    role: e.target.value as TeamMember['role'],
                  })
                }
                className="px-3 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-body text-body-md text-light-on-surface"
              >
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center justify-between gap-2 pt-2">
              {state.teamMembers.length > 1 ? (
                <button
                  type="button"
                  onClick={() => handleRemoveMember(editingMember.id)}
                  className="px-3 py-2 rounded bg-light-error-container/50 text-light-error hover:bg-light-error-container font-label text-label-sm whitespace-nowrap"
                >
                  Revoke Access
                </button>
              ) : (
                <span />
              )}
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingMember(null)}
                  className="px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface whitespace-nowrap"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md whitespace-nowrap"
                >
                  Save Changes
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* Edit Role Access Defaults Modal */}
      {editingRolesOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="edit-roles-title"
          className="fixed inset-0 z-50 bg-light-on-surface/40 backdrop-blur-xs flex items-center justify-center p-gutter-md"
        >
          <form
            onSubmit={handleSaveRoleDefaults}
            className="w-full max-w-lg bg-light-surface-container-lowest rounded-lg border border-light-outline-variant p-gutter-lg shadow-xl flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between">
              <h3 id="edit-roles-title" className="font-headline text-headline-md text-light-on-surface">
                Edit Role Access Defaults
              </h3>
              <button
                type="button"
                onClick={() => setEditingRolesOpen(false)}
                className="p-1 text-light-on-surface-variant hover:text-light-on-surface"
                aria-label="Close modal"
              >
                <i className="fa-solid fa-xmark" aria-hidden="true" />
              </button>
            </div>

            <div className="flex flex-col gap-3">
              {draftRoles.map((rule, idx) => (
                <div key={rule.id} className="grid grid-cols-12 gap-2 items-center">
                  <span className="col-span-6 font-body text-body-md text-light-on-surface">
                    {rule.area}
                  </span>
                  <input
                    type="text"
                    value={rule.accessLabel}
                    onChange={(e) => {
                      const val = e.target.value;
                      setDraftRoles((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, accessLabel: val } : item
                        )
                      );
                    }}
                    className="col-span-6 px-3 py-1.5 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-sm text-light-on-surface"
                  />
                </div>
              ))}
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingRolesOpen(false)}
                className="px-4 py-2 rounded bg-light-surface-container-low border border-light-outline-variant font-label text-label-md text-light-on-surface whitespace-nowrap"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded bg-light-primary text-light-on-primary hover:bg-light-primary-container font-label text-label-md whitespace-nowrap"
              >
                Save Policy
              </button>
            </div>
          </form>
        </div>
      )}
        </>
      )}
    </div>
  );
};
