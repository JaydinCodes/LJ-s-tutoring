import type { FormEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { AccountShell } from '../auth/AccountShell';
import { Button } from '../../components/ui/Button';
import { Card } from '../../components/ui/Card';
import { FormField, TextInput } from '../../components/ui/FormField';
import type { UserRole } from '../../types/lms';
import { useAuth } from '../auth/AuthProvider';
import { getDashboardPath } from '../auth/authService';
import { completeStudentOnboarding, completeTutorOnboarding } from './onboardingMutations';

export function OnboardingRoute({ role }: { role: Extract<UserRole, 'student' | 'tutor'> }) {
  const auth = useAuth();
  if (auth.loading) {
    if (role === 'student') return <AccountShell title="Set up your learner profile"><p className="studio-feedback" role="status">Checking your invitation…</p></AccountShell>;
    return <OnboardingShell role={role}><Card>Checking your session...</Card></OnboardingShell>;
  }

  if (!auth.configured) {
    if (role === 'student') return <AccountShell title="Onboarding temporarily unavailable"><p className="studio-feedback" role="alert">Account setup is unavailable. <a href="/#enquiry">Contact the tutoring team</a> for help.</p></AccountShell>;
    return <OnboardingShell role={role}><SetupRequired /></OnboardingShell>;
  }

  if (!auth.session) {
    return <Navigate to="/dashboard/login" replace state={{ from: `/onboarding/${role}` }} />;
  }

  if (auth.profile) {
    return <Navigate to={getDashboardPath(auth.profile.role)} replace />;
  }

  return <OnboardingForm key={`${role}:${auth.session.user.id}`} role={role} />;
}

function OnboardingForm({ role }: { role: 'student' | 'tutor' }) {
  const auth = useAuth();
  const initialName = auth.session?.user.user_metadata?.full_name;
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const stepHeading = useRef<HTMLHeadingElement>(null);
  useEffect(() => { stepHeading.current?.focus(); }, [step]);
  const [fullName, setFullName] = useState(typeof initialName === 'string' ? initialName : '');
  const [phone, setPhone] = useState('');
  const [grade, setGrade] = useState('');
  const [school, setSchool] = useState('');
  const [parentName, setParentName] = useState('');
  const [parentContact, setParentContact] = useState('');
  const [subjects, setSubjects] = useState('');
  const [grades, setGrades] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    if (role === 'student' && step < 2) {
      if (step === 0 && (!fullName.trim() || !grade.trim())) {
        setError('Enter your full name and grade to continue.');
        return;
      }
      setError(null);
      setStep(step + 1);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (role === 'student') {
        await completeStudentOnboarding({ fullName, phone, grade, school, parentName, parentContact });
      } else {
        await completeTutorOnboarding({ fullName, phone, subjects, grades });
      }
      await auth.refresh();
      await navigate(getDashboardPath(role), { replace: true });
    } catch (err) {
      if (err && typeof err === 'object' && 'message' in err && err.message === 'onboarding_invitation_required') {
        setError('An invitation is required. Check the email you signed in with or contact the tutoring team.');
      } else {
        setError(err instanceof Error ? err.message : 'Could not complete onboarding. Check your connection and try again.');
      }
    } finally {
      setBusy(false);
    }
  }

  if (role === 'student') {
    const titles = ['Learner profile', 'Contact and guardian information', 'Review and complete'];
    return <AccountShell title="Set up your learner profile" description="Confirm your details to open your learning space.">
      <ol className="studio-steps" aria-label="Onboarding progress">
        {['Profile', 'Contact', 'Review'].map((label, index) => <li key={label} aria-current={index === step ? 'step' : undefined} data-complete={index < step}>
          <span>{index + 1}</span>{label}
        </li>)}
      </ol>
      <h2 className="studio-step-heading" ref={stepHeading} tabIndex={-1}>{titles[step]}</h2>
      <form className="studio-form" onSubmit={submit}>
        {step === 0 && <>
          <FormField label="Full name"><TextInput required autoComplete="name" value={fullName} onChange={event => setFullName(event.target.value)} /></FormField>
          <FormField label="Grade"><TextInput required placeholder="e.g. Grade 9" value={grade} onChange={event => setGrade(event.target.value)} /></FormField>
          <FormField label="School (optional)"><TextInput value={school} onChange={event => setSchool(event.target.value)} /></FormField>
        </>}
        {step === 1 && <>
          <FormField label="Your phone (optional)"><TextInput type="tel" autoComplete="tel" value={phone} onChange={event => setPhone(event.target.value)} /></FormField>
          <FormField label="Parent or guardian (optional)"><TextInput value={parentName} onChange={event => setParentName(event.target.value)} /></FormField>
          <FormField label="Guardian contact (optional)"><TextInput value={parentContact} onChange={event => setParentContact(event.target.value)} /></FormField>
        </>}
        {step === 2 && <dl className="studio-review">
          {[['Full name', fullName], ['Grade', grade], ['School', school], ['Your phone', phone], ['Parent or guardian', parentName], ['Guardian contact', parentContact]].map(([label, value]) =>
            <div key={label}><dt>{label}</dt><dd>{value.trim() || 'Not provided'}</dd></div>)}
        </dl>}
        {error && <p className="studio-feedback studio-error" role="alert">{error}</p>}
        <div className="studio-step-actions">
          {step > 0 && <Button variant="secondary" type="button" disabled={busy} onClick={() => { setError(null); setStep(step - 1); }}>Back</Button>}
          <Button type="submit" disabled={busy}>{busy ? 'Saving…' : step === 2 ? 'Complete onboarding' : 'Continue'}</Button>
        </div>
      </form>
    </AccountShell>;
  }

  return (
    <OnboardingShell role={role}>
      <Card>
        <h2 className="text-2xl font-semibold tracking-tight">Tutor onboarding</h2>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Complete your details so we can prepare your {role} dashboard.
        </p>
        <form className="mt-5 grid gap-4 md:grid-cols-2" onSubmit={(event) => void submit(event)}>
          <FormField label="Full name">
            <TextInput required value={fullName} onChange={(event) => setFullName(event.target.value)} />
          </FormField>
          <FormField label="Phone">
            <TextInput value={phone} onChange={(event) => setPhone(event.target.value)} />
          </FormField>

          <FormField label="Subjects" hint="Comma-separated list, for example: Mathematics, Physical Sciences">
            <TextInput required value={subjects} onChange={(event) => setSubjects(event.target.value)} />
          </FormField>
          <FormField label="Grades" hint="Comma-separated list, for example: Grade 10, Grade 11, Grade 12">
            <TextInput required value={grades} onChange={(event) => setGrades(event.target.value)} />
          </FormField>

          <div className="flex flex-wrap items-center gap-3 md:col-span-2">
            <button disabled={busy} className="rounded-lg bg-slate-950 px-4 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60" type="submit">
              {busy ? 'Saving...' : 'Complete onboarding'}
            </button>
            {error ? <p className="text-sm font-semibold text-red-700">{error}</p> : null}
          </div>
        </form>
      </Card>
    </OnboardingShell>
  );
}

function OnboardingShell({ role, children }: { role: string; children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-slate-100 px-4 py-10 text-slate-950">
      <div className="mx-auto max-w-4xl">
        <Link className="text-sm font-semibold text-slate-600 underline" to="/dashboard/login/">Back to sign in</Link>
        <h1 className="mt-6 text-4xl font-semibold tracking-tight">Set up your {role} profile.</h1>
        <div className="mt-6">{children}</div>
      </div>
    </main>
  );
}

function SetupRequired() {
  return (
    <Card>
      <h2 className="text-xl font-semibold text-slate-950">Onboarding temporarily unavailable</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        We cannot complete account setup right now. Please contact support if you need urgent access.
      </p>
    </Card>
  );
}
