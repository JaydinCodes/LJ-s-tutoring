# Academic question bank and review

Open **Admin → Learning content → Academic question bank** to search the existing question catalogue by grade, subject, topic, skill, thinking level, difficulty and review status. Existing search and version links still open the catalogue. The same page retains manual authoring, the Grade 9 content release controls and a preview for manually prepared drafts.

## Review extraction locally

1. Choose **Local extraction review** and open a local review packet. Alternatively, open the separate questions and provenance files from the [offline ingestion tool](ACADEMIC_DOCUMENT_INGESTION.md).
2. Inspect worksheet references, original answer evidence and unresolved flags. Opening these files leaves the records in the browser. Keep source documents and memoranda in approved local storage.
3. Prepare a source-backed draft batch only after resolving blocking issues and checking the question, worked answer, marks and skill mapping. A reviewed extraction record still requires an independent publication decision.

## Import and review a source-backed batch

1. Choose **Draft imports**, name the batch and load up to 100 records in a JSON file smaller than 1.5 MB. Source-backed drafts use the `Q.INGEST.` item namespace. Include a relative source path, a SHA-256 checksum and any relevant location, confidence, warning or source-answer evidence.
2. Run **Preview dry run**. Review the issue list and normalization of ingestion item codes before choosing **Import as drafts**.
3. Inspect the draft, correct it as needed and select **Submit for review**. If you have confirmed publication permission and resolved the extraction warnings, record both under **Publication permission and extraction clearance**.
4. Use the existing **Approve question** action. Rejection or return to draft invalidates clearance for that version. Create a revision to change a previously reviewed question without editing the earlier approved version.

Credit and distribution permission are review decisions. The importer records provenance and creates drafts. Existing release workflows still control where cleared questions appear. The first-party adaptive pools and the ungraded worksheet library use their existing eligibility rules.

Private evidence supports PDF, PNG, JPEG and WebP files up to 12 MiB. Use small reference crops that reviewers need to verify the question. Do not upload worksheets containing personal information.

## Engineering and validation

The forward migration `20261229130000_academic_question_bank_review.sql` reconciles the earlier local draft that used a timestamp already assigned to the Term 4 migration. It records idempotent import receipts, source provenance and per-version clearance. The source-backed import calls the canonical draft RPC. Existing manual import and review actions retain their signatures. Reviewer memoranda use private version metadata, and approved versions remain protected by the existing review and immutability rules.

Run the `academic_question_bank_review.test.sql` pgTAP suite after a migration replay on an isolated Supabase database. The browser workflow uses synthetic fixtures at desktop and phone widths.

```powershell
npm run test:e2e -- academic-question-bank.spec.ts --workers=1
```

If a release must be reversed, revert the admin UI and retain the canonical drafts and review metadata while preparing a forward correction.
