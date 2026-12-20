// Automatic checks for PragatStage. Run them with `npm test` in apps/desktop.
// Each test opens the real app (Electron) with an empty library of its own, so nothing on this computer is touched.
const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: 'tests',
  // One app at a time: several copies fighting over the keyboard and screen sizes make results unreliable.
  workers: 1,
  fullyParallel: false,
  timeout: 180_000,
  expect: { timeout: 8_000 },
  retries: process.env.CI ? 1 : 0,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['list'], ['github'], ['html', { open: 'never' }]] : [['list'], ['html', { open: 'never' }]],
  outputDir: 'test-results',
  use: { trace: 'retain-on-failure', screenshot: 'only-on-failure' },
});
