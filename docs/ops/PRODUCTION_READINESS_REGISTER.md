# Project Odysseus Production-Readiness Register

This is a fail-closed register for work that source code cannot truthfully mark
complete. A release lead must record evidence in the approved change/incident
system before enabling external onboarding, a learner pilot, or non-essential
dashboard work.

Packet 20R is **NO-GO**. See the [release decision and smoke checklist](../../releases/evidence/PACKET_20R_RELEASE_CLOSURE.md) for exact revisions, operational observations and approval conditions.

| Gate | Required evidence | Status in repository | Release decision owner |
| --- | --- | --- | --- |
| Production deployment configuration | The seven provider secrets and `CLOUDFLARE_ORIGIN_URL` are configured and can access their declared targets | The deployment workflow succeeded for `d6e7560`, run `52200277216`. Provider secret names and Cloudflare origin variable are present. Current capability and exact-SHA preflight still require authorised verification. | Repository administrator + release lead |
| External onboarding | `EXTERNAL_ONBOARDING_ENABLED=true` explicitly approved only after the gates below; recovery/resend remains available | Edge Function defaults fail-closed and returns `external_onboarding_frozen` for new users | Product + release lead |
| Cloudflare deployment credential | Token owned by the correct account with Workers Scripts write permission; successful production deploy and headers probe | Deployment workflow `52200277216` completed. Re-run preflight and live headers for the remediation release SHA. | Platform/release lead |
| Partial-release reconciliation | DigitalOcean, Supabase migrations/Functions, Cloudflare Worker, and live probes reconciled to one SHA; rollback plan tested | Requires production access and a supervised run | Release lead |
| Backup and restore | Managed Supabase backup/PITR capability recorded; isolated database + Storage drill evidence meeting RPO/RTO | Production Supabase (`jscrgpwyniphagitliuz`) stays on Free tier under the owner's pre-pilot RPO exception, using **5 TB Google Drive** for encrypted off-platform backups. First pre-release backup `odysseus-backup-20270101T100149Z.tar.gz.enc` (`25,017,016` bytes, SHA-256 `e6d35c718d...1d5f0b`, covering Postgres DB + all 7 live private Storage buckets + Azure Moodle `/home/odysseus-moodle/`) passed `odysseus-backup.cjs verify` and was uploaded to Google Drive (`2027-01-01`). Automated nightly Google Drive schedule and full isolated DB restore drill remain follow-up items before pilot expansion. | Recovery lead |
| Safeguarding | Named safeguarding lead, written escalation process, processor/data agreements, and a restricted vetting register | Database denies new active allocations without dated verification; people/legal evidence remains external | Safeguarding lead |
| Tutor reconciliation | Every currently active tutor verified, expiry monitored, and existing active allocations reviewed | Migration deliberately creates `pending` records; it never fabricates approval | Safeguarding lead + operations |
| Production auth/RLS | Independent test users demonstrate all role and cross-organisation boundaries in production | Local pgTAP coverage passes; `profile_identities` is now RLS-enabled with no direct client policy or grant; production evidence required | Security/release lead |
| Remediation database migrations and Moodle revocation | Isolated replay, permission tests, plugin upgrade and interrupted-worker retry evidence for the matching migration/worker versions | Eight migrations pending (`20261229095000`–`20261229140000`). Immutable ACR image `odysseus-moodle:packet20r-e65b44f2` (`sha256:525bc25f...`, plugin `2026122900`) passed 7/7 live isolated-Docker synthetic checks + 21/21 unit/contract tests AND live Azure Managed Identity `AcrPull` pull proof (temp app cleaned up); Managed Identity (`4fefd356-...`) + `AcrPull` is pre-staged on `odysseus-moodle-050b4c` and all 31 explicit Web App outbound IP firewall rules are live on `pg-odysseus-northe-050b4c`. Read-only Supabase audit confirmed 0 historical/pending student deletion requests, 1 active Moodle-linked learner (latent v57 gap), and 100% HTTP `401` (`1,254/1,254`) on `pg_net` cron callbacks due to stale Vault keys. Vault key reconciliation, operator Moodle DB read-only check, and solo-owner pre-pilot sign-off remain before cutover. | Security, privacy and infrastructure leads |
| Finance and privacy release disposition | Signed owner decision and approved scope for payslip retention and Moodle records | Interim finance and privacy dispositions approved on 2026-12-30. Preserve all approved and paid PDFs and historical finance, keep archive and purge automation disabled, and use only synthetic Moodle verification accounts. Final retention policies remain pending. | Finance and privacy owners |
| Grade 12 Maths content | Licensed/owned CAPS-aligned content, teacher review, answer/rubric QA, and accessible delivery acceptance | No content or educator sign-off is represented by code | Curriculum owner |
| Pilot cohort | Consent/guardian process, support rota, success measures, incident route, and an approved limited cohort | Requires product/operations decisions | Product owner |

Community remains excluded from production until it has a separate safeguarding,
moderation, and incident-response approval. The dependency spine is therefore:
production proof → multi-organisation production test → Grade 12 Maths content
and review → limited pilot cohort.
