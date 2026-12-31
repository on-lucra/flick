# Source notes

Reviewed 31 December 2026. These sources informed local decisions. These repository snapshots describe engineering choices. The [artwork notes](ART.md) document the original illustrations and bundled Allo font.

## Lauren Tan · @poteto

[SpaceXSI talk, architecture and linting](https://www.youtube.com/watch?v=O_zcc6Xl12g&t=300s) · [pstack verification](https://github.com/cursor/plugins/blob/6806285baa693aa11896f68bdb1b9d12d54ff779/pstack/docs/guide/06-verify-and-ship.md#L9-L49) · [Structural enforcement](https://github.com/cursor/plugins/blob/6806285baa693aa11896f68bdb1b9d12d54ff779/pstack/skills/principle-encode-lessons-in-structure/SKILL.md)

The talk’s public chapter list identifies discussion of linting and verification. The linked pstack material grounds the implementation. Turn recurring feedback into a check. Inspect the actual changed flow. Preserve evidence for a reviewer. A benchmark needs comparable work and an honest range.

## Theo Browne · T3 Code

[Theo's note](https://github.com/pingdotgg/t3code/blob/e275e315ccf5009731b7b3d9565d6387a731d5e4/AGENTS.md#L33-L53) · [Local checks](https://github.com/pingdotgg/t3code/blob/e275e315ccf5009731b7b3d9565d6387a731d5e4/scripts/check-changed.ts#L1-L22) · [CI scope](https://github.com/pingdotgg/t3code/blob/e275e315ccf5009731b7b3d9565d6387a731d5e4/.github/workflows/ci.yml#L12-L24) · [Static toolchain](https://github.com/pingdotgg/t3code/blob/e275e315ccf5009731b7b3d9565d6387a731d5e4/docs/operations/00_development.md#L86-L91)

Measure work added to everyday paths. Use the same change logic locally and in CI. Include dependents. Widen coverage when the base is unknown. Keep the tools small enough for this repository.

## Cloudflare · VoidZero

[Evan You on feedback time](https://blog.cloudflare.com/voidzero-update/) · [Type-aware analysis](https://voidzero.dev/posts/whats-new-nov-2026) · [Workers SDK aggregation and partitions](https://github.com/cloudflare/workers-sdk/blob/22d6e6d40ff236ef345adfe232043c8ee93735d5/.github/workflows/test-and-check.yml#L170-L204) · [Oxlint plugins](https://oxc.rs/docs/guide/usage/linter/js-plugins)

Use existing native tooling and avoid duplicate full program analysis. Measure actual wall time before adding parallel jobs. Keep rules independent of the experimental plugin transport. Cloudflare promotes Vite+ and T3 uses it. Flick selects individual tools because the combined distribution includes an unwanted runner.

## Anomaly · OpenCode

[Real stories and semantic theme roles](https://github.com/anomalyco/opencode/blob/01ee7cf710543236645e8c0f50318d85ad8d8ff2/AGENTS.md#L22-L34) · [Desktop architecture and guardrails](https://github.com/anomalyco/opencode/blob/01ee7cf710543236645e8c0f50318d85ad8d8ff2/packages/desktop/AGENTS.md#L22-L38) · [Changed UI lint](https://github.com/anomalyco/opencode/blob/01ee7cf710543236645e8c0f50318d85ad8d8ff2/.github/workflows/check.yml#L30-L43) · [CI tiers](https://github.com/anomalyco/opencode/blob/01ee7cf710543236645e8c0f50318d85ad8d8ff2/.github/workflows/check-test.yml#L1-L30) · [Blood status](https://github.com/anomalyco/blood#readme)

Use real views, safe fixture services and named visual decisions. Check changed UI files. Separate routine feedback from expensive release work. OpenCode's desktop policy differs from its other workspaces. Flick's owner explicitly excluded unit testing and Playwright, overriding the initial proposal. T3, Effect, pstack and other OpenCode workspaces use automated tests.

## Effect

[UI overview](https://ui.effect.website/) · [Experimental status](https://effect.website/blog/this-week-in-effect/147) · [Case](https://effect.website/docs/v4/api/effect/ui/testing/Case) · [BrowserCase](https://effect.website/docs/v4/api/effect/ui/html/testing/BrowserCase) · [Kit dialog](https://effect.website/docs/v4/api/effect/ui/kit/Dialog) · [Native host](https://effect.website/docs/v4/api/ui-native/NativeApp) · [Type checks](https://github.com/Effect-TS/effect/blob/979c8d24160dbdd64ec33bcb7a384866bbb92bbb/.github/workflows/check.yml#L43-L71) · [Bundle comparison](https://github.com/Effect-TS/effect/blob/979c8d24160dbdd64ec33bcb7a384866bbb92bbb/packages/effect/benchmark/ui/bundle-size/run.mjs#L151-L249)

Use Effect's own view helpers, kit components, service layers and named cases. Keep separate typed host adapters. Inspect a packed, minified real consumer and its added compressed bytes. Check emitted declarations and the actual rendered output.
