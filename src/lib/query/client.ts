import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { captureAppError } from '../monitoring/errorReporting';

function isExpectedClientError(error: unknown): boolean {
  const message = error instanceof Error
    ? error.message
    : typeof error === 'object' && error && 'message' in error && typeof error.message === 'string'
      ? error.message
      : '';
  const normalized = message.toLowerCase();
  return (
    normalized.includes('jwt expired')
    || normalized.includes('invalid login credentials')
    || normalized.includes('row-level security')
    || normalized.includes('permission denied')
    || normalized.includes('already exists')
    || normalized.includes('duplicate')
  );
}

export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError(error, query) {
      if (isExpectedClientError(error)) return;
      const key = Array.isArray(query.queryKey) ? String(query.queryKey[0] ?? 'query') : 'query';
      captureAppError(error, {
        action: `query:${key}`,
      });
    },
  }),
  mutationCache: new MutationCache({
    onError(error, _variables, _context, mutation) {
      if (isExpectedClientError(error)) return;
      const key = Array.isArray(mutation.options.mutationKey)
        ? String(mutation.options.mutationKey[0] ?? 'mutation')
        : 'mutation';
      captureAppError(error, {
        action: `mutation:${key}`,
      });
    },
  }),
  defaultOptions: {
    queries: {
      retry: 2,
      staleTime: 30_000,
      refetchOnWindowFocus: false,
    },
    mutations: {
      retry: 0,
    },
  },
});
