// Supabase Edge Function: moodle-courses
//
// Production read-only Moodle 5.3 LTS integration boundary for authenticated
// active students. Gateway JWT verification (`verify_jwt = true`) is enforced
// in supabase/config.toml and verified in CI/production deployment gates.
//
// Secrets required in Supabase Edge Functions:
// - SUPABASE_URL (auto-injected)
// - SUPABASE_ANON_KEY (auto-injected)
// - SUPABASE_SERVICE_ROLE_KEY (auto-injected)
// - MOODLE_BASE_URL (optional HTTPS origin, e.g. https://moodle.projectodysseus.live;
//   when unset, the function fails closed with 503 retry_later after caller checks).

import { withOperationTelemetry } from '../_shared/operation-telemetry.mts';
import { createProductionMoodleHandler } from './handler.ts';

const handler = createProductionMoodleHandler({
  supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
  supabaseAnonKey: Deno.env.get('SUPABASE_ANON_KEY') ?? '',
  serviceRoleKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  moodleBaseUrl: Deno.env.get('MOODLE_BASE_URL') ?? '',
});

Deno.serve(withOperationTelemetry('moodle-courses', Deno.env.get('DENO_DEPLOYMENT_ID'), handler));
