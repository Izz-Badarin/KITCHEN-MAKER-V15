import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const isWebSplitBuild = process.env.VITE_WEB_SPLIT === "1";

// https://vite.dev/config/
export default defineConfig({
  // Relative base so the single-file build can be opened directly from the
  // filesystem (file://) with no web server required — plane mode safe.
  base: "./",
  server: {
    // allow the sandboxed live-preview host (any *.e2b.app proxy) to reach the dev server
    host: "0.0.0.0",
    port: 3000,
    allowedHosts: true,
  },
  plugins: [
    react(),
    tailwindcss(),
    ...(isWebSplitBuild
      ? []
      : [
          viteSingleFile({
            // keep asset inlining but preserve manifest/sw as separate files in dist for PWA
            removeViteModuleLoader: true,
          }),
        ]),
  ],
  resolve: {
    dedupe: ["react", "react-dom"],
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
  worker: {
    format: "es",
  },
  build: isWebSplitBuild
    ? {
        rollupOptions: {
          output: {
            manualChunks: {
              react: ["react", "react-dom"],
              three: ["three"],
              firebase: ["firebase/app", "firebase/auth", "firebase/firestore"],
              icons: ["lucide-react"],
            },
          },
        },
      }
    : {
        // ensure inline worker works for file://
        assetsInlineLimit: 100000000,
      },
});
