# Guard

Run `flick check` in your app. Add `--changed` for local edits, `--strict` to fail on warnings or `--json` for locations, budgets and excerpts.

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
| Error   | `raw-icon`, `optical-offset`                                | Use Icon. Keep optical corrections in the glyph.            |
| Error | `field-consistency` | Keep fill, borders, type and padding on the shared field. |
| Warning | `oversized-heading` | Use the default scale on working screens. |
| Error   | `inline-style`, `unsafe-style`                              | Prefer layout props or scoped CSS.                          |
| Error   | `invalid-structure`, `duplicate-id`, `broken-reference`     | Separate controls and main landmarks. Check ids.            |
| Error   | `copy-length`                                               | Shorten the [visible copy](copy.md) without losing meaning. |
| Warning | `copy-filler`, `redundant-copy`, `nested-surface`           | Remove repeated text or unnecessary framing.                |

The plugin follows imported components, namespace aliases, simple constants and Effect HTML builders. It checks static labels, options, visible children and tooltips. File pickers and hidden inputs can stay native.

The CLI also checks CSS declarations, Markdown and translation catalogs. [Render inspection](rendering.md) covers dynamic text, layout and relationships that need the mounted UI.

## Icons and type

Give [Icon](icons.md) a short label or set `decorative: true`. In a Button or IconButton, let the action carry the name. Pass the rendered icon, including for custom glyphs.

```ts
import { Button, Icon } from "@flick/ui"
import { plus } from "@flick/ui/icons"

Button(h, { label: "Add", icon: Icon(h, { glyph: plus, decorative: true }), onPress: add })
```

Adjust spacing on the parent. Direct offsets on Flick button and icon parts can shift the ink. Illustrations, press feedback and hit-area pseudo-elements stay independent.

Use [theme tokens](theming.md) for sizes, weights and families, including in `font` shorthand. Inheritance and `@font-face` descriptors are allowed.

```css
.headline {
  font: var(--fl-weight-display) var(--fl-type-title) / 1.1 var(--fl-display);
  font-size: clamp(var(--fl-type-title), 8cqi, var(--fl-type-poster));
}
```

## Keep fields consistent

Set `theme.radius`, `theme.density`, `theme.typography` and the palette's `inset` centrally. Arrange fields from the parent. Guard flags local overrides on field parts, segmented choices and tabs. Forced-color and increased-contrast styles can strengthen the edges.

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

The guard checks aliases, namespace access and ordinary relative paths. It flags a `*Card` factory returning a raw container, reserved `fl-card` classes and the exact `card` class. CSS checks use standalone selectors.

A name alone never marks a data record as UI. Dynamic imports, custom module resolution and visual similarity fall outside this check.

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

Only approved files can use `Unsafe.style`. Explain the specific need in a static reason.

```ts
import { Unsafe } from "@flick/ui"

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
