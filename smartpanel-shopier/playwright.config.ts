import path from "node:path";
import { defineConfig, devices } from "@playwright/test";

const projectRoot = __dirname;

export default defineConfig({
  testDir: path.join(projectRoot, "tests"),
  fullyParallel: false,
  reporter: [["list"]],
  timeout: 120_000,
  expect: {
    timeout: 10_000,
  },
  use: {
    headless: false,
    trace: "on-first-retry",
    video: "retain-on-failure",
    screenshot: "only-on-failure",
    launchOptions: {
      slowMo: 50,
    },
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});

