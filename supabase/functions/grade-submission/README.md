# grade-submission (Supabase Edge Function)

AI-assisted marking (v2). The browser submit flow queues work and kicks this
function without waiting for the draft result, so the learner's submission is
confirmed independently of the AI call. The worker claims a row with a lease,
talks to Gemini, and writes only to the separate `ai_*` columns on
`assignment_submissions` -- never `marks_awarded`/`feedback`/
`rubric_scores_json` or the release flags. In **AI Marking**, tutors and admins
save overrides and feedback, reject a review, or reopen it for re-marking with
a reason. Only the assigned tutor can approve. Publishing is a separate action
that releases exactly the approved revision. Re-marking leaves any previous
publication in place until the replacement is approved and published. Review
history records the original AI draft, staff decisions, and human adjustments.

The worker drafts from the rubric, total marks, and instructions captured when
the learner submitted. Staff can upload a private PDF, image, or text marking
reference. The snapshot records that file version so later edits keep the
original grading context. The worker sends that reference to the configured
Gemini model with the submission. Legacy memo files stay outside this workflow.
Student responses contain job status. Draft scores and feedback stay staff-only
until a staff member reviews and releases the result.

Idempotent: claims the row (`ai_grading_status = 'in_progress'`) before the
Gemini call; a submission already `in_progress`/`completed` short-circuits
immediately. Safe to invoke from every successful-submit path, and safe to
replay against stale or retried queue entries because the claim token must
still match at final write time.

## Mathematics marking

Publish under **Mathematics**, set the total marks, and upload the question
paper and private AI marking memorandum using the assignment form. The
submission captures the versions of both. Older maths submissions without
these snapshots are not graded from current files. Non-maths assignments
continue using the existing Gemini rubric workflow.

Maths supports PDF, JPEG, PNG, WebP, UTF-8 plain text, and typed answers. Each
file may be up to 5 MiB, and the inputs together may be up to 10 MiB. The first
call verifies question parts and mark allocations using only the two references.
The second call grades the learner's visible work. All document instructions
are untrusted, and the model has no tools. The worker validates the question
set and evidence references and calculates the raw total and percentage itself.
Tutors check the model's reading of handwriting and resolve withheld marks.

The staff-only `ai_math_result_json` contains provisional question and
subquestion scores, evidence, feedback, flags, provider/model versions, token
counts and the estimated USD cost for both successful calls. Missing usage or
pricing is represented as `null`. Invalid model output or missing/unverified
references result in `dead_lettered` status for manual review. Transient errors
use the existing bounded retries. A retry after a provider timeout can incur
usage even though the same job will not have two completed results.

## Server-side configuration

Set these as Supabase Edge Function secrets, not frontend settings:

| Secret | Purpose |
| --- | --- |
| `ODYSSEUS_MARKING_PROVIDER` | `gemini` (default) or `openai` for maths |
| `ODYSSEUS_MARKING_MODEL` | Pin a multimodal model supporting PDFs and images; required for OpenAI, otherwise falls back to `GEMINI_MODEL` |
| `GEMINI_API_KEY` / `OPENAI_API_KEY` | Credential for the selected provider; non-maths still uses Gemini |
| `ODYSSEUS_MARKING_INPUT_USD_PER_MILLION` | Estimated input USD per million tokens for the selected model |
| `ODYSSEUS_MARKING_OUTPUT_USD_PER_MILLION` | Estimated output USD per million tokens for the selected model |

Use only a provider account approved to process learner data. Confirm retention,
sub-processors, region and transfer basis before enabling real traffic. OpenAI
requests set `store: false`, which is not a substitute for vendor review.

### Gemini setup

```bash
supabase secrets set GEMINI_API_KEY="<Google AI Studio key>"
supabase secrets set GEMINI_MODEL="gemini-3.5-flash-lite"
```

`GROQ_API_KEY` (used by `odie-careers-chat-stream`) is text-only and cannot
be reused here. `GEMINI_API_KEY` powers the grading worker, and
`SUPABASE_SERVICE_ROLE_KEY` is required for the trusted claim/finalise
updates.

## Deploy

Apply the database migration before deploying `grade-submission`.

```bash
supabase functions deploy grade-submission --project-ref <your-project-ref>
```

## Verify

Run the local checks without a provider key:

```bash
node --test tests/frontend/ai-grading-worker.test.cjs
npx supabase test db supabase/tests/database/student_assignment_submissions.test.sql --local
```

## Deferred product work

AI grading currently stores a structured draft mark, feedback, rubric scores,
and confidence on the submission row; it does not create an annotated copy of
the learner's uploaded worksheet. A future marked-paper feature should render
an immutable reviewed artifact after a tutor/admin saves the final mark, store
it in a separate private bucket, and make it visible to the learner only when
the final result is released.
