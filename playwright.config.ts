import { defineConfig, devices } from '@playwright/test';
import { LIVE } from './tests/support/ports.ts';

export default defineConfig({
  testDir: 'tests/e2e',
  // The tests share one fake server and arrange its data, so they take turns.
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: { baseURL: LIVE, timezoneId: 'UTC', serviceWorkers: 'block', trace: 'retain-on-failure' },
  projects: [
    {
      name: 'chromium',
      use: {
        ...devices['Desktop Chrome'],
        // A second lock on the live site, below anything a test could get wrong.
        launchOptions: { args: ['--host-resolver-rules=MAP *.mdajam.com ~NOTFOUND, MAP *.vercel.app ~NOTFOUND'] },
      },
    },
    { name: 'firefox', use: devices['Desktop Firefox'] },
    { name: 'webkit', use: devices['Desktop Safari'] },
  ],
  webServer: { command: 'node tests/support/serve.ts', url: LIVE, reuseExistingServer: false, timeout: 120_000 },
});
