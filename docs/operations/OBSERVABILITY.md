# Production observability

`Uptime Check` runs the public contract suite and existing security-header verifier independently. UTC schedule is minute 17 with manual dispatch available. Check freshness during class and release coverage. Treat the suite as stale after an expected slot passes its grace period without complete observations. The legacy schedule delivered 20 green runs with gaps up to 9h44m. [GitHub schedule behaviour](https://docs.github.com/en/actions/writing-workflows/choosing-when-your-workflow-runs/events-that-trigger-workflows#schedule)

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

## Saturday class coverage

The first merged Packet 19R run started at 03:31 UTC on 2 January, about 8h49m after the previous run started. Use GitHub for contract diagnosis and incident history. For the staffed solo pilot, run the five-minute workstation watch throughout the class. Independent availability and freshness delivery remain deferred for unattended coverage. [First Packet 19R run](https://github.com/JaydinCodes/LJ-s-tutoring/actions/runs/53242448467)

| Signal | Owner and operating threshold |
| --- | --- |
| External availability | Platform owner confirms the DigitalOcean account's unused allowance and billing terms before enabling one Europe-region HTTPS check of the [public student portal login](https://student.projectodysseus.live/dashboard/login). DigitalOcean runs the check once per minute. Start with a two-minute sustained downtime alert if available and verify receipt within five minutes. This check evaluates HTTP status. Use the contract suite to diagnose content and dependencies. [Cadence](https://www.digitalocean.com/products/uptime-monitoring) · [Pricing and allowance](https://docs.digitalocean.com/products/uptime/details/pricing/) · [Native alert settings](https://docs.digitalocean.com/products/uptime/how-to/create-alerts/) |
| Scheduled suite freshness | Repository owner can enable the optional free-plan Healthchecks.io heartbeat after approval. Set cron to minute 17 in UTC with a 15-minute grace period initially. An overdue alert means missing scheduled evidence. Service failures with complete observations follow the GitHub incident route. [Free-plan terms](https://healthchecks.io/pricing/) · [Cron and grace settings](https://healthchecks.io/docs/configuring_checks/) |
| Pre-class readiness | The technical owner runs the gate 30 minutes before the published SAST start and starts the five-minute watch at class start. Repeat the gate after material changes and cover the full three-hour class. |

Set the provider's UUID-based ping URL in the GitHub repository secret `UPTIME_HEARTBEAT_URL` after approval. The workflow sends an empty POST when a default-branch scheduled run produces complete public observations. Unknown or missing results leave the heartbeat overdue. Manual dispatch is available for diagnosis and does not clear a missed schedule. Activate and verify external availability and receipt before depending on monitoring while the technical owner is away.

Run the pre-class gate directly from a staffed workstation. It uses the same read-only contracts as the hourly workflow.

```powershell
powershell -NoProfile -File ops/monitoring/check-class-readiness.ps1
```

At the start of class, run the same command with `-WatchMinutes 180`. Keep the workstation awake and the terminal visible. The watch writes a timestamped sample every five minutes, flags a failed or delayed sample, and reports recovery. A delay of more than six minutes is a coverage gap. The terminal may sound a bell when supported. The watch has no off-device alert route while the workstation is asleep, offline or unattended.

- The sole technical owner checks the terminal and the GitHub incident queue during the class. If the workstation cannot be staffed, tell the class owner and record the coverage gap. Revisit external monitoring before adding classes that need unattended coverage.
- After the public gate, use approved synthetic identities to check tutor and student sign-in, opening the intended worksheet, and any Moodle workflow required for the class. Use isolated synthetic data for submission and delivery exercises.
- Record UTC and SAST time, the tested journeys, who is covering alerts and the teaching fallback. Any blocking failure goes to the class owner and the [incident runbook](INCIDENT_RUNBOOK.md).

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
