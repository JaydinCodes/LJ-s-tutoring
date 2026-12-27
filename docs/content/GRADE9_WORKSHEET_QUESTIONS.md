# Grade 9 worksheet questions

The worksheet view sits beside marked practice in **Learning → Independent practice → Worksheet questions**. Signed-in Grade 9 learners can browse prompts by topic and work in their notebooks. The worksheet release carries question text and private source references. The learner RPC returns the prompt and its topic.

## Prepare a batch locally

Run `scripts/prepare-grade9-worksheet-questions.py` against a local Packet 03 extraction snapshot. Pass the SHA-256 of the source attribution file covered by the owner's permission. Pass source-checked corrections for damaged notation. Specify a checked equation-table hash only after confirming that each equation is a separate DOCX cell. Supply existing published prompts to detect overlaps with the current practice catalogue.

Write the output outside this public repository. Inspect `worksheet-release-audit.json` for the included prompts and the records held by reason. `node scripts/pack-grade9-worksheet-release.cjs <private-output-directory>` checks the rendered notation and creates two private deployment secret values. It writes rejected record IDs to `worksheet-package-audit.json`.

The preparation step keeps numeric variations separate and removes repeated prompts after normalising notation. Source rows with ambiguous diagrams, missing context, broken layout, or unverified instructions require source comparison before inclusion. Memo fields and source files stay in the local collection. The owner confirmed permission for signed-in learners to use the 126 documents in the Grade 9 extraction snapshot.

## Publish the approved package

Set `GRADE9_WORKSHEET_RELEASE_01` and `GRADE9_WORKSHEET_RELEASE_02` in the protected `production` GitHub environment from the matching private files. The production job applies the migration and publishes the package through its existing Supabase credentials. The job reports counts. The release approval stays with the existing production environment reviewers.

Publishing the same prompts again leaves their canonical question versions intact. Grading stays with the original Independent practice bank. Worksheet prompts have zero marks and cannot create a learning attempt. Source references, permission evidence and raw worksheets stay behind the database and local inventory boundaries.
