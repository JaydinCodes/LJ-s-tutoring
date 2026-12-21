const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');

function read(...segments) {
  return fs.readFileSync(path.join(root, ...segments), 'utf8');
}

test('careers page is a URL-backed future plan with the required student sections', () => {
  const source = read('src', 'features', 'students', 'StudentCareersRoute.tsx');
  const components = read('src', 'features', 'students', 'StudentPathwayBuilderComponents.tsx');

  const plan = read('src', 'features', 'students', 'StudentFuturePathway.tsx');
  assert.ok(source.includes('<StudentFuturePathway'), 'the route must render the selected career plan');
  assert.ok(plan.includes('My Future Plan'), 'the plan must identify itself in its header');
  assert.ok(plan.includes('data-testid="pathway-primary-action"'), 'the plan must offer a recommended next step');
  assert.ok(components.includes('Choose a career to plan for'), 'the empty plan must offer career selection');
  for (const label of ['Your pathway', 'Career goal', 'Subject and APS fit', 'Study routes', 'Programme eligibility', 'What to improve next', 'Alternative routes', 'Ask Odie to explain this pathway']) {
    assert.ok(components.includes(label), `${label} section must be present`);
  }
  assert.ok(source.includes("searchParams.get('career')"), 'selected career must live in the URL');
  assert.ok(source.includes('profile.savedCareers'), 'saved careers must remain persisted');
  assert.ok(components.includes('aria-expanded={expanded}'), 'mobile programme cards must expose disclosure state');
});

test('Odie career chat streams with stop support and bounded memory', () => {
  const source = read('src', 'features', 'students', 'StudentCareersRoute.tsx');
  const dialog = read('src', 'features', 'students', 'OdieCareerDialog.tsx');
  const client = read('src', 'lib', 'supabase', 'edgeFunctions.ts');

  assert.ok(source.includes("streamSupabaseFunctionText('odie-careers-chat-stream'"), 'careers page must use the streaming Odie Edge Function');
  assert.ok(source.includes('AbortController'), 'student must be able to stop generation');
  assert.ok(dialog.includes('onClick={onStop}'), 'stop control must be rendered');
  assert.ok(source.includes('MAX_CHAT_MESSAGES = 12'), 'chat state must have a max message limit');
  assert.ok(source.includes('slice(-MAX_CHAT_MESSAGES)'), 'chat history must be trimmed');
  assert.ok(client.includes('response.body.getReader()'), 'Edge Function stream client must read streamed chunks');
  assert.ok(client.includes("contentType.includes('text/html')"), 'stream client must reject SPA fallback HTML');
  assert.ok(client.includes('api_html_response'), 'stream client must guard against HTML chunks being rendered as chat');
});

test('Odie remains scoped to the careers student route', () => {
  const routeFiles = fs.readdirSync(path.join(root, 'src', 'features', 'students'))
    .filter((file) => /^Student.*Route\.tsx$/.test(file));

  for (const file of routeFiles) {
    const source = read('src', 'features', 'students', file);
    if (file === 'StudentCareersRoute.tsx') {
      assert.ok(source.includes("from './OdieCareerDialog'"), 'careers route owns Odie');
    } else {
      assert.ok(!source.includes('Ask Odie'), `${file} must not expose Odie chat`);
      assert.ok(!source.includes('careers-chat/stream'), `${file} must not call Odie careers streaming`);
    }
  }
});
