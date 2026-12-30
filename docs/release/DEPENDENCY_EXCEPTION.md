# Dependency remediation register

**Original verification:** 2026-08-03

**Packet 20R update, 2026-12-30.** The draft follow-up pins Vite 6.4.6 to fix GHSA-p4f5-76q4-ffq7 and GHSA-587h-7wmj-h5pm. Local full npm audit found zero critical, 23 high, 16 moderate and four low package findings. The production audit passes at the high threshold and lists two low findings in KaTeX and Mafs. The app build excludes the KaTeX implementation via its existing stub. High development and QA advisories still require scoped owner disposition. [Packet 20R evidence](../../releases/evidence/PACKET_20R_RELEASE_CLOSURE.md)

**2026-12-16 update:** The production audit now found a high-severity React Router 6 issue. React Router DOM and its router dependency have been upgraded to 7.18.8 in the proposed CI optimisation branch; a lockfile-only production audit reported zero vulnerabilities. Full type-check, route/browser tests, and static-build budgets must pass before release. Remaining dev-toolchain findings are not resolved by this router update.

`npm audit fix --package-lock-only` resolved the non-breaking PostCSS, Rollup,
and Picomatch advisories. REPO-01 also removed the unused direct `date-fns`,
`recharts`, and `ws` declarations and classified the Vite/Tailwind plugins as
build-only dependencies.

The original (August) residual counts were:

- `npm audit --omit=dev --json`: 2 affected packages, both moderate
  (`react-router-dom` and its `react-router` dependency; three advisory records).
- `npm audit --json`: 9 affected package entries (2 low, 5 moderate, 2 high),
  including build/QA-only dependency chains.

| Dependency | Finding | Required remediation | Owner / gate |
|---|---|---|---|
| React Router | Router 6 advisories, including a high-severity route-matching denial of service | Upgrade to 7.18.8; verify role guards, redirects, direct routes and navigation flows before release. | Frontend; production audit passed against the candidate lockfile. Runtime CI validation pending. |
| Vite 5 / esbuild | One high Vite finding plus related moderate Vite/esbuild development-server findings | Upgrade to Vite 8 and its supported React plugin, then validate local development, production chunks, and the DigitalOcean build. | Platform; required before the next tooling upgrade release. |
| Lighthouse CI toolchain | `@lhci/cli` reaches vulnerable `tmp`, `uuid`, `inquirer`, and `external-editor` versions; npm offers no safe in-range repair | Track an upstream release or replace the runner. Do not accept npm's suggested forced downgrade to `@lhci/cli@0.1.0`. | QA tooling; isolated to CI/development execution and reviewed before any Lighthouse tooling upgrade. |

The Vite and Lighthouse chains are build/development-tooling concerns in the
current static deployment; the React Router findings are in the production
dependency graph. Development-tooling findings remain upgrade work and must not be silently waived.
This register is a time-bounded disposition, not a claim that the advisories
are fixed.
