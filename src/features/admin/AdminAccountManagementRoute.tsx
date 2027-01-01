import { useMemo, useState, type FormEvent } from 'react';
import {
  Ban,
  CheckCircle2,
  KeyRound,
  Link2,
  MoreHorizontal,
  RefreshCw,
  Search,
  Send,
  UserPlus,
  X,
} from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { DashboardShell } from '../../components/dashboard/DashboardShell';
import { FormField, TextInput } from '../../components/ui/FormField';
import { ErrorState, LoadingState } from '../../components/ui/State';
import { useAsyncResource } from '../../hooks/useAsyncResource';
import { useAuth } from '../auth/AuthProvider';
import {
  inviteManagedAccount,
  linkManagedAccount,
  loadManagedAccounts,
  resendManagedInvitation,
  sendManagedPasswordReset,
  setManagedAccountStatus,
  type AccountState,
  type InviteAccountInput,
  type ManagedAccountRole,
  type ManagedAccountRow,
} from './adminAccountManagementRepository';

const roleLabels: Record<ManagedAccountRole, string> = {
  admin: 'Administrator',
  parent: 'Guardian',
  student: 'Student',
  tutor: 'Tutor',
};

const roleOptions: ManagedAccountRole[] = ['student', 'tutor', 'parent', 'admin'];
const tableHeader = 'px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400';
const tableCell = 'px-3 py-3 text-sm text-slate-700 dark:text-slate-200';

type InviteDraft = InviteAccountInput & { password: string };
type LinkDraft = { profileId: string; authUserId: string; label: string; target: 'profile' | 'auth' };

const emptyInvite: InviteDraft = {
  mode: 'invite',
  role: 'student',
  fullName: '',
  email: '',
  password: '',
};

export function AdminAccountManagementRoute() {
  const [params] = useSearchParams();
  const profileId = params.get('profile');
  const auth = useAuth();
  const directory = useAsyncResource(loadManagedAccounts, []);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState<'all' | ManagedAccountRole>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountState>('all');
  const [inviteDraft, setInviteDraft] = useState<InviteDraft | null>(null);
  const [linkDraft, setLinkDraft] = useState<LinkDraft | null>(null);
  const [notice, setNotice] = useState('');
  const [actionError, setActionError] = useState('');
  const [busy, setBusy] = useState(false);

  const accounts = useMemo(() => directory.data?.accounts ?? [], [directory.data?.accounts]);
  const filteredAccounts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return accounts.filter((account) => {
      if (profileId && account.profileId !== profileId) return false;
      if (roleFilter !== 'all' && account.role !== roleFilter) return false;
      if (statusFilter !== 'all' && account.accountStatus !== statusFilter) return false;
      if (!query) return true;
      return [account.fullName, account.email ?? '', account.role ? roleLabels[account.role] : '', account.invitationStatus]
        .join(' ')
        .toLowerCase()
        .includes(query);
    });
  }, [accounts, profileId, roleFilter, search, statusFilter]);

  const activeCount = accounts.filter((account) => account.accountStatus === 'active' && account.profileId && account.authUserId).length;
  const invitedCount = accounts.filter((account) => account.invitationStatus === 'invited').length;
  const unlinkedCount = accounts.filter((account) => account.accountStatus === 'unlinked').length;

  function closeMenus() {
    document.querySelectorAll<HTMLDetailsElement>('details[data-account-menu]').forEach((menu) => menu.removeAttribute('open'));
  }

  function openInvite(account?: ManagedAccountRow) {
    closeMenus();
    setNotice('');
    setActionError('');
    if (!account) {
      setInviteDraft({ ...emptyInvite });
      return;
    }
    setInviteDraft({
      ...emptyInvite,
      role: account.role ?? 'parent',
      fullName: account.fullName,
      email: account.email ?? '',
      ...(account.profileId ? { profileId: account.profileId } : {}),
      ...(account.guardianId ? { guardianId: account.guardianId } : {}),
    });
  }

  function openLink(account: ManagedAccountRow) {
    closeMenus();
    setActionError('');
    setNotice('');
    if (account.profileId) {
      setLinkDraft({ profileId: account.profileId, authUserId: '', label: account.fullName, target: 'profile' });
    } else if (account.authUserId) {
      setLinkDraft({ profileId: '', authUserId: account.authUserId, label: account.email ?? account.fullName, target: 'auth' });
    }
  }

  async function submitInvite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!inviteDraft) return;
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await inviteManagedAccount({
        ...inviteDraft,
        password: inviteDraft.mode === 'create' ? inviteDraft.password : undefined,
      });
      setInviteDraft(null);
      setNotice(`Account invitation prepared for ${inviteDraft.email}.`);
      await directory.reload();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to invite this account.');
    } finally {
      setBusy(false);
    }
  }

  async function submitLink(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!linkDraft || !linkDraft.profileId || !linkDraft.authUserId) return;
    setBusy(true);
    setActionError('');
    try {
      await linkManagedAccount(linkDraft.profileId, linkDraft.authUserId);
      setLinkDraft(null);
      setNotice(`Linked the authentication account for ${linkDraft.label}.`);
      await directory.reload();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to link this account.');
    } finally {
      setBusy(false);
    }
  }

  async function runAction(action: () => Promise<unknown>, message: string) {
    closeMenus();
    setBusy(true);
    setActionError('');
    setNotice('');
    try {
      await action();
      setNotice(message);
      await directory.reload();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Unable to update this account.');
    } finally {
      setBusy(false);
    }
  }

  function suspend(account: ManagedAccountRow) {
    if (!account.profileId) return;
    if (!window.confirm(`Suspend sign-in for ${account.fullName}? Their profile and history will be preserved.`)) return;
    void runAction(
      () => setManagedAccountStatus(account.profileId!, 'suspended'),
      `${account.fullName} has been suspended.`,
    );
  }

  return (
    <DashboardShell
      title="Accounts"
      subtitle="Invite, link and secure every portal account from one place."
      section="admin"
    >
      <section className="rounded-xl border border-slate-200 bg-white dark:border-white/10 dark:bg-slate-900/80">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 dark:border-white/10">
          <div className="flex flex-wrap items-center gap-5 text-sm">
            <CompactMetric label="Active" value={activeCount} />
            <CompactMetric label="Invited" value={invitedCount} />
            <CompactMetric label="Needs linking" value={unlinkedCount} />
          </div>
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-3 py-2 text-sm font-semibold text-white transition hover:bg-slate-800"
            onClick={() => openInvite()}
          >
            <UserPlus className="h-4 w-4" /> Invite account
          </button>
        </div>

        <div className="grid gap-2 border-b border-slate-200 p-3 md:grid-cols-[minmax(240px,1fr)_180px_170px] dark:border-white/10">
          <label className="relative">
            <span className="sr-only">Search accounts</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              aria-label="Search accounts"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-950 outline-none focus:border-slate-500 dark:border-white/15 dark:bg-slate-950 dark:text-white"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search accounts by name or email"
            />
          </label>
          <select
            aria-label="Filter accounts by role"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-slate-950 dark:text-white"
            value={roleFilter}
            onChange={(event) => setRoleFilter(event.target.value as typeof roleFilter)}
          >
            <option value="all">All roles</option>
            {roleOptions.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
          </select>
          <select
            aria-label="Filter accounts by status"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-slate-950 dark:text-white"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as typeof statusFilter)}
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="unlinked">Needs linking</option>
          </select>
        </div>

        {profileId ? <Link className="inline-flex min-h-11 items-center text-sm font-semibold underline" to="/dashboard/admin/users">Show all accounts</Link> : null}
      {notice ? <p className="border-b border-emerald-100 bg-emerald-50 px-4 py-2 text-sm font-medium text-emerald-800">{notice}</p> : null}
        {actionError ? <p className="border-b border-red-100 bg-red-50 px-4 py-2 text-sm font-medium text-red-800">{actionError}</p> : null}
        {directory.loading ? <div className="p-4"><LoadingState title="Loading accounts" description="Combining profiles and Supabase Auth identities…" /></div> : null}
        {directory.error ? <div className="p-4"><ErrorState title="Accounts unavailable" description={directory.error} onRetry={() => void directory.reload()} dashboardHref="/dashboard/admin" /></div> : null}

        {!directory.loading && !directory.error ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] border-collapse">
              <thead className="border-b border-slate-200 bg-slate-50/80 dark:border-white/10 dark:bg-white/[0.03]">
                <tr>
                  <th className={tableHeader}>Name</th>
                  <th className={tableHeader}>Role</th>
                  <th className={tableHeader}>Account status</th>
                  <th className={tableHeader}>Invitation</th>
                  <th className={tableHeader}>Last sign-in</th>
                  <th className={`${tableHeader} w-16 text-right`}>Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-white/[0.07]">
                {filteredAccounts.map((account) => (
                  <tr key={account.key} className="hover:bg-slate-50/70 dark:hover:bg-white/[0.03]">
                    <td className={tableCell}>
                      <div className="font-semibold text-slate-950 dark:text-white">{account.fullName || 'Unnamed account'}</div>
                      <div className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{account.email || 'No email on record'}</div>
                    </td>
                    <td className={tableCell}>{account.role ? roleLabels[account.role] : 'Unassigned'}</td>
                    <td className={tableCell}><Pill value={account.accountStatus} /></td>
                    <td className={tableCell}><InvitationLabel account={account} /></td>
                    <td className={tableCell}>{formatDate(account.lastSignInAt)}</td>
                    <td className={`${tableCell} text-right`}>
                      <AccountActions
                        account={account}
                        busy={busy}
                        isCurrentUser={account.authUserId === auth.session?.user.id}
                        onInvite={() => openInvite(account)}
                        onLink={() => openLink(account)}
                        onReset={() => void runAction(() => sendManagedPasswordReset(account.profileId!), 'Password reset email sent.')}
                        onResend={() => void runAction(async () => {
                          const result = await resendManagedInvitation(account.profileId!);
                          if (result.inviteUrl && navigator.clipboard) await navigator.clipboard.writeText(result.inviteUrl).catch(() => {});
                        }, 'A fresh invitation link has been generated and copied when permitted.')}
                        onActivate={() => void runAction(() => setManagedAccountStatus(account.profileId!, 'active'), `${account.fullName} is active again.`)}
                        onSuspend={() => suspend(account)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {filteredAccounts.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-500">No accounts match these filters.</div>
            ) : null}
          </div>
        ) : null}
      </section>

      {inviteDraft ? (
        <Modal title={inviteDraft.profileId ? 'Invite this profile' : 'Invite account'} onClose={() => setInviteDraft(null)}>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={(event) => void submitInvite(event)}>
            <FormField label="Role">
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-slate-950 dark:text-white"
                value={inviteDraft.role}
                disabled={Boolean(inviteDraft.profileId || inviteDraft.guardianId)}
                onChange={(event) => setInviteDraft((current) => current ? { ...current, role: event.target.value as ManagedAccountRole } : current)}
              >
                {roleOptions.map((role) => <option key={role} value={role}>{roleLabels[role]}</option>)}
              </select>
            </FormField>
            <FormField label="Invitation method">
              <select
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-slate-950 dark:text-white"
                value={inviteDraft.mode}
                onChange={(event) => setInviteDraft((current) => current ? { ...current, mode: event.target.value as InviteDraft['mode'] } : current)}
              >
                <option value="invite">Email invitation</option>
                <option value="create">Temporary password</option>
              </select>
            </FormField>
            <FormField label="Full name"><TextInput required value={inviteDraft.fullName} onChange={(event) => setInviteDraft((current) => current ? { ...current, fullName: event.target.value } : current)} /></FormField>
            <FormField label="Email"><TextInput required type="email" value={inviteDraft.email} onChange={(event) => setInviteDraft((current) => current ? { ...current, email: event.target.value } : current)} /></FormField>
            {inviteDraft.mode === 'create' ? (
              <div className="sm:col-span-2">
                <FormField label="Temporary password" hint="At least 10 characters. Learners are required to replace it on first sign-in.">
                  <TextInput required minLength={10} type="password" value={inviteDraft.password} onChange={(event) => setInviteDraft((current) => current ? { ...current, password: event.target.value } : current)} />
                </FormField>
              </div>
            ) : null}
            <div className="flex justify-end gap-2 sm:col-span-2">
              <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={() => setInviteDraft(null)}>Cancel</button>
              <button disabled={busy} type="submit" className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
                <Send className="h-4 w-4" /> {busy ? 'Inviting…' : 'Invite'}
              </button>
            </div>
          </form>
        </Modal>
      ) : null}

      {linkDraft ? (
        <Modal title="Link authentication account" onClose={() => setLinkDraft(null)}>
          <form className="grid gap-4" onSubmit={(event) => void submitLink(event)}>
            <p className="text-sm leading-6 text-slate-600 dark:text-slate-300">Link <strong>{linkDraft.label}</strong> without creating another identity.</p>
            {linkDraft.target === 'profile' ? (
              <FormField label="Available Auth account">
                <select required className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-slate-950 dark:text-white" value={linkDraft.authUserId} onChange={(event) => setLinkDraft((current) => current ? { ...current, authUserId: event.target.value } : current)}>
                  <option value="">Choose account</option>
                  {(directory.data?.unlinkedAuthUsers ?? []).map((item) => <option key={item.authUserId} value={item.authUserId ?? ''}>{item.email ?? item.fullName}</option>)}
                </select>
              </FormField>
            ) : (
              <FormField label="Available profile">
                <select required className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-white/15 dark:bg-slate-950 dark:text-white" value={linkDraft.profileId} onChange={(event) => setLinkDraft((current) => current ? { ...current, profileId: event.target.value } : current)}>
                  <option value="">Choose profile</option>
                  {(directory.data?.unlinkedProfiles ?? []).map((item) => <option key={item.profileId} value={item.profileId ?? ''}>{item.fullName} · {item.email}</option>)}
                </select>
              </FormField>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold" onClick={() => setLinkDraft(null)}>Cancel</button>
              <button disabled={busy || !linkDraft.profileId || !linkDraft.authUserId} type="submit" className="inline-flex items-center gap-2 rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"><Link2 className="h-4 w-4" /> Link account</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </DashboardShell>
  );
}

function CompactMetric({ label, value }: { label: string; value: number }) {
  return <div><span className="font-semibold text-slate-950 dark:text-white">{value}</span> <span className="text-slate-500 dark:text-slate-400">{label.toLowerCase()}</span></div>;
}

function Pill({ value }: { value: AccountState }) {
  const style = value === 'active'
    ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300'
    : value === 'suspended'
      ? 'bg-red-50 text-red-700 dark:bg-red-500/10 dark:text-red-300'
      : 'bg-amber-50 text-amber-800 dark:bg-amber-500/10 dark:text-amber-200';
  return <span className={`inline-flex rounded-full px-2 py-1 text-[11px] font-semibold ${style}`}>{value === 'unlinked' ? 'Needs linking' : titleCase(value)}</span>;
}

function InvitationLabel({ account }: { account: ManagedAccountRow }) {
  if (account.invitationStatus === 'accepted') return <span className="text-emerald-700 dark:text-emerald-300">Accepted</span>;
  if (account.invitationStatus === 'invited') return <span title={formatDate(account.invitedAt)}>Invited</span>;
  if (account.invitationStatus === 'auth_only') return <span className="text-amber-700 dark:text-amber-300">Auth only</span>;
  if (account.invitationStatus === 'contact_only') return <span className="text-slate-500">Contact only</span>;
  return <span className="text-slate-500">Not invited</span>;
}

function AccountActions({ account, busy, isCurrentUser, onInvite, onLink, onReset, onResend, onActivate, onSuspend }: {
  account: ManagedAccountRow;
  busy: boolean;
  isCurrentUser: boolean;
  onInvite: () => void;
  onLink: () => void;
  onReset: () => void;
  onResend: () => void;
  onActivate: () => void;
  onSuspend: () => void;
}) {
  const canManage = Boolean(account.profileId && account.authUserId);
  return (
    <details className="relative inline-block text-left" data-account-menu>
      <summary className="list-none rounded-md p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-950 dark:hover:bg-white/10 dark:hover:text-white" aria-label={`Actions for ${account.fullName}`}>
        <MoreHorizontal className="h-4 w-4" />
      </summary>
      <div className="absolute right-0 z-20 mt-1 w-52 rounded-lg border border-slate-200 bg-white p-1 text-left text-sm shadow-xl dark:border-white/10 dark:bg-slate-900">
        {!account.authUserId && account.email ? <MenuButton icon={Send} label="Send invitation" onClick={onInvite} disabled={busy} /> : null}
        {(account.profileId && !account.authUserId) || (!account.profileId && account.authUserId) ? <MenuButton icon={Link2} label="Link account" onClick={onLink} disabled={busy} /> : null}
        {account.invitationStatus === 'invited' ? <MenuButton icon={RefreshCw} label="Resend invitation" onClick={onResend} disabled={busy} /> : null}
        {canManage ? <MenuButton icon={KeyRound} label="Send password reset" onClick={onReset} disabled={busy} /> : null}
        {canManage && account.accountStatus === 'suspended' ? <MenuButton icon={CheckCircle2} label="Activate account" onClick={onActivate} disabled={busy} /> : null}
        {canManage && account.accountStatus === 'active' ? <MenuButton icon={Ban} label={isCurrentUser ? 'Cannot suspend yourself' : 'Suspend account'} onClick={onSuspend} disabled={busy || isCurrentUser} danger /> : null}
      </div>
    </details>
  );
}

function MenuButton({ icon: Icon, label, onClick, disabled, danger = false }: {
  icon: typeof Ban;
  label: string;
  onClick: () => void;
  disabled: boolean;
  danger?: boolean;
}) {
  return <button type="button" disabled={disabled} className={`flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-left disabled:cursor-not-allowed disabled:opacity-40 ${danger ? 'text-red-700 hover:bg-red-50 dark:text-red-300 dark:hover:bg-red-500/10' : 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-white/10'}`} onClick={onClick}><Icon className="h-4 w-4" />{label}</button>;
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/55 p-4" role="dialog" aria-modal="true" aria-label={title}>
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white p-5 shadow-2xl dark:border-white/10 dark:bg-slate-900">
        <div className="mb-5 flex items-center justify-between gap-3">
          <h2 className="text-lg font-semibold text-slate-950 dark:text-white">{title}</h2>
          <button type="button" className="rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10" aria-label="Close dialog" onClick={onClose}><X className="h-4 w-4" /></button>
        </div>
        {children}
      </div>
    </div>
  );
}

function formatDate(value: string | null) {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date);
}

function titleCase(value: string) {
  return value.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}
