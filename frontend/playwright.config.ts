import { defineConfig, devices } from "@playwright/test";

// The tests run against servers that Dion starts manually. Nothing here starts a server.
//   frontend: cd frontend && npm run dev            (http://127.0.0.1:5173)
//   backend:  cd backend && uv run fastapi dev app/main.py   (http://127.0.0.1:8000)
// Override the target with E2E_BASE_URL (for example a `vite preview` on 4173).
const baseURL = process.env.E2E_BASE_URL ?? "http://127.0.0.1:5173";

export default defineConfig({
  testDir: "./e2e",
  testMatch: "**/*.spec.ts",
  fullyParallel: true,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    viewport: { width: 390, height: 844 },
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "mobile-chromium",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } },
    },
  ],
});
