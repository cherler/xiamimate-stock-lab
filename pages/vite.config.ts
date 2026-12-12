import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import { constructNotices } from "../apps/agent-construct/static-assets";

export default defineConfig({
  root: fileURLToPath(new URL(".", import.meta.url)),
  publicDir: false,
  base: process.env.PAGES_BASE || "/xiamimate-stock-lab/",
  plugins: [react(),constructNotices('construct/')],
  define: { "import.meta.env.VITE_STATIC_PREVIEW": JSON.stringify("true") },
  build: {
    outDir: "../dist/pages", emptyOutDir: true,
    rollupOptions: {
      input: {
        gallery: fileURLToPath(new URL("index.html", import.meta.url)),
        construct: fileURLToPath(new URL("construct/index.html", import.meta.url)),
      },
    },
  },
  server: { host: "127.0.0.1", port: 5228, strictPort: true },
  preview: { host: "127.0.0.1", port: 5228, strictPort: true },
});
