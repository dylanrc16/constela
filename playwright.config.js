import { defineConfig, devices } from '@playwright/test';

const PUERTO = 4180;
export default defineConfig({
  testDir: 'e2e',
  forbidOnly: Boolean(process.env.CI),
  reporter: 'list',
  use: { baseURL: `http://localhost:${PUERTO}`, locale: 'es-CR', serviceWorkers: 'block' },
  projects: [
    { name: 'celular', use: { ...devices['Pixel 7'] } },
    { name: 'escritorio', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } },
  ],
  webServer: { command: 'node server/index.js', env: { PORT: String(PUERTO) }, url: `http://localhost:${PUERTO}/api/salud`, reuseExistingServer: false },
});
