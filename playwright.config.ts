import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/e2e",
  timeout: 60000,
  use: {
    baseURL:
      process.env.PLAYWRIGHT_BASE_URL ??
      "https://oyakovytskyi.github.io/pdf-insight/",
    viewport: { width: 360, height: 800 },
  },
  workers: 1,
});
