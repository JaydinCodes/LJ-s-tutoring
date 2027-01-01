const title = 'Uptime check failed';
const marker = '<!-- odysseus-production-health -->';

async function routeHealthAlert({ github, context, results, headerOutcome, probeOutcome, owner }) {
  const repository = { owner: context.repo.owner, repo: context.repo.repo };
  const run = `${context.serverUrl}/${repository.owner}/${repository.repo}/actions/runs/${context.runId}`;
  const affected = (results || []).filter((result) => result.state !== 'healthy')
    .map(({ operation, state, category }) => `${operation} · ${state} · ${category}`);
  if (!results?.length || (affected.length === 0 && probeOutcome !== 'success')) {
    affected.push('monitor · unknown · no_complete_probe_result');
  }
  if (headerOutcome !== 'success') {
    affected.push('public-security-headers · unknown · verification_failed');
  }
  affected.sort();

  const fingerprint = `<!-- states ${affected.join(' | ')} -->`;
  const issues = await github.paginate(github.rest.issues.listForRepo, { ...repository, state: 'open', per_page: 100 });
  const existing = issues.find((issue) => !issue.pull_request && issue.title === title
    && (issue.body?.startsWith(marker) || issue.user?.login === 'github-actions[bot]'));
  const issueRef = existing ? { ...repository, issue_number: existing.number } : null;

  if (!affected.length) {
    if (!issueRef) {
      return 'healthy';
    }
    await github.rest.issues.createComment({ ...issueRef,
      body: `The scheduled public checks passed again. Review any separate authenticated or worker incident before declaring full service recovery. [Verification run](${run})` });
    await github.rest.issues.update({ ...issueRef, state: 'closed', state_reason: 'completed' });
    return 'recovered';
  }

  const link = `${context.serverUrl}/${repository.owner}/${repository.repo}/blob/${context.sha}/docs/operations/INCIDENT_RUNBOOK.md`;
  const details = [...affected.map((state) => `- ${state}`), '', `[Workflow run](${run}) · [Incident runbook](${link})`].join('\n');
  const body = [marker, fingerprint, '', details].join('\n');
  if (!issueRef) {
    const assignees = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i.test(owner || '') ? [owner] : [];
    await github.rest.issues.create({ ...repository, title, body, assignees });
    return 'opened';
  }
  if (existing.body?.includes(fingerprint)) {
    return 'duplicate';
  }

  await github.rest.issues.createComment({ ...issueRef, body: `The affected checks changed.\n\n${details}` });
  await github.rest.issues.update({ ...issueRef, body });
  return 'updated';
}

module.exports = { routeHealthAlert };
