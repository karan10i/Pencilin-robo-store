import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// In development the pages run on :5173 and pass /api on to the backend on :8000.
export default defineConfig({
  plugins: [react()],
  build: { assetsInlineLimit: 0 }, // the backend's security policy blocks inline assets
  server: { proxy: { "/api": "http://127.0.0.1:8000" } },
});
