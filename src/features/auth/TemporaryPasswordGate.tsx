import type { FormEvent, ReactNode } from 'react';
import { useState } from 'react';
import { Button } from '../../components/ui/Button';
import { AccountShell } from './AccountShell';
import { PasswordField } from './PasswordField';
import { requireSupabase } from '../../lib/supabase/client';
import { useAuth } from './AuthProvider';

export function TemporaryPasswordGate({ children }: { children: ReactNode }) {
  const auth = useAuth();
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!auth.mustChangeTemporaryPassword) return <>{children}</>;

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (!saved && password !== confirmation) {
      setError('The passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    const submittedPassword = password;
    const email = auth.session?.user.email ?? auth.profile?.email ?? '';
    try {
      if (!saved) {
        const result = await requireSupabase().functions.invoke<{ ok: boolean }>('complete-temporary-password', { body: { password: submittedPassword } });
        if (result.error || !result.data?.ok) throw new Error('Could not update your password. Try again or contact the tutoring team.');
        setSaved(true);
        setPassword('');
        setConfirmation('');
      }
      const client = requireSupabase();
      const refreshed = await client.auth.refreshSession();
      if (refreshed.error || !refreshed.data.session) {
        const errorStatus = typeof refreshed.error?.status === 'number' ? refreshed.error.status : 0;
        const errorMessage = refreshed.error?.message ?? '';
        const revokedByPasswordUpdate =
          errorStatus === 400
          || errorStatus === 401
          || /refresh[_\s-]*token|invalid.*token/i.test(errorMessage);
        if (revokedByPasswordUpdate && email && submittedPassword) {
          const signedIn = await client.auth.signInWithPassword({ email, password: submittedPassword });
          if (signedIn.error || !signedIn.data.session) {
            setError('Your password was saved. Sign in with your new password to continue.');
            return;
          }
        } else {
          setError('Your password was saved. Check your connection and try again to refresh your session.');
          return;
        }
      }
      await auth.refresh();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not update your password.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <AccountShell title="Choose your own password" description="Your temporary password has worked. Choose a private password with at least 10 characters to continue.">
      <form className="studio-form" onSubmit={submit}>
        {saved ? <p role="status">Password saved. Refresh your session to continue.</p> : <>
          <PasswordField label="New password" autoComplete="new-password" required minLength={10} value={password} onChange={event => setPassword(event.target.value)} />
          <PasswordField label="Confirm new password" autoComplete="new-password" required minLength={10} value={confirmation} onChange={event => setConfirmation(event.target.value)} />
        </>}
        <Button disabled={busy} type="submit">
          {saved ? busy ? 'Refreshing…' : 'Refresh session' : busy ? 'Updating password…' : 'Save password and continue'}
        </Button>
        {error && <p className="studio-feedback studio-error" role="alert">{error}</p>}
      </form>
    </AccountShell>
  );
}
