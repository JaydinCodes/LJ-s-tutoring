const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..', '..');

function read(...segments) {
  return fs.readFileSync(path.join(root, ...segments), 'utf8');
}

test('student portal polish removes broken glyphs from redesigned routes', () => {
  const files = [
    ['src', 'features', 'students', 'StudentDashboardRoute.tsx'],
    ['src', 'features', 'students', 'StudentAssignmentsRoute.tsx'],
    ['src', 'features', 'students', 'StudentResultsRoute.tsx'],
    ['src', 'features', 'students', 'StudentProgressRoute.tsx'],
    ['src', 'features', 'students', 'StudentCareersRoute.tsx'],
    ['src', 'features', 'students', 'StudentSupportRoutes.tsx'],
  ];

  for (const file of files) {
    const source = read(...file);
    assert.equal(/[ÂÃ�]/.test(source), false, `${file.join('/')} must not include mojibake glyphs`);
    assert.equal(source.includes('â€¢'), false, `${file.join('/')} must not include broken bullet separators`);
  }
});

test('student app header allows long page titles to wrap on phone screens', () => {
  const shell = read('src', 'components', 'dashboard', 'DashboardShell.tsx');

  assert.ok(shell.includes('leading-tight'), 'student top heading should keep wrapped titles compact');
  assert.equal(shell.includes('mt-1 truncate text-2xl'), false, 'student top heading must not clip long titles');
});

test('student navigation uses a desktop hover-reveal rail without a toggle button and keeps the mobile drawer', () => {
  const shell = read('src', 'components', 'dashboard', 'DashboardShell.tsx');

  assert.ok(shell.includes("student: 'lg:grid-cols-[4.25rem_minmax(0,1fr)]'"), 'student desktop sidebar should reserve a slim icon rail column');
  assert.ok(shell.includes("const studentHoverRail = role === 'student'"), 'student desktop sidebar should use the hover-reveal rail pattern');
  assert.ok(shell.includes('onMouseEnter={hoverRail ? () => setHoverExpanded(true) : undefined}'), 'hover rail should expand on pointer hover');
  assert.ok(shell.includes('onFocus={hoverRail ? () => setHoverExpanded(true) : undefined}'), 'hover rail should expand for keyboard focus');
  assert.ok(shell.includes("event.key === 'Escape'"), 'hover rail should collapse on Escape');
  assert.ok(shell.includes("w-[14.5rem] border-r border-white/15 shadow-2xl"), 'hover rail should float over content without shifting layout');
  assert.equal(shell.includes('Collapse navigation'), false, 'student header should not show the desktop collapse sidebar toggle button');
  assert.equal(shell.includes('Expand navigation'), false, 'student header should not show the desktop expand sidebar toggle button');
  assert.match(shell, /fixed inset-y-0 left-0/);
  assert.match(shell, /aria-label="Open navigation"/);
});

test('career Odie surfaces expose dialog semantics only on the careers route', () => {
  const careers = read('src', 'features', 'students', 'StudentCareersRoute.tsx');
  const dialog = read('src', 'features', 'students', 'OdieCareerDialog.tsx');
  const dashboard = read('src', 'features', 'students', 'StudentDashboardRoute.tsx');

  assert.ok(careers.includes("from './OdieCareerDialog'"), 'Careers must own the Odie accessibility surface');
  assert.ok(dialog.includes('role="dialog"'), 'Odie sheet and drawer must expose dialog semantics');
  assert.ok(dialog.includes('if (!open) return null'), 'closed Odie surfaces must be absent from assistive tech');
  assert.ok(dialog.includes('aria-label="Odie career assistant"'), 'Odie dialog must have an accessible label');
  assert.equal(dashboard.includes('Odie career assistant'), false, 'Odie accessibility surface must stay out of the normal dashboard');
});
