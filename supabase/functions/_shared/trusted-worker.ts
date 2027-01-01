/**
 * Verifies a privileged internal caller independently of the Edge gateway.
 *
 * `verify_jwt = true` remains mandatory for the worker functions, but a JWT
 * payload is not proof of its signature. The only internal principal these
 * functions accept is the exact service-role key injected by Supabase. This
 * makes a forged `{ role: "service_role" }` payload harmless even if a
 * deployment ever weakens gateway verification.
 */
export const WORKER_SECRET_HEADER = 'x-odysseus-worker-secret';
const MIN_WORKER_SECRET_LENGTH = 32;

export function isTrustedServiceWorkerToken(token: string, serviceRoleKey: string): boolean {
  if (!token || !serviceRoleKey || token.length !== serviceRoleKey.length) {
    return false;
  }

  let difference = 0;
  for (let index = 0; index < token.length; index += 1) {
    difference |= token.charCodeAt(index) ^ serviceRoleKey.charCodeAt(index);
  }
  return difference === 0;
}

/**
 * Fallback constant-time check for scheduled pg_cron workers using an explicit
 * operator-managed secret (`ODYSSEUS_WORKER_SECRET`) when Supabase's auto-injected
 * `SUPABASE_SERVICE_ROLE_KEY` diverges from the project's legacy service_role JWT.
 * Fails closed whenever the secret is unset or shorter than 32 characters.
 */
export function isTrustedWorkerSecretHeader(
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
  return isTrustedServiceWorkerToken(supplied, expected);
}
