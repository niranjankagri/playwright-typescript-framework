import { defineConfig, devices } from '@playwright/test';
import { env } from './src/config/env';

/**
 * Projects:
 *  - api:      REST API tests, no browser at all
 *  - chromium, firefox, webkit: the UI tests, once per browser engine
 *  - visual:   screenshot comparisons against stored baselines (Chromium only, baselines made on Linux by CI)
 *
 * Run one project with --project, e.g.  npx playwright test --project=chromium
 * Tests that need a logged-in user get it through the API per test
 * (test.use({ loggedIn: true }), see src/fixtures/test.ts), so there is no setup project.
 */
export default defineConfig({
  testDir: './tests',
  // Every test is independent, so tests inside one file may run in parallel too.
  fullyParallel: true,
  // A stray test.only must never pass CI silently by skipping the rest of the suite.
  forbidOnly: env.isCI,
  // Public demo site: retry on CI to tell a real failure from a one-off network hiccup.
  retries: env.isCI ? 2 : 0,
  // The shared demo site rate-limits hard bursts; a few workers are fast and polite.
  workers: env.isCI ? 2 : 4,
  timeout: 45_000,
  expect: {
    // The shop's API sometimes holds every request for 10 s and then answers 200 (README, "Lessons"): wait longer than that.
    timeout: 15_000,
    // Shared settings for every toHaveScreenshot() in the visual tests.
    toHaveScreenshot: {
      // Stop CSS animations and transitions and hide the text cursor, so both never change an image.
      animations: 'disabled',
      caret: 'hide',
      // Up to 1% of the pixels may differ (anti-aliasing noise); a real layout change is far more.
      maxDiffPixelRatio: 0.01,
    },
  },

  // On CI every shard writes a blob report (named after the shard, e.g. report-chromium-1.zip, so they don't collide);
  // later jobs merge them per project (JUnit + JSON) and into one HTML report. Locally: list + HTML.
  reporter: env.isCI
    ? [
        ['github'],
        ['list'],
        ['blob', { fileName: `report-${process.env.BLOB_NAME ?? 'all'}.zip` }],
        ['junit', { outputFile: 'test-results/junit.xml' }],
        // JUnit records a test that passed on a retry as plain passed; the JSON report keeps every
        // attempt, so Quality Intelligence can show such tests as flaky
        ['json', { outputFile: 'test-results/results.json' }],
      ]
    : [['list'], ['html', { open: 'never' }]],

  use: {
    baseURL: env.baseUrl,
    // The shop marks its elements with data-test="...", so getByTestId() reads that attribute.
    testIdAttribute: 'data-test',
    // Evidence for failures only: keeps passing runs fast and the report small.
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    // Video only when a test is retried. 'retain-on-failure' records every test and
    // encodes the video at teardown, which made each test ~25 s slower locally.
    video: 'on-first-retry',
    actionTimeout: 15_000,
    navigationTimeout: 30_000,
  },

  projects: [
    {
      name: 'api',
      testDir: './tests/api',
      // No browser settings: API tests use the apiRequest fixture (bound to env.apiUrl).
    },
    {
      name: 'chromium',
      testDir: './tests/ui',
      use: { ...devices['Desktop Chrome'] },
    },
    {
      name: 'firefox',
      testDir: './tests/ui',
      use: { ...devices['Desktop Firefox'] },
    },
    {
      name: 'webkit',
      testDir: './tests/ui',
      use: { ...devices['Desktop Safari'] },
    },
    {
      // One browser only: a baseline image is valid for one browser on one operating system.
      name: 'visual',
      testDir: './tests/visual',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
});
