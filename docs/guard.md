# Guard

Run `flick check` in your app. Add `--changed` for local edits, `--strict` to fail on warnings or `--json` for locations, budgets and excerpts.

[Register your exports](catalog.md) to enable project-specific checks. A registered `Button` lets Flick point native button calls to your component. The implementation file can still use native elements. Without a catalog, copy, accessibility, token and rendered layout checks remain available.

## Editor

Enable Oxlint and merge these entries into `.oxlintrc.json`.

```json
{
  "jsPlugins": [{ "name": "flick", "specifier": "@flick/dev/plugin" }],
  "rules": {
    "flick/error": "error",
    "flick/warning": "warn"
  }
}
```

Keep both channels active. They share one code scan. The nearest `flick.config.json` selects sources, severity and exceptions.

## Findings

| Default | Rules                                                       | What to change                                              |
| ------- | ----------------------------------------------------------- | ----------------------------------------------------------- |
| Error   | `noncanonical-import`, `duplicate-component`, `raw-surface` | Compose the project's preferred component.                  |
| Error   | `copy-placeholder`                                          | Keep named placeholders consistent across translations.     |
| Error   | `raw-control`, `missing-label`, `unsafe-link`               | Use a named control and a real destination.                 |
| Error   | `raw-color`, `raw-spacing`, `raw-typography`                | Use palette, space and type tokens.                         |
| Error   | `raw-icon`, `optical-offset`                                | Use the registered icon. Keep corrections in the glyph.            |
| Error | `field-consistency` | Keep fill, borders, type and padding on the shared field. |
| Warning | `missing-validation`, `early-validation` | [Check field formats](validation.md) and wait for blur or submit. |
| Warning | `design-align`, `design-gap`, `design-size`, `design-font-size` | Match the [layout’s measurements](design.md). |
| Warning | `design-require`, `design-avoid` | Add a required element or remove an extra one. |
| Warning | `oversized-heading` | Use the default scale on working screens. |
| Warning | `label-proximity`, `optical-drift` | Keep labels close to their controls and center icons on the text. |
| Warning | `inverted-hierarchy`, `competing-actions` | Check the emphasis of titles and actions. |
| Warning | `inconsistent-order`, `inconsistent-spacing` | Compare the [order and spacing of repeated groups](design.md). |
| Error   | `inline-style`, `unsafe-style`                              | Prefer layout props or scoped CSS.                          |
| Error   | `invalid-structure`, `duplicate-id`, `broken-reference`     | Separate controls and main landmarks. Check ids.            |
| Error   | `copy-length`                                               | Shorten the [visible copy](copy.md) without losing meaning. |
| Warning | `copy-filler`, `redundant-copy`, `nested-surface`           | Remove repeated text or unnecessary framing.                |

The plugin follows JSX, named component imports, namespace aliases, simple constants, DOM creation and Effect HTML builders. It checks static labels, options, visible children and tooltips. File pickers and hidden inputs can stay native.

The CLI also checks CSS declarations, Markdown and translation catalogs. [Render inspection](rendering.md) covers dynamic text, layout and relationships that need the mounted UI.

### Read the coverage

`flick check --json` reports selected files, inspected code, styles, copy and skipped paths. Source counters overlap. A registered JSX button counts as both JSX and a registered use. Unknown components, dynamic props and HTML strings may need a preview. A source pass alone cannot verify layout or interaction.

A selection with only unsupported files exits 1. `--strict` also fails mixed checks with skipped files. An empty `--changed` selection succeeds. Source globs still determine which files are in scope. The programmatic `analyze(project, files)` API returns diagnostics with coverage. `check(project, files)` returns diagnostics alone.

## Icons and type

In the [example kit](../examples/ui/README.md), give [Icon](icons.md) a short label or set `decorative: true`. In a Button or IconButton, let the action carry the name. Pass the rendered icon, including for custom glyphs.

```ts
import { Button, Icon } from "@flick/example-ui"
import { plus } from "@flick/example-ui/icons"

Button(h, { label: "Add", icon: Icon(h, { glyph: plus, decorative: true }), onPress: add })
```

Adjust spacing on the parent. Direct offsets on registered button and icon parts can shift the ink. Illustrations, press feedback and hit-area pseudo-elements stay independent.

Use [theme tokens](theming.md) for sizes, weights and families, including in `font` shorthand. Inheritance and `@font-face` descriptors are allowed.

```css
.headline {
  font: var(--fl-weight-display) var(--fl-type-title) / 1.1 var(--fl-display);
  font-size: clamp(var(--fl-type-title), 8cqi, var(--fl-type-poster));
}
```

## Keep fields consistent

Define the shared fill, spacing, radius and type in your design system. Arrange fields from the parent. Register the relevant CSS classes in `classes` so the guard can flag local overrides on fields, segmented choices and tabs. Forced-color and increased-contrast styles can strengthen the edges.

A `poster` heading below level one gets a warning. Use a display size for a short introduction or the default size for a section. [Render inspection](rendering.md) also sees broad CSS rules applied to a live screen.

## One component per role

Give one [catalog entry](catalog.md) a `replaces` role and an exact `file`. Only that module can import or re-export the original component. Other views use its named export.

[LedgerPanel](../examples/ledger/src/ledger-panel.ts) owns Card in [Ledger](../examples/ledger/flick.config.json). Its consumers can still compose a domain-specific view.

```ts
import { LedgerPanel } from "./ledger-panel.js"
import type { Html } from "effect/ui/html"

function InvoiceCard<M>(h: Html.H<M>, name: string) {
  return LedgerPanel(h, {}, h.h2(name))
}
```

The guard checks aliases, namespace access and ordinary relative paths. It flags a `*Card` factory returning a raw container, registered surface classes and the exact `card` class. CSS checks use standalone selectors.

Register `alternatives` for competing names used in the project. Ledger reserves `TransferTile` and `PaymentPanel` for `LedgerPanel`. A new factory returning raw markup under either name gets a correction. A local wrapper that renders `LedgerPanel` inside may add layout or behavior.

Default imports, external re-exports, dynamic bindings and visual similarity can escape static matching. A data record with a similar name is safe.

## Exceptions

Set individual rules to `error`, `warning` or `off`. For one exception, give an exact project path and a reason. Narrow a translation exception to one key.

```json
{
  "rules": { "copy-filler": "warning" },
  "exceptions": [
    {
      "rule": "copy-length",
      "file": "locales/en.json",
      "key": "billing.consent",
      "reason": "Required consent wording."
    }
  ],
  "allowStyles": ["src/chart.ts"]
}
```

Use `allowStyles` for the stylesheets that own shared control rules. Token checks still apply. In the example kit, approved files can call `Unsafe.style` with a static reason.

```ts
import { Unsafe } from "@flick/example-ui"

h.canvas.style(
  Unsafe.style({
    reason: "Match the chart's backing pixels at this zoom.",
    value: { width: chartWidth + "px" },
  }),
)
```

## CI

Run `flick check --strict` even when the editor is clean. Oxlint can hide a warning about its own disable comment. The CLI rejects blanket or Flick-specific disable directives. Name unrelated rules explicitly.

Syntax failures and blocked suppressions always fail the check. Other Oxlint settings and ignore files cannot narrow the CLI's configured scope.
