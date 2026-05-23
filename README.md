# Minimal reproduction: zod v4 locale bloat in `@modelcontextprotocol/ext-apps` consumers

This repo reproduces, in ~30 lines of code, the issue where any browser app that depends on `@modelcontextprotocol/ext-apps` bundles all ~50 zod v4 locale files (~140K of translated error strings) regardless of which language the app uses.

See [`ISSUE.md`](./ISSUE.md) for the full writeup intended for filing upstream.

## Reproduce

```bash
npm install
npm run compare
```

`npm run compare` builds twice (without and with the workaround plugin) and prints a side-by-side size comparison plus a grep for foreign-locale strings in the bundles.

Expected output:

```
no plugin       dist/assets/index-XXXXXX.js              581.7 KiB   foreign-locale patterns matched: 7/7
with plugin     dist-fixed/assets/index-XXXXXX.js        378.7 KiB   foreign-locale patterns matched: 0/7

Saved: 203.0 KiB (34.9% reduction)
```

The percentage is larger in this minimal repro than in a real app (35% vs ~20% in our production widget) because there's nothing else in the bundle to dilute it — the locale strings dominate. In any browser app that imports `@modelcontextprotocol/ext-apps`, the **absolute** savings are roughly the same (~140-200K depending on how the bundler decides to inline things) regardless of total bundle size.

To run the builds individually:

```bash
npm run build          # baseline — locale bloat present
npm run build:fixed    # with the workaround plugin in vite.config.mjs
```

To manually check the baseline bundle for non-English error strings:

```bash
grep -oE "Trop court|trop petit|zu kurz|要小于|数値過大" dist/assets/*.js | wc -l
```

## What this contains

| File | Purpose |
|---|---|
| `src/main.js` | Minimum import surface — instantiates the ext-apps `App` class, which drags in the full SDK + zod graph. |
| `vite.config.mjs` | Build config. When `USE_PLUGIN=1` is set, includes the `zodLocalesEnOnly` pre-load plugin documented in `ISSUE.md`. |
| `compare.mjs` | Reads both `dist/` and `dist-fixed/` bundles, reports sizes and locale-string hits. |
| `ISSUE.md` | Full root-cause writeup intended to be posted as an issue. |

## Versions

Pinned in `package.json`:

- `@modelcontextprotocol/ext-apps@1.7.1`
- `@modelcontextprotocol/sdk@1.29.0`
- `zod@4.4.3`
- `vite@^8`

The pattern reproduces in any Rollup-based bundler (Vite, Rollup directly, rolldown). Webpack and esbuild behave the same way against `export * as` namespace re-exports.
