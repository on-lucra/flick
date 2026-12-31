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
| Error   | `raw-color`, `raw-spacing`                                  | Use palette and space tokens.                               |
| Error   | `inline-style`, `unsafe-style`                              | Prefer layout props or scoped CSS.                          |
| Error   | `invalid-structure`, `duplicate-id`, `broken-reference`     | Separate controls and main landmarks. Check ids.            |
| Error   | `copy-length`                                               | Shorten the [visible copy](copy.md) without losing meaning. |
| Warning | `copy-filler`, `redundant-copy`, `nested-surface`           | Remove repeated text or unnecessary framing.                |

The plugin follows imported components, namespace aliases, simple constants and Effect HTML builders. It checks static labels, options, visible children and tooltips. File pickers and hidden inputs can stay native.

The CLI also checks CSS declarations, Markdown and translation catalogs. [Render inspection](rendering.md) covers dynamic text, layout and relationships that need the mounted UI.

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
