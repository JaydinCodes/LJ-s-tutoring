// Supabase Edge Function: admin-moodle-sync
//
// Active platform-admin-only 1-click Moodle 5.3 LTS provisioning & content sync.
// Gateway JWT verification (`verify_jwt = true`) is enforced in supabase/config.toml.
//
// Secrets required in Supabase Edge Functions:
// - SUPABASE_URL (auto-injected)
// - SUPABASE_SERVICE_ROLE_KEY (auto-injected)
// - MOODLE_BASE_URL (HTTPS origin, e.g. https://moodle.projectodysseus.live)
// - MOODLE_ADMIN_TOKEN (server-side-only token for Moodle's `odysseus_admin_sync` service)

import { withOperationTelemetry } from '../_shared/operation-telemetry.mts';
import { createAdminMoodleSyncHandler } from './handler.ts';

const handler = createAdminMoodleSyncHandler({
  supabaseUrl: Deno.env.get('SUPABASE_URL') ?? '',
  serviceRoleKey: Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
  moodleBaseUrl: Deno.env.get('MOODLE_BASE_URL') ?? '',
  moodleAdminToken: Deno.env.get('MOODLE_ADMIN_TOKEN') ?? '',
});

Deno.serve(withOperationTelemetry('admin-moodle-sync', Deno.env.get('DENO_DEPLOYMENT_ID'), handler));
