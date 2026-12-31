import { defineConfig } from "@playwright/test";
export default defineConfig({
  workers: 1,
  timeout: 60000,
  use: {
    baseURL: "http://127.0.0.1:4188/firewater-taipei/",
    channel: process.env.CI ? undefined : "chrome",
  },
  webServer: {
    command: "npm run preview -- --host 127.0.0.1 --port 4188 --strictPort",
    url: "http://127.0.0.1:4188/firewater-taipei/",
    reuseExistingServer: true,
  },
});
