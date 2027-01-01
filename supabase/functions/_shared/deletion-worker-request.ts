import { timingSafeEqual } from 'node:crypto';

const adminOrigins = new Set([
  'https://projectodysseus.live',
  'https://www.projectodysseus.live',
  'https://admin.projectodysseus.live',
]);

const localOrigins = new Set([
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:8080',
  'http://127.0.0.1:8080',
]);

export function deletionCorsHeaders(request: Request, supabaseUrl: string): Headers {
  const headers = new Headers({
    'access-control-allow-headers': 'authorization, x-client-info, apikey, content-type',
    'access-control-allow-methods': 'POST, OPTIONS',
    'cache-control': 'no-store',
    vary: 'Origin',
  });
  const origin = request.headers.get('origin');
  // Supabase Edge Runtime reaches Kong by its container name in the local stack.
  const localSupabase = /^http:\/\/(localhost|127\.0\.0\.1|kong)(:\d+)?\/?$/i.test(supabaseUrl);
  if (origin && (adminOrigins.has(origin) || (localSupabase && localOrigins.has(origin)))) {
    headers.set('access-control-allow-origin', origin);
  }
  return headers;
}

export const WORKER_SECRET_HEADER = 'x-odysseus-worker-secret';
const MIN_WORKER_SECRET_LENGTH = 32;

export function matchesWorkerCredential(token: string, serviceRoleKey: string): boolean {
  const encoder = new TextEncoder();
  const supplied = encoder.encode(token);
  const expected = encoder.encode(serviceRoleKey);
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export function matchesWorkerSecretHeader(
  request: Request,
  expectedWorkerSecret?: string,
): boolean {
  const rawExpected =
    expectedWorkerSecret ??
    (typeof Deno !== 'undefined' ? (Deno.env.get('ODYSSEUS_WORKER_SECRET') ?? '') : '');
  const expected = rawExpected.trim();
  if (expected.length < MIN_WORKER_SECRET_LENGTH) {
    return false;
  }
  const supplied = (request.headers.get(WORKER_SECRET_HEADER) ?? '').trim();
  return matchesWorkerCredential(supplied, expected);
}
