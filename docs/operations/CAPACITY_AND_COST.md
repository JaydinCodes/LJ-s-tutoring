# Capacity and cost

Review usage weekly during the 2027 group-class pilot and before adding a school. Record the current quota, baseline window, consumption and projected exhaustion. Measure concurrent session starts, upload volume, marking bursts and reminder batches over a representative class week.

| Service | Available usage evidence | Operating action |
| --- | --- | --- |
| Supabase | Packet 20R verified Free tier. Usage and DB reports expose disk, connections/CPU, Storage, egress and Edge usage. Free lists 500 MB DB size and sustained overage can restrict service. Actual project usage and notice delivery are unverified. | Data owner checks peak-hour headroom and quota forecast. Optimise slow queries and asset sizes, then consider plan or compute changes if limits or recovery requirements warrant. [Usage and spend limits](https://supabase.com/docs/guides/platform/cost-control) |
| Azure Moodle | PostgreSQL `Standard_B1ms`, 32 GiB provisioned, seven days of backup. The Azure Monitor refresh on 2 January 2027 returned 24 hourly maxima per metric. Peak DB CPU was 22.9%, storage usage 13.4%, and active connections 11. Capture class-window peaks before drawing sizing conclusions. App Service is running with Always On. Read-only queries found no metric alerts or budgets in the Moodle resource group. Subscription coverage is unknown. | Moodle owner tracks CPU, CPU credits, storage, DB connections and App Service latency. Finance owner reviews Cost Management and agrees the amount and recipients of a scoped budget based on the existing bill. [Azure metrics](https://learn.microsoft.com/en-us/azure/postgresql/monitor/concepts-monitoring) · [Azure budgets](https://learn.microsoft.com/en-us/azure/cost-management-billing/costs/tutorial-acm-create-budgets) |
| DigitalOcean and Cloudflare | Static site deployment and transfer are the starting indicators. Live deployment verified; billing and notification configuration unknown. | Platform owner checks deployments, domain alerts, transfer, Worker analytics and invoice forecast. Review asset weight and caching first. [App Platform alerts](https://docs.digitalocean.com/products/app-platform/how-to/create-alerts/) |
| Gemini, optional OpenAI maths marking and Groq | Provider dashboards expose quota and model/project usage. App has marking queue limits and retry/dead-letter outcomes. Live token consumption and spend unknown. | Application owner measures requests/tokens per completed task, retry rate and oldest queued work. Validate throughput before changing quota, model or concurrency. |
| Resend | Track quota used, accepted, delivered and bounced. Actual plan and callback activity are unverified. Free-plan limits are 100/day and 3,000/month where applicable. | Communications owner forecasts reminders and receipts per class cohort, investigates repeated quota errors, and verifies webhook delivery before scaling. [Resend quota](https://resend.com/docs/knowledge-base/account-quotas-and-limits) |

Use the first warning when remaining quota can no longer cover the next measured peak class week plus the service owner's intervention lead time. Escalate projected exhaustion before the next class and sustained pressure confirmed by errors or growing queues. For native budget alerts, approve an amount against historical spend with the sole technical operator as recipient, then verify delivery. Packet 19R left live settings and paid services untouched.

The current pilot sizing decision is to keep existing capacity and measure class load before reviewing upgrades. Reopen the decision when measured resource pressure affects classes or when forecast school intake exceeds observed headroom.

## Representative class measurements

Capture the 30 minutes before the published start, the three-hour class and the next 30 minutes to observe queue drain. Compare with the same window on an ordinary day. Measure a normal class and a peak class before reviewing sizing.

| Workload | Record in aggregate |
| --- | --- |
| Concurrent sign-in | Attempts and active sessions per five minutes, success rate, p95 duration and throttles. Pair with Supabase CPU and connections. |
| Worksheet opening and submission | Requests, successful submissions, upload errors and p95 duration. Pair with Storage bytes and egress. |
| AI marking | Claimed and completed jobs, oldest queued job, failures, dead letters and provider token/request counts. |
| Reminder batch | Due, accepted, delivered, failed and unknown counts, time to drain and provider limits. Resolve unknown outcomes before replay. |
| Moodle | Concurrent requests, login and course errors, App Service latency, DB CPU credits and active connections. |

For school expansion, project concurrent users, object volume, messages and marking demand from the measured peak class counts and expected timetable overlap. Rehearse that peak with synthetic load in isolation, then use the results to size DB, Moodle, email and marking capacity. [Capacity test plan](../testing/CAPACITY_TEST_PLAN.md)
