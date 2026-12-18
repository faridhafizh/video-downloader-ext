import { resolve } from "node:path";
import { defineConfig } from "vite";
import preact from "@preact/preset-vite";

/**
 * Build two entries:
 *  - popup.html       -> the action popup UI
 *  - service-worker   -> the MV3 background worker (emitted as service-worker.js)
 *
 * public/manifest.json is copied verbatim into dist/ and references those
 * two emitted files, so the dist/ folder is loadable as an unpacked extension.
 */
export default defineConfig({
  plugins: [preact()],
  resolve: {
    alias: {
      "@": resolve(__dirname, "./src"),
    },
  },
  publicDir: "public",
  build: {
    outDir: "dist",
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, "popup.html"),
        "service-worker": resolve(__dirname, "src/background/service-worker.ts"),
      },
      output: {
        entryFileNames: "[name].js",
        chunkFileNames: "chunks/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
});
