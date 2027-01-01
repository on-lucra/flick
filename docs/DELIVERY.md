# Verification notes

## What ships

- [Core](../packages/core/README.md) contains locale, currency, [form validation](validation.md) and optional token helpers. It has no dependencies.
- [Dev](../packages/dev/README.md) contains the CLI, Oxlint plugin, project catalog loader and preview workbench.
- The [example library](../examples/ui/README.md) owns 46 components, one styling escape hatch, 32 icon definitions and the shared example styles. The kit examples load [Allo](ART.md#allo) locally. [Studio](../examples/plain/src/notifications.ts) uses browser APIs and system fonts.

`flick init` creates an empty catalog and locale defaults. Apps register their [own exports](catalog.md). Component checks follow those imports. Rendered checks can also use native HTML semantics.

## What ran

The source pass checks TypeScript, declarations, Oxlint, formatting, local links, [bundle limits](size.md) and project rules. The [distribution pass](distribution.md) installs the archives in two clean apps. The JSX consumer catches three issues without Effect or Vite. The Effect consumer catches 11 issues and passes all 12 files after correction.

The preview pass checks 40 cases at two sizes. [Ledger](../examples/ledger/src/catalog.preview.ts), [Hello](../examples/hello/src/hello.preview.ts), [Studio](../examples/plain/src/studio.preview.ts) and [Fieldnotes](../examples/fieldnotes/src/fieldnotes.preview.ts) run at 1200 × 760 in light mode and 390 × 844 in dark mode. [Wallet](../examples/starter/src/Starter.preview.ts) runs at 960 × 680 and at 320 × 1800 with doubled text, checking language, direction and exact amounts.

A separate strict pass exercised all 40 cases at 320 × 840 with touch emulation and doubled text. Ledger’s regular and long transfers, editor and balances also passed at 948 × 658. The [invoice comparison](rendering.md#invoice-comparison) records the three findings in an intentionally inconsistent variant.

## Local feedback time

| Operation | Samples | Median | p95 |
| --- | ---: | ---: | ---: |
| Check one Ledger file, including startup | 20 | 224 ms | 240 ms |
| Launch Vite and Chrome, render one PNG | 5 | 1,148 ms | 1,459 ms |
| Render one PNG inside a browser batch | 18 | 365 ms | 411 ms |

Measured on an Apple M4 running macOS 27, Node 24.17.0, Vite 8.4.6 and Effect 4.2.1. Run `pnpm run bench --render` for local results in `.flick/bench.json`. With a small valid change in one example, add `--changed` to measure incremental checks.

## Reproduce

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm run distribution
pnpm previews
pnpm run build
```

[CI](../.github/workflows/ci.yml) runs source and preview checks in parallel. The [scope selector](../scripts/scope.mjs) narrows app-only pull requests. Shared changes and unavailable bases run the full checks. Documentation-only changes skip Chrome.

[GitHub Actions](https://github.com/on-lucra/flick/actions/workflows/ci.yml) declined the [first job](https://github.com/on-lucra/flick/actions/runs/53038791863) before checkout due to organization billing or spending limits. The measurements above are local.

## Limits

- [TypeScript 5.9](distribution.md#typescript-59-limitation) needs `skipLibCheck` for eight upstream Effect diagnostics.
- Only the [Effect adapter](previews.md#effect-ui) uses Effect. Other renderers supply a browser mount.
- The [native example](native.md) is compile-checked only.
- Rendered checks identify concrete issues. Review visual quality, keyboard behavior and assistive technology separately.
- [Languages and amounts](locale.md) depend on supplied translations and exact values. No automatic currency conversion takes place.

[Original plan](PLAN.md) · [Design changes](EXTENSION.md) · [Type and icons](EXPRESSION.md) · [Fable review](REVIEW.md) · [Sources](SOURCES.md)
