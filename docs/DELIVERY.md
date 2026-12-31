# Verification notes

Measured on 31 December 2026. The [plan](PLAN.md), [design amendment](EXTENSION.md) and [typography decisions](EXPRESSION.md) define the scope.

## What ships

- [Flick UI](../packages/ui/README.md) exports 46 components, an explicit escape hatch, 32 named drawings, theme compilation, locale helpers and optional Allo. Effect 4.2.1 is its only runtime peer.
- [Flick Dev](../packages/dev/README.md) includes the catalog, command line, Oxlint integration, preview shell and Chrome capture. Its peers are Flick UI, Effect and Vite.
- [Hello](../examples/hello/src/hello.preview.ts), [Fieldnotes](../examples/fieldnotes/src/fieldnotes.preview.ts), [Ledger](../examples/ledger/src/ledger.preview.ts) and the generated [starter](../packages/dev/src/templates/Starter.preview.ts.txt) exercise the components. The examples use local data.

## Visual review

| Screen | What to inspect |
| --- | --- |
| [Hello](images/preview.png) | Change a greeting or language. Open the optical guides to compare ink centers across icons, controls and text. |
| [Fieldnotes](images/fieldnotes.png) | Search, toggle saved entries and write an entry. The form keeps the journal context and shows field errors. |
| [Ledger](images/ledger.png) | Select a recipient, edit a memo, open approval and dismiss with Escape. The selected record owns the amount. |
| [Phone transfer](images/transfers.png) | A record expands in the list. The approval action follows its memo. |
| [Invoice editor](images/editor.png) | Subject, message, schedule and segments share an inset fill. Required marks align with the cap height. Save feedback stays on the action. |
| [Balances](images/balances.png) | Accounts and amounts align across rows. People and status appear below. |
| [Arabic starter](images/arabic.png) | Direction follows the selected language. Each account keeps its currency and precision. |

Chrome reported Allo Variable Friendly for Latin headings, labels, inputs, actions and sidebar items. The invoice editor was inspected at normal and double pixel density, and with enlarged text. System fonts supply the Arabic glyphs.

The broad preview run covers 31 cases twice. It captures 27 app cases at 1200 × 760 in light mode and 390 × 844 in dark mode. The four starter cases use 960 × 680 in light mode and 320 × 1800 in dark mode with 200% type.

An additional strict pass inspected all 27 app cases at 320 × 840 or 842 with 200% type. Ledger's standard and long names, invoice editor and balances were also captured at 948 × 658. The rendered checks reported no findings.

Manual checks covered sidebar navigation, focus on close, language changes, keyboard submission, reset, editing, the offline case and confirmation. Reduced motion and forced colors received spot checks. The checks do not evaluate artistic quality or replace assistive technology review.

## What the checks catch

The [installed consumer](distribution.md) exercises eleven expected findings, then checks the corrected files. It loads both archives with install scripts and automatic peer installation disabled. Each production bundle excludes development modules.

A separate `fr-CA` project with CAD accounts loaded its Arabic case at 320px with double text. A deliberately changed select fill, border, corner radius and padding triggered `field-consistency`. A four-times-body heading triggered `oversized-heading`. The clean project passed.

## Local feedback time

| Operation | Samples | Median | p95 |
| --- | ---: | ---: | ---: |
| One file with CLI startup | 20 | 207 ms | 216 ms |
| Changed code, types and policy | 10 | 482 ms | 511 ms |
| Cold Vite, Chrome and one PNG | 5 | 1,188 ms | 1,299 ms |
| One PNG within the Ledger batch | 13 | 435 ms | 593 ms |
| Editor diagnostics in Oxlint | 150 | 1.88 ms | 3.23 ms |
| [Warm preview switch](previews.md#observed-speed) | 40 | 33 ms | 34 ms |
| [Edit to visible change](previews.md#observed-speed) | 20 | 133 ms | 217 ms |

A clean local clone of `d4c61a1` used an Apple M4, 32 GB RAM, macOS 27, Node 24.17.0, pnpm 10.11.1, Effect 4.2.1 and Oxlint 1.100.0. The CLI checked Ledger's 13,965-byte view. The first changed run took 627 ms. The entire 13-image browser batch took 7.05 seconds.

To reproduce, make a small valid change to [one journal title](../examples/fieldnotes/src/journal.ts) in a disposable checkout. Run `pnpm run bench --render --changed`. Raw timings land in `.flick/bench.json`. The command requires a real app change for the changed path.

The editor and warm preview numbers come from earlier development snapshots. Three Oxlint sessions alternated a long action label with its correction 25 times each. Timing ran from the source edit to published diagnostics. Startup took 131–132 ms. Preview timings use the [Fieldnotes setup](previews.md#observed-speed).

See [production sizes](size.md) for the 240-byte button cost, optional font, CSS growth and full apps. Results vary by hardware and cache state.

## Reproduce the release checks

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
node scripts/quality.mjs --hosted
node scripts/quality.mjs --hosted --render
pnpm run build
```

The [workflow](../.github/workflows/ci.yml) runs source and preview lanes separately. The [scope selector](../scripts/scope.mjs) limits app-only pull requests. Shared changes and unavailable bases use the full path. Documentation-only changes skip Chrome.

[GitHub Actions](https://github.com/on-lucra/flick/actions/workflows/ci.yml) declined the [first job](https://github.com/on-lucra/flick/actions/runs/53038791863) before checkout with an organization billing or spending-limit message. Local runs exercise the same commands. Hosted latency and runner compatibility remain unverified.

## Limits

- [TypeScript 7](distribution.md#typescript-59-limitation) checks all declarations. The 5.9 build needs `skipLibCheck` for eight upstream Effect diagnostics. The distribution check compares those with a bare Effect import.
- [Native](native.md) is an isolated, compile-checked example. Device behavior remains unverified.
- [Languages and amounts](locale.md) use supplied catalogs and exact values. Projects own translations and any exchange-rate logic.
- [Capture](rendering.md) requires a local Chrome or Chromium installation. Use trusted project code. No unit suite, third-party browser driver or public package publishing is part of this release.
