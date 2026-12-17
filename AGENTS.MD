DEVELOPMENT RULES

- Implement directly in the repository.
- Inspect only relevant files and dependencies.
- Reuse existing architecture, components and Supabase infrastructure.
- Avoid unnecessary rewrites, dependencies and abstractions.
- Preserve existing functionality and production data.
- Use incremental, non-destructive database migrations.
- Maintain consistent branding and responsive interfaces.
- Fix issues discovered within the current scope.

TESTING RULES

- Run tests relevant to changed functionality first.
- Do not run the entire 500+ test suite for every change.
- Use targeted test files, test names and affected modules.
- Lint changed files where supported.
- Avoid repeated builds when no relevant code has changed.
- Use mocked external services for routine testing.
- Run broader regression tests when shared architecture, authentication, permissions or database changes warrant them.
- Reserve full regression testing for integration milestones and release readiness.
- Never disable existing tests or weaken CI checks to obtain passing results.

TOKEN EFFICIENCY

- Avoid lengthy explanations and repeated requirements.
- Do not print entire files, code diffs or successful test logs.
- Make routine implementation decisions independently.
- Work exclusively on the requested packet.
- Report only changes, verification results and outstanding blockers.
- Never claim unverified functionality is complete.