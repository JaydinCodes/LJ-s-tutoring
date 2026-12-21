import { Bell, Moon, Monitor, Sun } from 'lucide-react';
import { useEffect, useState } from 'react';
import discoveryStyles from '../students/student-discovery.css?inline';
import { DashboardShell, useDashboardSignOut } from '../../components/dashboard/DashboardShell';
import { Card } from '../../components/ui/Card';
import { useAuth } from '../auth/AuthProvider';
import { applyTheme, preferenceKey, readPreferences, type PortalPreferences } from './portalPreferences';

const themes = [{ value: 'system', label: 'Use device setting', icon: Monitor }, { value: 'light', label: 'Light', icon: Sun }, { value: 'dark', label: 'Dark', icon: Moon }] as const;

function StudentAccount() {
  const { profile, refresh } = useAuth();
  const { handleSignOut, isSigningOut, signOutError } = useDashboardSignOut(refresh);
  return <section className="settings-section">
    <div><h2>Account</h2><p>Student portal</p></div>
    <div>
      <strong>{profile?.full_name}</strong>
      <p>{profile?.email}</p>
      <button type="button" disabled={isSigningOut} onClick={() => void handleSignOut()}>
        {isSigningOut ? 'Signing out…' : 'Sign out of this device'}
      </button>
      {signOutError && <p role="alert">{signOutError}</p>}
    </div>
  </section>;
}

export function PortalSettingsRoute({ role }: { role: 'student' | 'tutor' }) {
  const auth = useAuth();
  const [preferences, setPreferences] = useState(() => readPreferences(auth.profile?.id));

  const [feedback, setFeedback] = useState<'saved' | 'error' | null>(null);
  useEffect(() => {
    const restored = readPreferences(auth.profile?.id);
    setFeedback(null);
    setPreferences(restored);
    applyTheme(restored.theme);
  }, [auth.profile?.id]);

  function save(next: PortalPreferences) {
    if (!auth.profile?.id) {
      setFeedback('error');
      return;
    }
    try {
      window.localStorage.setItem(preferenceKey(auth.profile.id), JSON.stringify(next));
      setPreferences(next);
      applyTheme(next.theme);
      setFeedback('saved');
    } catch {
      setFeedback('error');
    }
  }

  const status = feedback === 'error'
    ? <p role="alert">Could not save your choice. Allow storage in this browser and try again.</p>
    : <p role="status">{feedback === 'saved' && 'Saved on this device.'}</p>;

  if (role === 'student') {
    return <DashboardShell title="Settings" subtitle="Your account and preferences on this device." section={role}>
      <div className="discovery">
        <style>{discoveryStyles}</style>
        <StudentAccount />
        <section className="settings-section">
          <div><h2>Appearance</h2><p>Use your device setting to follow changes between light and dark mode.</p></div>
          <fieldset>
            <legend className="sr-only">Colour theme</legend>
            {themes.map(({ value, label, icon: Icon }) => (
              <label key={value}>
                <Icon aria-hidden="true" />{label}
                <input type="radio" name="theme" value={value} checked={preferences.theme === value}
                  onChange={() => save({ ...preferences, theme: value })} />
              </label>
            ))}
          </fieldset>
        </section>
        <section className="settings-section">
          <div><h2>Notifications</h2><p>This browser stores your reminder preference. It does not subscribe you to email or push notifications.</p></div>
          <label><Bell aria-hidden="true" />Assignment reminders
            <input aria-label="Enable assignment reminders" checked={preferences.assignmentReminders} type="checkbox"
              onChange={event => save({ ...preferences, assignmentReminders: event.target.checked })} />
          </label>
        </section>
        {status}
      </div>
    </DashboardShell>;
  }
  return (
    <DashboardShell title="Settings" subtitle="Control your tutor portal preferences on this device." section={role}>
      <Card>
        <h2 className="text-xl font-semibold text-slate-950 dark:text-white">Notifications</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Choose whether assignment reminders appear in this browser.</p>
        <label className="mt-5 flex min-h-14 cursor-pointer items-center justify-between gap-4 rounded-xl border border-slate-200 p-4 dark:border-white/10">
          <span className="flex items-center gap-3"><Bell className="h-5 w-5 text-brand-aegean dark:text-brand-gold" aria-hidden="true" /><span><span className="block font-semibold text-slate-950 dark:text-white">Assignment reminders</span><span className="text-sm text-slate-600 dark:text-slate-300">Due dates and newly assigned work</span></span></span>
          <input aria-label="Enable assignment reminders" checked={preferences.assignmentReminders} className="h-5 w-5 accent-slate-950" type="checkbox" onChange={(event) => save({ ...preferences, assignmentReminders: event.target.checked })} />
        </label>
      </Card>
      <Card>
        <h2 className="text-xl font-semibold text-slate-950 dark:text-white">Appearance</h2>
        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">Your choice is saved for this account on this device.</p>
        <div className="mt-5 flex flex-wrap gap-3" role="radiogroup" aria-label="Colour theme">
          {themes.map(({ value, label: optionLabel, icon: Icon }) => (
            <button aria-checked={preferences.theme === value} className={`min-h-11 rounded-full border px-4 text-sm font-semibold ${preferences.theme === value ? 'border-academy-navy bg-academy-navy text-white dark:border-academy-gold dark:bg-academy-gold dark:text-academy-navy' : 'border-slate-300 bg-white text-slate-800 dark:border-white/15 dark:bg-slate-950 dark:text-slate-200'}`} key={value} role="radio" type="button" onClick={() => save({ ...preferences, theme: value })}>
              <Icon className="mr-2 inline h-4 w-4" aria-hidden="true" />{optionLabel}
            </button>
          ))}
        </div>
      </Card>
      {feedback === 'error' && status}
    </DashboardShell>
  );
}
