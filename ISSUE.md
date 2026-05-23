# `@modelcontextprotocol/ext-apps` consumers ship ~140K of unused zod v4 locale files in browser bundles

## Summary

Any browser app that depends on `@modelcontextprotocol/ext-apps` (and therefore on `@modelcontextprotocol/sdk`) bundles **all ~50 zod v4 locale files** — Spanish, French, German, Japanese, Chinese, Korean, Russian, etc. — because of a tree-shaking dead-end in the transitive zod chain. On our widget (Ember + Vite + Rollup) this was ~140K of dead weight, ~20% of the final bundle.

The end result is that every browser bundle currently ships translated error strings like `数値過大：期望`, `Trop court`, `demasiado corto`, `zu kurz` — none of which are ever displayed, since the SDK only uses zod's English error messages at runtime.

A minimal reproduction is available at https://github.com/les2/mcp-ext-apps-zod-locale-bloat — `npm install && npm run compare` builds twice (without and with the workaround) and prints the size delta.

## Reproduction

Any Vite/Rollup/Webpack build that imports from `@modelcontextprotocol/ext-apps` will exhibit this. Verify with `vite-bundle-analyzer` or by grepping the production bundle:

```bash
grep -oE "Trop court|trop petit|zu kurz|要小于|数値過大" dist/assets/*.js
```

If you get matches, you're shipping locale strings you don't use.

## Root cause

The chain:

1. **Zod v4** — `zod/v4/classic/external.js` does a namespace re-export of all locales:

   ```js
   export * as locales from "../locales/index.js";
   ```

   ...where `locales/index.js` re-exports ~50 per-language modules:

   ```js
   export { default as ar } from "./ar.js";
   export { default as de } from "./de.js";
   export { default as en } from "./en.js";
   // ... 47 more
   ```

2. **MCP SDK** — `@modelcontextprotocol/sdk/dist/esm/types.js` consumes zod via namespace import:

   ```js
   import * as z from 'zod/v4';
   ```

3. **Rollup tree-shaking gives up** — when a namespace import (`* as z`) meets a namespace re-export (`export * as locales`), the bundler can't prove `z.locales.fr` is unused, so it conservatively keeps the entire `locales` namespace. Zod's `sideEffects: false` doesn't help — this isn't about side effects, it's about the bundler preserving the live namespace binding.

The same pattern also drags in the entire `toJSONSchema` / `fromJSONSchema` / `JSONSchemaGenerator` machinery (`zod/v4/core/json-schema-{processors,generator}.js`, `to-json-schema.js`, `classic/from-json-schema.js` — another ~64K of source) which is purely a server-side concern but reaches the browser too.

## Workaround

A pre-load Vite plugin that rewrites zod's locales index to re-export only English:

```js
// vite.config.mjs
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

export default defineConfig({
  plugins: [
    zodLocalesEnOnly,
    // ... your other plugins
  ],
});
```

The regex matches both `.../zod/v4/locales/index.js` (the one `classic/external.js` re-exports) and `.../zod/locales/index.js` (which just re-exports `v4/locales`). The `locales` namespace still exists in the resulting bundle, but contains only `en` — the other 49 files never enter the module graph, so Rollup never reads them.

A `resolve.alias` approach is fragile here because pnpm-hashed paths and zod's subpath exports make the source path a moving target. A `load(id)` hook with `enforce: 'pre'` runs before any other loader, matches on the resolved disk path, and works regardless of how the package manager structures `node_modules`.

## Suggested fixes (in rough order of impact-to-effort)

1. **In `@modelcontextprotocol/sdk`** — change `import * as z from 'zod/v4'` in `types.js` (and similar files) to named imports. Rollup can tree-shake through `import { object, string, literal, ... } from 'zod/v4'` because it sees exactly which keys are accessed. This is the cleanest fix and has zero impact on consumers.

2. **In `@modelcontextprotocol/ext-apps`** — add a note to the README and/or a build-config recipe documenting this for consumers building browser bundles. Possibly ship the `vite.config` snippet above as a copy-paste reference.

3. **Upstream in zod** — there's no immediate path here without a breaking change, but a `zod/v4/lite` subpath that omits the namespace re-exports would let consumers opt in.

## Environment

- `@modelcontextprotocol/ext-apps@1.7.1`
- `@modelcontextprotocol/sdk@1.29.0`
- `zod@4.4.3`
- Vite 8 + Rollup (rolldown) 1.0.0-rc.17