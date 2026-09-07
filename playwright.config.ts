import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  reporter: "html",
  use: {
    baseURL: "http://localhost:3101",
    trace: "on-first-retry",
  },
  webServer: [
    {
      command: "../event_ticketing/gradlew -p ../event_ticketing bootRun",
      url: "http://localhost:8180/api/ping",
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        ...process.env,
        SPRING_PROFILES_ACTIVE: "local,e2e",
        SERVER_PORT: "8180",
      },
    },
    {
      command: "./node_modules/.bin/next dev -p 3101",
      url: "http://localhost:3101",
      reuseExistingServer: false,
      env: {
        ...process.env,
        NEXT_PUBLIC_API_BASE_URL: "http://localhost:8180/api",
        NEXT_PUBLIC_API_MOCKING: "disabled",
      },
    },
  ],
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
});
