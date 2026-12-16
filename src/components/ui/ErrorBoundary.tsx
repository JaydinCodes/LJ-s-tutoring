import type { ErrorInfo, ReactNode } from 'react';
import { Component } from 'react';
import { captureAppError } from '../../lib/monitoring/errorReporting';

type ErrorBoundaryState = {
  error: Error | null;
};

export class ErrorBoundary extends Component<{ children: ReactNode }, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    if (typeof console !== 'undefined' && typeof console.error === 'function') {
      console.error('[Project Odysseus] App render error', error, info);
    }
    captureAppError(error, {
      featureArea: 'app',
      action: 'render_error',
      metadata: {
        component_stack: info.componentStack,
      },
    });
  }

  render() {
    if (this.state.error) {
      return (
        <main className="min-h-screen bg-slate-100 p-4 text-slate-950">
          {/* The root fallback must work even if dashboard modules fail to load. */}
          <div role="alert" className="mx-auto mt-20 max-w-2xl rounded-xl bg-white p-6">
            <h1 className="text-xl font-semibold">Portal screen unavailable</h1>
            <p className="my-4">This screen hit an unexpected error. Try again or refresh the page.</p>
            <button type="button" className="rounded-lg bg-slate-950 px-4 py-3 text-white" onClick={() => this.setState({ error: null })}>
              Try again
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
