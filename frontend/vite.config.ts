import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// The backend runs on 127.0.0.1:8000 (jalankan-backend.cmd). The proxy keeps the app same-origin,
// so the backend needs no CORS settings.
const proxy = { "/api": { target: "http://127.0.0.1:8000" } };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { host: "127.0.0.1", port: 5173, strictPort: true, proxy },
  preview: { host: "127.0.0.1", port: 4173, strictPort: true, proxy },
});
