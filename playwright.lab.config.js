import { defineConfig } from '@playwright/test';

// Exercise the development UI, not the production build used by test:e2e.
export default defineConfig({
  testDir: './tests/lab',
  timeout: 60000,
  expect: { timeout: 10000 },
  use: { baseURL: 'http://127.0.0.1:5174', viewport: { width: 1440, height: 960 } },
  webServer: [
    { command: 'LAB=1 PORT=3003 PLAYTEST_DIR=./test-results/lab-logs node server/index.js', url: 'http://127.0.0.1:3003/api/health' },
    { command: 'GAME_SERVER=http://127.0.0.1:3003 npx vite --host 127.0.0.1 --port 5174 --strictPort', url: 'http://127.0.0.1:5174/dev' },
  ],
});
