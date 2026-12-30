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
      if (!email) throw new Error('Your account email is unavailable. Return to sign in or contact the tutoring team.');
      const client = requireSupabase();
      if (!saved) {
        const result = await client.functions.invoke<{ ok: boolean }>('complete-temporary-password', { body: { password: submittedPassword } });
        if (result.error || !result.data?.ok) throw new Error('Could not update your password. Try again or contact the tutoring team.');
        setSaved(true);
        setPassword('');
        setConfirmation('');
      }
      // The admin password update can revoke refresh tokens. Establish a fresh
      // session with the new password instead of refreshing a revoked session.
      const signedIn = await client.auth.signInWithPassword({ email, password: submittedPassword });
      setPassword('');
      if (signedIn.error || !signedIn.data.session) {
        setError('Your password was saved. Enter your new password to sign in again.');
        return;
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
        {saved ? <>
          <p role="status">Password saved. Sign in with your new password to continue.</p>
          <PasswordField label="New password" autoComplete="current-password" required minLength={10} value={password} onChange={event => setPassword(event.target.value)} />
        </> : <>
          <PasswordField label="New password" autoComplete="new-password" required minLength={10} value={password} onChange={event => setPassword(event.target.value)} />
          <PasswordField label="Confirm new password" autoComplete="new-password" required minLength={10} value={confirmation} onChange={event => setConfirmation(event.target.value)} />
        </>}
        <Button disabled={busy} type="submit">
          {saved ? busy ? 'Signing in…' : 'Sign in with new password' : busy ? 'Updating password…' : 'Save password and continue'}
        </Button>
        {error && <p className="studio-feedback studio-error" role="alert">{error}</p>}
      </form>
    </AccountShell>
  );
}
