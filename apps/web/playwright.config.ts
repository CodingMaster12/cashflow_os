import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 45_000,
  workers: 3,
  fullyParallel: true,
  use: { baseURL: process.env.E2E_URL ?? "http://localhost:3000", trace: "retain-on-failure", contextOptions: { reducedMotion: "reduce" } },
});
