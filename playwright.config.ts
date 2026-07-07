import { defineConfig, devices } from "@playwright/test";
import { resolve } from "node:path";

const e2eDbUrl = `file:${resolve(process.cwd(), "data", "e2e.db")}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 2 : 0,
  workers: 1,
  reporter: "list",
  use: {
    baseURL: "http://localhost:3000",
    trace: "on-first-retry",
  },
  globalSetup: "./e2e/global-setup.ts",
  webServer: [
    {
      command:
        "bun run --cwd packages/db use:sqlite && bun run --cwd packages/db migrate && bun run --cwd packages/db seed && bun run --cwd apps/api dev",
      url: "http://localhost:4000/health",
      reuseExistingServer: !process.env.CI,
      env: {
        DB_DIALECT: "sqlite",
        DATABASE_URL: e2eDbUrl,
        BETTER_AUTH_SECRET: "test-secret-min-32-characters-long",
        PUBLIC_API_URL: "http://localhost:4000",
        PUBLIC_APP_URL: "http://localhost:3000",
        PORT: "4000",
      },
      stdout: "pipe",
      stderr: "pipe",
    },
    {
      command: "bun run --cwd apps/web dev",
      url: "http://localhost:3000",
      reuseExistingServer: !process.env.CI,
      env: {
        NEXT_PUBLIC_API_URL: "http://localhost:4000",
        NEXT_PUBLIC_APP_URL: "http://localhost:3000",
        API_INTERNAL_URL: "http://localhost:4000",
      },
      stdout: "pipe",
      stderr: "pipe",
    },
  ],
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
