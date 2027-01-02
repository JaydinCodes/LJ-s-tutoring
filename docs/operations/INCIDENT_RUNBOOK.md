# Production incident runbook

## Ownership and notification

The repository administrator owns GitHub routing. The uptime workflow maintains one open operational issue and comments when affected checks change. It suppresses repeated identical messages. A complete healthy public run posts a recovery comment and closes that uptime issue. Missing observations keep the issue open. Only default-branch workflow runs write issues.

The repository owner is the sole technical operator for the pilot and the default assignee on new GitHub uptime incidents. Use the incident queue and local watch during staffed classes. A separate technical backup can be added when staffing changes. Local mocks cover issue creation, change, deduplication and recovery. The first merged Packet 19R scheduled check posted a recovery comment and closed [legacy incident #132](https://github.com/JaydinCodes/LJ-s-tutoring/issues/132) at 03:31 UTC on 2 January 2027. Hosted issue recovery is verified. Human receipt of automated notifications is outside the current staffed pilot coverage and requires an exercise before relying on unattended alerts. Check the workflow summary directly during staffed coverage. [Hosted recovery evidence](https://github.com/JaydinCodes/LJ-s-tutoring/actions/runs/53242448467)

| Severity | Conditions | Accountable response |
| --- | --- | --- |
| P1 | Confirmed outage, blocked login, unexpected access, data integrity exception or unsafe privacy processing | Platform lead coordinates immediately during staffed coverage. Add security and data/privacy owners where needed. If unresolved after 30 minutes during staffed coverage, update the class or business owner and confirm the teaching fallback. |
| P2 | Material degradation with a workaround, repeated provider 429/5xx, rising backlog or missed critical worker runs | Service owner opens the provider/queue investigation. Escalate when this starts to block a class or safety-critical work. |
| P3 | Monitoring blind spot, optional integration failure or emerging spend/capacity pressure | Repository or provider owner logs follow-up for the next operating review. |

The 30-minute escalation is a proposed staffed-window target. Publish actual coverage and contacts before the pilot. [Existing response matrix](../ops/ALERT_RESPONSE_MATRIX.md)

## Routing exercise

Before activating external alerts, the technical owner confirms the free allowance, their own recipient address and a separate test target. Trigger a controlled failure and recovery on that target. For the heartbeat, let an isolated test check miss a scheduled sample and then send its next sample. Record failed sample or missed schedule, provider send time, recipient arrival and acknowledgement, and recovery notification. Verify that the external outage alert arrives within five minutes of the endpoint failure. Repeat when changing recipients. Coverage remains unverified until a responsible person confirms receipt.

## Response procedure

1. Record UTC start, first signal, affected routes/roles, platform versions and request IDs. Open the per-operation uptime summary. Repeat a suspected probe-origin failure from a second approved vantage point.
2. If public Cloudflare checks fail and the origin passes, inspect DNS, Worker routes and Worker version. If both fail, inspect the active DigitalOcean deployment and module-graph check. For Auth/API failures check the corresponding Supabase logs, provider status and recent changes. [Inventory](SERVICE_INVENTORY.md)
3. Verify impact using approved synthetic accounts for login, role routing and private Storage. Check Moodle login and then the approved compatibility journey. For workers check expected cron cadence, callback results, authenticated execution outcome and queue age. The [read-only snapshot](../../ops/monitoring/worker-health.sql) gives aggregate signals. A 200 can still carry failed jobs.
4. Hold promotions during a critical incident. For suspected authorisation or data integrity incidents, involve the security/data owner and record an authorised containment decision. Hold unsafe privacy/finance replays until the downstream state is reconciled. Check Resend acceptance and callbacks before retrying. Use existing tutor review/manual marking during an AI outage. Follow the [recovery procedure](BACKUP_AND_RECOVERY.md) for a compatible rollback or reviewed repair.
5. Repeat the failing probes, affected synthetic journeys and dependent outcomes. Confirm queue drain without duplicates. Keep any protected-workflow incident open until it has independent recovery evidence.
6. Record duration, versions, evidence, decisions and follow-up owners. Keep identifying details, screenshots and provider logs in the restricted incident record.

If the monitor is stale or fails, check the workflow history and use the local read-only command during the gap. After routing changes, verify issue arrival, ownership and recovery with a controlled hosted exercise. [Probe commands](OBSERVABILITY.md)
