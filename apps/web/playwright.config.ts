import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  // CI machines draw the scenes without a graphics card, so everything there takes longer.
  timeout: process.env.CI ? 120_000 : 45_000,
  expect: { timeout: process.env.CI ? 20_000 : 5_000 },
  workers: 3,
  fullyParallel: true,
  use: { baseURL: process.env.E2E_URL ?? "http://localhost:3000", trace: "retain-on-failure", contextOptions: { reducedMotion: "reduce" } },
});
