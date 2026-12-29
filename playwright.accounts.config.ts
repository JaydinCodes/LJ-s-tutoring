import { defineConfig } from '@playwright/test';

// Exercise the normal Supabase browser client against test-owned HTTP responses.
const port = Number(process.env.ACCOUNT_QA_PORT ?? 54281);
const origin = `http://127.0.0.1:${port}`;
export default defineConfig({
  testDir: './tests/e2e-accounts',
  workers: 1,
  timeout: 75_000,
  expect: { timeout: 12_000 },
  use: {
    baseURL: origin, serviceWorkers: 'block', reducedMotion: 'reduce',
    ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH ? { launchOptions: { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH } } : {}),
  },
  webServer: {
    command: process.env.ACCOUNT_QA_STATIC === 'true'
      ? `npx http-server dist -a 127.0.0.1 -p ${port} -c-1 --silent`
      : `npx vite --config vite.app.config.ts --host 127.0.0.1 --port ${port} --strictPort`,
    url: origin,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { VITE_E2E_AUTH_MOCK: 'false', VITE_SUPABASE_URL: origin, VITE_SUPABASE_ANON_KEY: 'fixture-only' },
  },
});
