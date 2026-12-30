import type { FormEvent } from 'react';
import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { AccountShell } from './AccountShell';
import { PasswordField } from './PasswordField';
import { FormField, TextInput } from '../../components/ui/FormField';
import { useAuth } from './AuthProvider';
import { sendMagicLink, signInWithPassword, signOut, updateRecoveredPassword } from './authService';
import { getPostLoginPath } from './roles';

export function LoginRoute() {
  const auth = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [pending, setPending] = useState<'password' | 'link' | 'recovery' | 'signout' | null>(null);
  const busy = pending !== null;
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [recoveryPassword, setRecoveryPassword] = useState('');
  const [recoveryConfirmation, setRecoveryConfirmation] = useState('');

  const [isRecoveryFlow, setIsRecoveryFlow] = useState(() =>
    new URLSearchParams(window.location.search).has('recovery') || window.location.hash.includes('type=recovery')
  );

  const requestedPath = typeof location.state === 'object' && location.state && 'from' in location.state
    ? String(location.state.from)
    : null;

  const isOperationalBlocked = Boolean(
    auth.profile &&
    auth.operationalAccess === 'blocked'
  );

  const invitedRole = auth.status === 'missing_profile' ? auth.session?.user.app_metadata?.onboarding_role : null;
  if (!isRecoveryFlow && (invitedRole === 'student' || invitedRole === 'tutor')) {
    return <Navigate to={`/onboarding/${invitedRole}`} replace />;
  }

  if (auth.profile && !isOperationalBlocked && !isRecoveryFlow) {
    return <Navigate to={getPostLoginPath(auth.profile.role, requestedPath)} replace />;
  }

  async function submitPassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setPending('password');
    setMessage(null);
    setError(null);
    try {
      await signInWithPassword(email.trim(), password);
      await auth.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not sign in.');
    } finally {
      setPending(null);
    }
  }

  async function submitMagicLink() {
    setPending('link');
    setMessage(null);
    setError(null);
    try {
      await sendMagicLink(email.trim());
      setMessage('Magic link sent. Check your email and return to this page after confirming.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not send magic link.');
    } finally {
      setPending(null);
    }
  }

  async function submitRecovery(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (recoveryPassword.length < 10) {
      setError('Use at least 10 characters for your new password.');
      return;
    }
    if (recoveryPassword !== recoveryConfirmation) {
      setError('The passwords do not match.');
      return;
    }
    setPending('recovery');
    setError(null);
    try {
      await updateRecoveredPassword(recoveryPassword);
      await auth.refresh();
      setIsRecoveryFlow(false);
      void navigate('/dashboard/login', { replace: true, state: location.state });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update your password.');
    } finally {
      setPending(null);
    }
  }

  const title = isRecoveryFlow ? 'Set a new password' : isOperationalBlocked ? 'Account access restricted' : 'Dashboard access';
  return (
    <AccountShell title={title} description={isRecoveryFlow ? 'Choose a private password with at least 10 characters.' : isOperationalBlocked ? undefined : 'Sign in with the email address linked to your tutoring account.'}>
      {isRecoveryFlow ? (
        auth.session ? <form className="studio-form" onSubmit={submitRecovery}>
          <PasswordField label="New password" autoComplete="new-password" minLength={10} required value={recoveryPassword} onChange={event => setRecoveryPassword(event.target.value)} />
          <PasswordField label="Confirm new password" autoComplete="new-password" minLength={10} required value={recoveryConfirmation} onChange={event => setRecoveryConfirmation(event.target.value)} />
          <Button disabled={busy} type="submit">{busy ? 'Saving…' : 'Update password'}</Button>
        </form> : auth.loading
          ? <p className="studio-feedback" role="status">Checking your recovery link…</p>
          : <div className="studio-form">
            <p className="studio-feedback" role="status">Open the latest recovery link from your email, or return to sign in.</p>
            <Button type="button" onClick={() => {
              setIsRecoveryFlow(false);
              void navigate('/dashboard/login', { replace: true, state: location.state });
            }}>Back to sign in</Button>
          </div>
      ) : isOperationalBlocked ? (
        <div className="studio-form">
          <p>This account is currently restricted. Contact the tutoring team for help with access.</p>
          <Button type="button" disabled={busy} onClick={async () => {
            setPending('signout');
            setError(null);
            try { await signOut(); await auth.refresh(); }
            catch { setError('Could not sign out. Check your connection and try again.'); }
            finally { setPending(null); }
          }}>{busy ? 'Signing out…' : 'Sign out'}</Button>
        </div>
      ) : (
        <form className="studio-form" onSubmit={submitPassword}>
          {!auth.configured && <p role="alert" className="studio-feedback">Sign-in is temporarily unavailable. Contact the tutoring team for help.</p>}
          <FormField label="Email">
            <TextInput autoComplete="email" inputMode="email" name="email" required type="email" value={email} onChange={event => setEmail(event.target.value)} placeholder="you@example.com" />
          </FormField>
          <PasswordField label="Password" autoComplete="current-password" name="password" required value={password} onChange={event => setPassword(event.target.value)} />
          <Button disabled={busy || !auth.configured} type="submit">{pending === 'password' ? 'Signing in…' : 'Sign in'}</Button>
          <Button variant="secondary" type="button" disabled={busy || !auth.configured} onClick={event => {
            const input = event.currentTarget.form?.elements.namedItem('email');
            if (input instanceof HTMLInputElement && input.reportValidity()) void submitMagicLink();
          }}>{pending === 'link' ? 'Sending link…' : 'Send magic link'}</Button>
        </form>
      )}
      {message && !isOperationalBlocked && <p role="status" className="studio-feedback studio-success">{message}</p>}
      {(error || auth.error) && <p role="alert" className="studio-feedback studio-error">{error || auth.error}</p>}
      <div className="studio-assistance">
        <h2>{isRecoveryFlow || isOperationalBlocked ? 'Need help with access?' : 'New to Project Odysseus?'}</h2>
        {isRecoveryFlow || isOperationalBlocked
          ? <p>The tutoring team can help you regain access.</p>
          : <p>Open your invitation email to get started. Forgot your password? Use a magic link or ask the team for a reset.</p>}
        <a href="/#enquiry">Enquire or get account help <span aria-hidden="true">↗</span></a>
      </div>
    </AccountShell>
  );
}
