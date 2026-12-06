import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: '*.spec.js', testIgnore: 'parked/**',
  timeout: 60000,
  retries: 0,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:8741', trace: 'off' },
  webServer: { command: 'npm run build --silent && PORT=8741 node scripts/serve.mjs', cwd: '../..', url: 'http://127.0.0.1:8741/index.html', reuseExistingServer: false, stdout: 'ignore', stderr: 'ignore', timeout: 60000 },
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'webkit', use: { ...devices['Desktop Safari'] } },
    { name: 'firefox', use: { ...devices['Desktop Firefox'] } },
  ],
});
