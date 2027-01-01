# Production observability

`Uptime Check` runs the public contract suite and existing security-header verifier independently. UTC schedule is minute 17 with manual dispatch available. Check freshness during class/release coverage. Two elapsed scheduled intervals without a complete result give unknown coverage. The legacy schedule delivered 20 green runs with gaps up to 9h44m. [GitHub schedule behaviour](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#schedule)

| Check | Automated evidence | Additional verification |
| --- | --- | --- |
| Public site and direct origin | App shell and exact versioned JSON | Release module-graph verification |
| Admin, tutor and student | Same-host role redirect, canonical role shell and security headers | Synthetic sign-in, allow/deny, logout, MFA and legacy deep links |
| Auth and DB API | GoTrue health and successful data-free PostgREST RPC | Role, RLS and private Storage verification |
| Critical Edge Functions | Handler method rejection, Moodle CORS or webhook denial contract | Native invocations and approved role/worker outcome |
| Moodle | Canonical login form and REST invalid-token response | Verify image/plugin, authorised list, sync and revocation |
| Workers and providers | Public checks cover the relevant ingress only | Cron plus callback status, job counters, queue age and provider receipts |

**Healthy** means observed contract passed on the first attempt. **Degraded** means a contract mismatch, denied probe or a retry recovered. **Unavailable** means repeated server, throttling, transport or timeout failure from the probe vantage point. **Unknown** covers missing trusted configuration, stale evidence, or an unverified workflow. A contract mismatch on a critical service can still be a complete outage. Confirm impact with the incident runbook.

A production spot check observed public/static and portal responses at 0.5–1.0 s, Auth/PostgREST around 0.7–1.1 s and Moodle around 1.3–1.8 s. The 8-second request deadline and one retry bound the observation. Collect representative class-week samples before setting latency targets.

Run the read-only probes in PowerShell using the deployment's browser-public config:

```powershell
$spec = Get-Content .do/app.yaml -Raw
$env:SUPABASE_URL = [regex]::Match($spec, 'https://[a-z]+\.supabase\.co').Value
$env:SUPABASE_ANON_KEY = [regex]::Match($spec, 'ey[\w.-]+(?=\s)').Value
node scripts/probe-production-health.cjs
npm run validate:monitoring
```

## Trace and retention

Start with UTC time, the route or operation, elapsed time, outcome and currently deployed version. Probes record a generated observation ID and a bounded Supabase request or Cloudflare Ray ID if present. `monitor_revision` identifies the monitor. Find the deployed app SHA in DigitalOcean and the Worker and Edge IDs in provider histories.

For authenticated failures start with the existing browser route/action and safe Sentry tag or network reference. Match Supabase invocation time, operation and deployment. Packet 19R adds duration, categorised outcomes and IDs to selected Edge operations. Communications and notification workers record scheduled, sent-to-provider, failed and unknown delivery counts where applicable, including partial progress on claim failure. Use existing DB operation names and restricted queue/audit references for provider correlation. The [aggregate SQL snapshot](../../ops/monitoring/worker-health.sql) returns cron cadence, project-wide callback errors and queue age. The production SQL snapshot could not run from the audit network because the Supabase linked connection requires IPv6. Use the authorised SQL console for fresh outcome evidence. Cross-layer correlation still depends on timestamps and available IDs. Sentry activation, release configuration and receipt remain unverified.

Use least-privilege console access and short retention consistent with the privacy policy. Supabase Free lists one day of API/DB log retention, so record sanitised incident evidence promptly. Confirm the actual retention and access settings across providers. Keep payloads, private learner responses, credentials, private files, identifying fields and unredacted URLs out of new telemetry and issue content. [Plan limits](https://supabase.com/pricing) · [Sentry setup](../ops/PRODUCTION_MONITORING_CHECKLIST.md) · [Data retention policy](../compliance/DATA_RETENTION_AND_DELETION.md)

## Indicators and first actions

| Indicator | Measurement and first trigger |
| --- | --- |
| Availability and coverage | Sample first-pass successes per completed run, elapsed time and missing observations. Verify any retried failure in the operator window. Platform owner. |
| Request latency and error rate | Track p50/p95, 5xx and request rate by route and schedule with counts. Review sustained change against the comparable class-week window. Application owner. |
| Auth and authorisation | Separate expected invalid credentials from provider 5xx, 429 and unexpected access. Escalate confirmed blocking login or unauthorised access immediately. Platform/security owners. |
| Database and Storage | Observe slow-query duration, connections, CPU, disk, Storage bytes and egress. Act on saturation or forecast exhaustion before the next class week. Data owner. |
| Workers and privacy backlog | Compare last successful execution to each cadence, callback errors, pending age and expired leases. Verify any two missed due executions during staff coverage. Unsafe erasure requires containment. Platform/privacy owners. |
| Communications | Measure delivered over accepted in the same cohort and monitor failure, delay, bounce and complaint rates. Check retry windows and provider quotas before replay. Communications owner. |
| AI evaluation and marking | Evaluate failures per attempt, dead-letter per claimed job and oldest pending job. Check repeated provider errors and review backlog. Application owner. |
| Moodle sync | Count success/failure, repeated errors and unresolved sync age using authorised workflow/Edge logs. Check plugin and digest on release. Moodle owner. |

Collect a normal and peak class week before agreeing latency/rate thresholds, oldest queue budgets or an availability SLO. The public suite and provider dashboards supply complementary signals. [Capacity and cost](CAPACITY_AND_COST.md)
