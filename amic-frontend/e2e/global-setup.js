/* global process */
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import { chromium, expect } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL || "http://localhost:15173";
const authDirectory = path.resolve("e2e/.auth");
const authFile = path.join(authDirectory, "admin.json");
const adminEmail = "e2e-admin@example.org";
const adminPassword = "E2E-local-only-password-2027";

export default async function globalSetup() {
  await mkdir(authDirectory, { recursive: true });
  const chromePath = "/usr/bin/google-chrome";
  const browser = await chromium.launch(
    existsSync(chromePath)
      ? {
          executablePath: chromePath,
          args: typeof process.getuid === "function" && process.getuid() === 0
            ? ["--no-sandbox"]
            : [],
        }
      : {},
  );
  const context = await browser.newContext();
  const page = await context.newPage();

  try {
    await page.goto(baseURL);
    await page.getByLabel("Adresse email :").fill(adminEmail);
    await page.getByLabel("Mot de passe :").fill(adminPassword);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await page.waitForURL("**/dashboard");
    await expect(page.getByRole("button", { name: "Notifications" })).toBeVisible();
    await context.storageState({ path: authFile });
  } finally {
    await browser.close();
  }
}
