import { existsSync } from 'node:fs';
import { defineConfig } from '@playwright/test';

// Some machines carry a browser outside Playwright's own cache.
const systemChromium = '/opt/pw-browsers/chromium';
const port = 4173;

export default defineConfig({
  testDir: 'e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: {
    baseURL: `http://localhost:${port}`,
    trace: 'off',
    launchOptions: existsSync(systemChromium) ? { executablePath: systemChromium } : {},
  },
  webServer: {
    // Built with a server address that nothing listens on: every test must work without a backend.
    command: `npm run build && npm run preview -- --port ${port} --strictPort`,
    env: { VITE_API_BASE_URL: 'http://localhost:59999' },
    port,
    reuseExistingServer: false,
  },
});
