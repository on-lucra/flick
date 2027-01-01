# Render a case

Use installed Chrome or Chromium with a trusted [preview](previews.md). From the built workspace, try Ledger.

```sh
cd examples/ledger
pnpm exec flick render Ledger/default --mobile --width 390 --height 844 --mode dark
pnpm exec flick render Ledger/empty Ledger/failed --output .flick/states
pnpm exec flick verify --strict --json
```

**Render** saves a viewport PNG. **Verify** skips image output. Both inspect the mounted view, including content below the fold. Omit case names to include every preview.

| Option                | Default                                                                  |
| --------------------- | ------------------------------------------------------------------------ |
| `--output`            | One case uses `.flick/Ledger-default.png`. Batches use `.flick/renders/` |
| `--width`, `--height` | 1200 × 760 CSS pixels at 1×                                              |
| `--mobile` | Emulate touch and mobile viewport behavior. Set dimensions separately. |
| `--critique` | Add [visual hierarchy cues](design.md#review-the-result) to the report. Off by default. |
| `--mode`, `--locale`  | Light and the project language, falling back to English                  |
| `--text-scale`        | 1×. Use 2 for 200% root text size without changing viewport width        |
| `--motion`            | Motion stays reduced unless enabled                                      |
| `--timeout`           | 15,000 ms per frame                                                      |
| `--browser`           | Discover Chrome or Chromium locally                                      |

Choose a project-relative PNG path for one case or a directory for several. Replacing images outside `.flick/` requires `--force`. Symlinks, dependency folders and version-control directories are rejected.

## Coverage

`coverage.composition` counts visible elements and candidate layout groups. Only comparable groups contribute to [order and spacing warnings](design.md#how-comparison-works). A batch can reveal differences across screens that a single preview cannot. With `--critique`, the separate `critique` array describes the current viewport.

Each result includes the source preview, viewport, mobile emulation flag, DOM and control counts, [field validation signals](validation.md), project check count and skipped measurements. Inspect `coverage.skipped` in JSON. A placeholder mock, a canvas, an open shadow root, content outside the root or an unmeasurable alignment can limit review.

A result covers one mounted state. Use explicit previews for empty, loading, error, editing and success. A mobile viewport in Chrome does not establish behavior on a physical phone. [Live review](previews.md#live-review) observes editing as it happens.

## Invoice comparison

The [README](../README.md#catch-the-rough-edges) compares the same invoice form at 396 × 424 with the same draft. A local variant changed three things. The orange marks point to the elements returned by `flick verify`.

| Finding | Before | After |
| --- | --- | --- |
| `oversized-heading` | 42px title, 2.8 times body size | 26px title |
| `field-consistency` | Outlined subject with its own padding and pill radius | Shared inset fill, padding and corners |
| `copy-length` | Save all changes to this alert | Save changes |

The first run produced two warnings and one error. After the edits, the [same case](../examples/ledger/src/catalog.preview.ts) passed with no findings. From the project root, check the corrected version with

```sh
pnpm flick verify Controls/message --root examples/ledger --width 396 --height 424 --strict
```

## Language and money

From the Flick checkout, inspect the [Wallet example](locale.md) at a narrow width.

```sh
pnpm flick verify Starter/default --root examples/starter --locale ar --width 320 --text-scale 2 --json
```

The first visible screen determines `locale` and `dir`. It inherits document defaults unless the case overrides them. Changing the language only translates views that use the locale.

JSON lists rendered amounts in document order. Each entry preserves `currency`, exact `decimal` text, `digits` and the `formatted` display with its spacing and direction marks. For −15 KWD minor units, expect `"-0.015"` and three digits.

## Read a finding

Locate issues by preview file, case key and DOM selector. JSON uses zero for line and column because rendered elements have no source span. Scope [exceptions](guard.md) to the preview file and case key.

- Layout checks flag page overflow and clipped text or controls. Scoped scrolling, ellipses and line clamps are intentional.
- `field-consistency` compares resting fields within a group. Registered controls with field tokens are also measured against those tokens. It excludes focused, invalid, disabled, autofilled and read-only controls.
- `oversized-heading` warns above 2.25 times body size on a form, data table, grid, facts list or screen with multiple fields. Display artwork can use the full scale. Both checks respect high-contrast modes.
- Chrome supplies accessible names and disabled state. Flick checks duplicate IDs, broken references, placeholder-only fields and conflicting states. Small standalone targets below 24 × 24 px earn a warning.
- [Copy limits](copy.md) apply to rendered phrases, including dynamic and accessible labels. Amounts and dates in semantic data and time elements are excluded. JSON length errors include the role, count, budget and a short excerpt.

Exit **1** means findings blocked the command. Warnings and skipped checks block with `--strict`. Exit **2** means capture or setup failed. Review keyboard behavior, motion, reading order and assistive technology separately.

## Isolation

One temporary browser serves the batch over a private pipe. Each case gets a fresh context. Flick blocks external requests, navigation and downloads. Use synthetic data and local assets. Project code must be trusted.

Capture waits for the selected state, images, fonts and paint. A loading case can declare its spinner ready. Missing or empty views fail. Per-case timing excludes server setup and final browser shutdown.
