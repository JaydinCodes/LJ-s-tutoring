const { gunzipSync } = require('node:zlib');

async function publish() {
  const parts = [process.env.GRADE9_WORKSHEET_RELEASE_01?.trim(), process.env.GRADE9_WORKSHEET_RELEASE_02?.trim()];
  if (parts.every((part) => !part)) {
    console.log('No private worksheet batch was supplied for this deployment.');
    return;
  }
  if (parts.some((part) => !part || part.length > 48_000)) throw new Error('Invalid private worksheet package encoding.');
  const compressed = parts.join('');
  const token = process.env.SUPABASE_ACCESS_TOKEN;
  const project = process.env.SUPABASE_PRODUCTION_PROJECT_REF;
  if (!token || !/^[a-z0-9]{20}$/.test(project ?? '')) throw new Error('Worksheet deployment credentials are unavailable.');
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(compressed)) {
    throw new Error('Invalid private worksheet package encoding.');
  }

  const { snapshot, questions } = JSON.parse(gunzipSync(Buffer.from(compressed, 'base64'), { maxOutputLength: 2_000_000 }));
  if (!/^[a-f0-9]{64}$/.test(snapshot ?? '') || !Array.isArray(questions) || questions.length < 1 || questions.length > 2000) {
    throw new Error('Invalid private worksheet package.');
  }
  const url = `https://api.supabase.com/v1/projects/${project}/database/query`;
  const result = await fetch(url, {
    method: 'POST',
    headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: JSON.stringify({
      query: 'select private.publish_grade9_worksheet_questions($1::text, $2::jsonb) as release',
      parameters: [snapshot, JSON.stringify(questions)],
    }),
    signal: AbortSignal.timeout(110_000),
  });
  // The management API can include values from failed database rows in its body.
  // Report only status and counts, because this repository's CI logs are public.
  if (!result.ok) throw new Error(`Worksheet publication returned HTTP ${result.status}.`);
  const response = await result.json();
  const verified = response?.[0]?.release;
  if (verified?.submitted !== questions.length || !Number.isInteger(verified.available) || verified.available !== questions.length) {
    throw new Error('The database did not confirm the full worksheet batch as available.');
  }
  console.log(`Published worksheet prompts available to Grade 9 learners: ${verified.available}.`);
}

publish().catch((error) => {
  // JSON parsing and request error details can contain unredacted worksheet data.
  const allowed = /^(?:Worksheet publication returned HTTP \d+\.|Worksheet deployment credentials are unavailable\.|Invalid private worksheet package(?: encoding)?\.|The database did not confirm the full worksheet batch as available\.)$/;
  console.error(allowed.test(error.message) ? error.message : 'Private worksheet publication failed.');
  process.exitCode = 1;
});
