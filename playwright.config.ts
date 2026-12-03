import fs from 'node:fs';
import path from 'node:path';
import { defineConfig } from '@playwright/test';

const localCachedHeadless = path.join(
  process.env.LOCALAPPDATA || '',
  'ms-playwright',
  'chromium_headless_shell-1243',
  'chrome-headless-shell-win64',
  'chrome-headless-shell.exe'
);

const useLocalExe = !process.env.CI && fs.existsSync(localCachedHeadless);

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 45000,
  fullyParallel: false,
  use: {
    baseURL: 'http://127.0.0.1:4173/Yantra-Care-Atlas/',
    headless: true,
    viewport: { width: 1440, height: 900 },
    ...(useLocalExe ? { launchOptions: { executablePath: localCachedHeadless } } : {}),
  },
  webServer: {
    command: 'npx vite preview --port 4173 --host 127.0.0.1 --base=/Yantra-Care-Atlas/',
    url: 'http://127.0.0.1:4173/Yantra-Care-Atlas/',
    reuseExistingServer: false,
    timeout: 30000,
  },
});
