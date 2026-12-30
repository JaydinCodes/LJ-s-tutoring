import { expect, test } from '@playwright/test';

const versionId = 'ba470000-0000-4000-8000-000000000001';
const itemId = 'ba470000-0000-4000-8000-000000000002';
const itemCode = 'Q.INGEST.E2E.0-1';
const source = { path: 'fixtures/square.pdf', sha256: 'a'.repeat(64), confidence: 'medium' };
const importRows = [{ itemCode, skillCode: 'G9-EXP-LAWS-EXTENDED', prompt: '\\(2^{3}\\)',
  answerConfig: { type: 'numeric', accepted: ['8'] }, activityType: 'independent_practice',
  cognitiveLevel: 'routine', calculatorPolicy: 'not_applicable', representation: 'symbolic',
  marks: 1, sourceTier: 'Odysseus_authored', solution: '\\(2\\times2\\times2=8\\)', source }];

for (const width of [390, 1440]) {
  test('admin question-bank import and review at ' + width + 'px', async ({ page }, testInfo) => {
    await page.setViewportSize({ width, height: 1000 });
    await page.addInitScript(() => window.localStorage.setItem('project-odysseus:e2e-auth',
      JSON.stringify({ role: 'admin', email: 'admin.e2e@projectodysseus.test' })));
    let imported = false;
    let status = 'draft';
    let cleared = false;
    const mutations: boolean[] = [];
    const decisions: { action: string; at: string; reviewerId: string }[] = [];
    await page.route('**/storage/v1/object/list/**', (route) => route.fulfill({ json: [] }));
    await page.route('**/rest/v1/rpc/**', async (route) => {
      const name = route.request().url().split('/').at(-1);
      const args = route.request().postDataJSON() as Record<string, unknown>;
      let json: unknown = [];
      if (name === 'get_learning_content_catalog') json = { items: [], skills: [], misconceptions: [] };
      if (name === 'get_learning_activity_content_catalog') json = { activities: [] };
      if (name === 'get_academic_question_filters') json = [
        { grade: 'Grade 9', subject: 'Mathematics', topic: 'Exponents', code: 'G9-EXP-LAWS-EXTENDED', name: 'Exponent laws' },
      ];
      if (name === 'get_learning_question_import_batches') json = imported ?
        [{ id: itemId, label: 'Synthetic practice', created_at: '2026-12-26T10:00:00Z', item_count: 1 }] : [];
      if (name === 'get_academic_question_catalog') json = { items: imported ? [{
        item_code: itemCode, version_number: 1, id: versionId, prompt: importRows[0].prompt, review_status: status,
        grade: 'Grade 9', subject_name: 'Mathematics', topic: 'Exponents', primary_skill_code: 'G9-EXP-LAWS-EXTENDED',
      }] : [], total: imported ? 1 : 0 };
      if (name === 'import_academic_question_drafts') {
        const dry = args.p_dry_run === true;
        mutations.push(dry);
        if (!dry) imported = true;
        json = { valid: true, errors: [], replayed: false,
          preview: [{ index: 1, itemCode, prompt: importRows[0].prompt, skillCode: importRows[0].skillCode, warnings: [] }],
          created: imported ? [versionId] : [], batchId: imported ? itemId : null };
      }
      if (name === 'get_academic_question_review') json = {
        ...importRows[0], id: versionId, itemId, versionNumber: 1, reviewStatus: status, primarySkill: 'G9-EXP-LAWS-EXTENDED',
        difficulty: 1, reasoningClassification: 'procedural', primarySkillId: itemId, supportingSkillIds: [], misconceptionIds: [],
        materialChangeNote: null, approvalErrors: [], hints: [], reviewHistory: decisions,
        source: { source_path: source.path, source_sha256: source.sha256, confidence: 'medium', warnings: ['visual_association_review'], locator: [{ page: 1 }] },
        clearance: cleared ? { publication_reference: 'Review permit', resolution_note: 'Matched the visual.' } : null,
        revisions: [{ id: versionId, number: 1, status, note: null }],
      };
      if (name === 'review_question_version_action') {
        status = args.p_action === 'approve' ? 'approved' : 'in_review';
        decisions.push({ action: status === 'approved' ? 'approved' : 'submitted_for_review',
          at: '2026-12-26T10:00:00Z', reviewerId: 'ba470000-0000-4000-8000-000000000003' });
      }
      if (name === 'clear_academic_question_for_approval') cleared = true;
      await route.fulfill({ json });
    });

    await page.goto('/dashboard/admin/learning-content', { waitUntil: 'domcontentloaded' });
    const bank = page.getByRole('region', { name: 'Academic question bank' });
    await expect(bank).toBeVisible({ timeout: 90_000 });
    await expect(bank.getByText('No question versions match these filters.')).toBeVisible();
    await bank.getByRole('combobox', { name: 'Grade', exact: true }).selectOption({ label: 'Grade 9' });
    await bank.getByRole('button', { name: 'Draft imports', exact: true }).click();
    await bank.getByLabel('Batch name').fill('Synthetic practice');
    await bank.getByLabel('Draft records').fill(JSON.stringify(importRows));
    await expect(bank.getByRole('button', { name: 'Import as drafts' })).toBeDisabled();
    await bank.getByRole('button', { name: 'Preview dry run' }).click();
    await expect(bank.getByText('All records passed draft validation.')).toBeVisible();
    expect(mutations).toEqual([true]);
    await bank.getByRole('button', { name: 'Import as drafts' }).click();
    await expect(bank.getByText('Drafts imported.')).toBeVisible();
    expect(mutations).toEqual([true, false]);
    const review = bank.getByRole('region', { name: 'Question review' });
    await expect(review.getByText('Medium extraction confidence')).toBeVisible();
    await expect(review.locator('math').first()).toBeVisible();
    await expect(review.getByLabel('Accepted answers (one per line)')).toHaveValue('8');
    await review.getByRole('button', { name: 'Submit for review' }).click();
    await expect(review.getByRole('button', { name: 'Approve question' })).toBeDisabled();
    await review.getByLabel('Publication permission reference').fill('Review permit');
    await review.getByLabel('How extraction warnings were resolved').fill('Matched the visual.');
    await review.getByRole('button', { name: 'Record clearance' }).click();
    await expect(review.getByRole('button', { name: 'Approve question' })).toBeEnabled();
    await review.getByRole('button', { name: 'Approve question' }).click();
    await expect(review.getByRole('button', { name: 'Create revision draft' })).toBeVisible();
    await expect(review.getByRole('region', { name: 'Reviewer decisions' })).toContainText('Approved');
    await bank.getByRole('button', { name: 'Catalogue', exact: true }).click();
    const entries = width < 640 ? bank.getByRole('list', { name: 'Question versions' }) : bank.getByRole('table');
    await expect(entries).toContainText(itemCode);
    await expect(entries.getByRole('button', { name: 'Review ' + itemCode + ' version 1' })).toBeVisible();
    const geometry = await bank.evaluate((element) => ({ width: element.clientWidth, total: element.scrollWidth }));
    expect(geometry.total).toBeLessThanOrEqual(geometry.width);
    await bank.screenshot({ path: testInfo.outputPath('academic-bank-' + width + '.png') });
    await page.goto('/dashboard/admin/learning-content?version=' + versionId + '&search=' + itemCode);
    await expect(bank.getByLabel('Search questions')).toHaveValue(itemCode);
    await expect(bank.getByRole('region', { name: 'Question review' })).toContainText('Version 1');

  });
}

test('open a worksheet review packet with its provenance in one file', async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('project-odysseus:e2e-auth',
    JSON.stringify({ role: 'admin', email: 'admin.e2e@projectodysseus.test' })));
  const rpcCalls: string[] = [];
  await page.route('**/rest/v1/rpc/**', (route) => {
    const name = route.request().url().split('/').at(-1) ?? '';
    rpcCalls.push(name);
    const json = name === 'get_learning_content_catalog' ? { items: [], skills: [], misconceptions: [] } :
      name === 'get_academic_question_catalog' ? { items: [], total: 0 } :
      name === 'get_learning_activity_content_catalog' ? { activities: [] } : [];
    return route.fulfill({ json });
  });

  await page.goto('/dashboard/admin/learning-content', { waitUntil: 'domcontentloaded' });
  const bank = page.getByRole('region', { name: 'Academic question bank' });
  await expect(bank).toBeVisible({ timeout: 90_000 });
  await bank.getByRole('button', { name: 'Local extraction review', exact: true }).click();
  const input = bank.getByLabel('Review packet or Packet 01 questions.json');
  const packet = {
    schema: 'odysseus.source-review.v1',
    questions: [{ record_id: itemCode, text: 'Calculate the square of 7.', flags: ['missing_source_answer'], import_candidate: true }],
    provenance: [{ id: itemCode, path: source.path, sha256: source.sha256 }],
  };
  const upload = (value: unknown) => input.setInputFiles({
    name: 'review-packet.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(value)),
  });
  await upload({ ...packet, provenance: [{ ...packet.provenance[0], id: 'unknown' }] });
  await expect(bank.getByRole('alert')).toContainText('matching, unique question and source records');
  await upload(packet);
  await expect(bank.getByText('1 records · 0 import candidates')).toBeVisible();
  await bank.getByRole('button', { name: 'Inspect' }).click();
  const evidence = bank.getByRole('region', { name: 'Extraction evidence' });
  await expect(evidence).toContainText(source.path);
  await expect(evidence).toContainText('Unresolved');
  expect(rpcCalls).not.toContain('import_learning_question_drafts');
  expect(rpcCalls).not.toContain('import_academic_question_drafts');
});

test('review real Packet 01 output locally without draft writes', async ({ page }) => {
  const run = process.env.ODYSSEUS_PACKET01_RUN;
  test.skip(!run, 'Set ODYSSEUS_PACKET01_RUN to the ignored local pilot directory.');
  await page.addInitScript(() => window.localStorage.setItem('project-odysseus:e2e-auth',
    JSON.stringify({ role: 'admin', email: 'admin.e2e@projectodysseus.test' })));
  let importCalls = 0;
  await page.route('**/rest/v1/rpc/**', (route) => {
    const name = route.request().url().split('/').at(-1);
    if (name === 'import_academic_question_drafts') importCalls += 1;
    const json = name === 'get_learning_content_catalog' ? { items: [], skills: [], misconceptions: [] } :
      name === 'get_academic_question_catalog' ? { items: [], total: 0 } :
      name === 'get_learning_activity_content_catalog' ? { activities: [] } : [];
    return route.fulfill({ json });
  });
  await page.goto('/dashboard/admin/learning-content', { waitUntil: 'domcontentloaded' });
  const bank = page.getByRole('region', { name: 'Academic question bank' });
  await expect(bank).toBeVisible({ timeout: 90_000 });
  await bank.getByRole('button', { name: 'Local extraction review', exact: true }).click();
  await bank.getByLabel('Packet 01 questions.json').setInputFiles(run + '/questions.json');
  await expect(bank.getByText('335 records · 0 import candidates')).toBeVisible();
  await bank.getByLabel('Packet 01 provenance.json').setInputFiles(run + '/provenance.json');
  await bank.getByRole('button', { name: 'Inspect' }).first().click();
  const evidence = bank.getByRole('region', { name: 'Extraction evidence' });
  await expect(evidence).toContainText('SHA-256');
  await bank.getByRole('button', { name: 'Draft imports', exact: true }).click();
  await bank.getByLabel('Import JSON file').setInputFiles(run + '/import/batch-0001.json');
  await bank.getByRole('button', { name: 'Preview dry run' }).click();
  await expect(bank.getByRole('alert')).toContainText('The Packet 01 pilot batch is empty.');
  expect(importCalls).toBe(0);
});
