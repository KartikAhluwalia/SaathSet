import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:3141";

export default defineConfig({
  testDir: "./e2e",
  use: {
    baseURL,
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 850 } } },
    { name: "mobile", use: { viewport: { width: 375, height: 812 }, hasTouch: true } },
  ],
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 3141",
    url: baseURL,
  },
});
