import React, { lazy, Suspense } from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter, useLocation } from 'react-router-dom';
import { ErrorBoundary } from '../components/ui/ErrorBoundary';
import { initErrorReporting } from '../lib/monitoring/errorReporting';
import '../styles/tailwind.css';
import '../features/students/student-record.css';

const PortalApp = lazy(() => import('./PortalApp').then((module) => ({ default: module.PortalApp })));
const PublicApp = lazy(() => import('./PublicApp').then((module) => ({ default: module.PublicApp })));

function isPortalRoute(pathname: string) {
  return /^(?:\/dashboard|\/student|\/login|\/onboarding)(?:\/|$)/.test(pathname);
}

function AppShell() {
  const { pathname } = useLocation();
  return isPortalRoute(pathname) ? <PortalApp /> : <PublicApp />;
}

function AppBootFallback() {
  return <main className="min-h-screen bg-brand-parchment dark:bg-slate-950" aria-busy="true"><p className="sr-only" role="status">Loading Project Odysseus</p></main>;
}

initErrorReporting();

const rootNode = document.getElementById('root');

if (!rootNode) {
  throw new Error('root element not found');
}

// Static production documents include search-engine fallback content. Do not
// expose that unhydrated copy as a visible flash while the app bundle starts.
rootNode.classList.remove('app-booting');

ReactDOM.createRoot(rootNode).render(
  <React.StrictMode>
    <BrowserRouter>
      <ErrorBoundary>
        <Suspense fallback={<AppBootFallback />}>
          <AppShell />
        </Suspense>
      </ErrorBoundary>
    </BrowserRouter>
  </React.StrictMode>,
);
