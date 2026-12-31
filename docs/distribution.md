# Private distribution

Build the archives from this checkout with Node 24.10+ and pnpm 10.11.1.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm run distribution
```

The [release script](../scripts/release.mjs) writes verified artifacts to `.flick/packages/`. Use `pnpm run artifacts` to pack without the consumer build.

| File | Contents |
| --- | --- |
| `flick-core-0.1.0.tgz` | Dependency-free locale, money and token helpers |
| `flick-dev-0.1.0.tgz` | CLI, Oxlint plugin, schema and preview workbench |
| `preflight.json` | Archive hashes, diagnostics, compiler results and production bundle inventory |

## Install

Copy both archives to the app’s `vendor/` directory. The app provides Effect 4.2.1 and Vite 8.3.7 or later in the 8.x series.

```sh
pnpm add --save-exact effect@4.2.1 ./vendor/flick-core-0.1.0.tgz
pnpm add -D --save-exact ./vendor/flick-dev-0.1.0.tgz vite@8.3.7
pnpm exec flick init --locale fr-CA --currency CAD
pnpm exec flick mock Profile
pnpm exec flick dev
```

`init` creates `flick.config.json` and `flick.locale.ts`. Repeating it preserves edits. Set up your [catalog](catalog.md) and import your app’s styles in the [preview](previews.md).

Use `flick theme` to refresh locale defaults and any [optional theme tokens](theming.md). Commit the generated files and check them with `flick theme --check`.

## Downstream verification

An isolated [consumer](../scripts/consumer/dinner.ts.txt) installs the archives with scripts and automatic peer installation disabled. It registers [local controls](../scripts/consumer/ui.ts.txt), a [glyph](../scripts/consumer/icons.ts.txt) and an [action layout](../scripts/consumer/order.ts.txt).

The first check flags [duplicate controls and long labels](../scripts/consumer/rejected/controls.ts.txt), [style drift](../scripts/consumer/rejected/dinner.css.txt) and inconsistent translations. The [corrected view](../scripts/consumer/corrected/controls.ts.txt) passes the same checks.

The production build verifies that the app owns its UI and styles. It rejects unexpected fonts, preview modules, CLI code and missing CSS tokens.

## TypeScript 5.9 limitation

TypeScript 7 checks the consumer with library checks enabled. TypeScript 5.9.3 reports eight diagnostics in Effect 4.2.1 declarations. The release script compares those diagnostics with a bare Effect import and also builds the app with `skipLibCheck`.
