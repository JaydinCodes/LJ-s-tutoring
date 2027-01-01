# Backup and recovery

| Scope | Evidence and limits |
| --- | --- |
| Supabase PostgreSQL/Auth | Packet 20R recorded Free tier, PITR off and no selectable managed recovery point. The encrypted 1 January pre-release archive contains schema and data dumps. Vault, role grants, managed config, sessions and identity settings require explicit restore treatment. Updates since capture have no evidenced recovery point. |
| Private Storage | The same archive includes seven private buckets and an object hash manifest. A database backup preserves object metadata only. Confirm `academic-question-evidence`, objects added after capture, metadata/ownership match and access policies. |
| Azure Moodle PostgreSQL | Read-only Azure query confirmed seven days' retention, geo redundancy disabled and an earliest restore time of 26 December 11:04 UTC at the audit snapshot. Restore into a separate server with approval. Regional recovery remains unverified. |
| Azure Moodle files/config | The archive includes the Moodle home path, including `moodledata` and configuration. Pair the DB recovery point with the corresponding files and compatible image/plugin. Newer files and external state have no verified paired recovery point. |
| Application and configuration | Git preserves source, host spec, migrations and Worker source. Native deployment history covers platform artifacts. Record source SHA, application/Worker/Edge versions, Moodle digest, recovery point and secret reference names. Verify secret recovery in the approved store and reissue credentials where required. |
| Workers and provider effects | Restore restores database queue and lease state. Reconcile provider receipts, Moodle state and already completed privacy requests. External effects after the chosen point persist. |

Packet 20R verified the encrypted archive and reported upload to owner-managed Google Drive. Scheduled copies, post-release capture and a full isolated restore remain unverified. The current backup owner exception is pre-pilot. [Packet 20R evidence](../../releases/evidence/PACKET_20R_RELEASE_CLOSURE.md) · [Supabase backup scope](https://supabase.com/docs/guides/platform/backups) · [Azure restore behaviour](https://learn.microsoft.com/en-us/azure/postgresql/backup-restore/concepts-backup-restore)

| Scope | Proposed pilot RPO | Proposed staffed RTO |
| --- | --- | --- |
| Web, portal and Worker | Exact recoverable compatible release | 2 hours |
| Supabase database and private objects | 24 hours with a fresh paired pre-change copy | 1 business day |
| Moodle database and files | 24 hours for the matched pair | 1 business day |
| Jobs and provider effects | Reconcile all effects since the selected point | Verify critical queues before reopening; drain within one business day at pilot load |

These targets require verified scheduled captures and owner sign-off after a measured isolated restoration. A single Supabase/Storage capture cannot sustain the proposed RPO.

1. Choose the smallest compatible rollback. Identify DigitalOcean/Worker revision and Edge/database compatibility. For Moodle confirm image and plugin compatibility with the applied schema. Prefer a reviewed forward fix after incompatible migrations. Any restore requires approval of the recovery point and its data gap.
2. Before importing into an isolated target, enforce deny-by-default egress and disable cron, webhooks, provider routing and mail. Review inherited Vault settings, scheduled jobs, queued callbacks, sessions, tokens and signed links. [DR drill](../ops/DR_DRILL_RUNBOOK.md) · [Database restoration procedure](../db/PITR_STRATEGY_AND_RESTORE_VERIFICATION.md)
3. Load the archive passphrase from the approved operator store into the process environment and run `node ops/backup/odysseus-backup.cjs verify --in "<encrypted-archive>"`. Reconcile schema, private bucket manifests and Moodle files, then verify synthetic role isolation, released-result masking and private object access. Reconcile approved payroll, privacy receipts and post-restore erasures before reopening affected workflows.
4. Check downstream receipts and leases before resuming workers through existing recovery paths. Resolve ambiguous sends externally and prevent duplicate finance or privacy effects.
5. Measure time and data gap. Record errors, checks and independent verifier sign-off before authorised teardown.

Packet 19R exercises synthetic archive verification, checksum validation, decryption and tamper rejection. Production-data restore across database, Storage and Moodle remains pending.
