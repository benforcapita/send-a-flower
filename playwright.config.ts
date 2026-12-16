import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  timeout: 120000,
  use: { baseURL: "http://127.0.0.1:3120", launchOptions: { args: ["--enable-unsafe-swiftshader"] } },
  webServer: {
    command: "npm run start -- -H 127.0.0.1 -p 3120",
    url: "http://127.0.0.1:3120",
    env: { LOCAL_MOCK: "1", NEXT_TELEMETRY_DISABLED: "1" },
  },
});
