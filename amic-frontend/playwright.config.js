/* global process */
import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

const chromePath = "/usr/bin/google-chrome";
const chromiumLaunchOptions = existsSync(chromePath)
  ? {
      executablePath: chromePath,
      args: typeof process.getuid === "function" && process.getuid() === 0
        ? ["--no-sandbox"]
        : [],
    }
  : {};

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.js",
  globalSetup: "./e2e/global-setup.js",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 10_000 },
  reporter: "list",
  use: {
    baseURL: process.env.E2E_BASE_URL || "http://localhost:15173",
    storageState: "./e2e/.auth/admin.json",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: chromiumLaunchOptions,
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
});
