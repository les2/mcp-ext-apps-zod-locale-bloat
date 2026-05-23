import { defineConfig } from "vite";

// Pre-load plugin that rewrites zod v4's locales index to re-export only
// English. Enable by setting USE_PLUGIN=1.
//
// Why this works: zod v4's `classic/external.js` does
//   `export * as locales from "../locales/index.js"`
// and the MCP SDK does `import * as z from 'zod/v4'`. When Rollup sees a
// namespace re-export through a namespace import, it can't prove
// `z.locales.fr` is unused, so it keeps every locale module. Replacing the
// resolved `locales/index.js` with an `en`-only stub preserves the namespace
// shape while keeping the other ~50 files out of the module graph entirely.
const zodLocalesEnOnly = {
  name: "zod-locales-en-only",
  enforce: "pre",
  load(id) {
    if (/[\\/]zod[\\/](?:v4[\\/])?locales[\\/]index\.js$/.test(id)) {
      return 'export { default as en } from "./en.js";';
    }
    return null;
  },
};

const useFix = process.env.USE_PLUGIN === "1";

export default defineConfig({
  plugins: useFix ? [zodLocalesEnOnly] : [],
  build: {
    sourcemap: true,
    minify: false, // makes greps and source-content inspection easy
    outDir: useFix ? "dist-fixed" : "dist",
    emptyOutDir: true,
  },
});
