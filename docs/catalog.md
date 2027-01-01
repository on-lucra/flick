# Project catalog

Flick searches the components and icons you register. Start with named exports in `flick.config.json`.

```json
{
  "components": [
    {
      "name": "Action",
      "role": "Button",
      "from": "./ui.js",
      "file": "src/ui.ts",
      "purpose": "Run a primary action.",
      "keywords": ["submit", "save"],
      "classes": ["action", "action-mark"]
    }
  ],
  "icons": [
    { "name": "plus", "from": "./icons.js", "file": "src/icons.ts" }
  ]
}
```

```sh
pnpm exec flick find "save"
pnpm exec flick inspect Button
pnpm exec flick find "plus icon" --json
```

`find` ranks names, roles, purpose, alternatives and keywords. Use [`brief`](design.md) to start with a whole layout. Omit the query to list the catalog. `inspect` returns a single exact match or suggests alternatives.

## Register an export

| Field | Use |
| --- | --- |
| `name` and `from` | Named export and import path. Use PascalCase for components. |
| `file` | Exact project-relative implementation file for local exports. Use it for relative import resolution and ownership checks. |
| `role` | Give an export a recognized role. `Action` can behave as `Button`. Otherwise the name supplies the role. |
| `classes` | Component class names without dots. These identify parts for CSS and rendered checks. |
| `purpose` and `keywords` | Describe when to use it in the language your team searches for. |
| `props`, `example` and `constraints` | Describe correct use for readers and coding agents. |
| `related`, `platforms` and `preview` | Point to related exports, hosts and a preview ID. |
| `alternatives` | Reserved PascalCase names for competing implementations, such as `PaymentPanel`. |
| `replaces` | Choose a local wrapper for a registered component. Requires `file`. |

Only `name` and `from` are required for a basic entry. Names are unique within each list, ignoring case. If both lists use `Link` from different modules, `inspect Link` returns the component. Use `inspect '@app/icons#Link'` for the icon. Icon entries use the same descriptive fields. Roles, classes and replacements apply to components.

Use a component’s `preview` for an explicit reference. Otherwise the first [project layout](design.md) listing that component supplies the link. Keep app-specific case IDs in the app. Discovery reports unknown references.

## Share a catalog

Set `catalog` to a local JSON file such as `src/catalog.json` or an installed package’s JSON export. The file contains `components` and `icons` arrays. The loader reads data without running application code. Inline entries extend the shared list.

[Ledger](../examples/ledger/flick.config.json) uses the [example kit](../examples/ui/catalog.json) and registers its preferred surface.

```json
{
  "catalog": "@flick/example-ui/catalog.json",
  "components": [
    {
      "name": "LedgerPanel",
      "from": "./ledger-panel.js",
      "file": "src/ledger-panel.ts",
      "replaces": "Card",
      "purpose": "Group transfer details and actions."
    }
  ]
}
```

```sh
pnpm flick inspect Card --root examples/ledger
pnpm flick inspect '@flick/example-ui#Card' --root examples/ledger
```

The first lookup returns [LedgerPanel](../examples/ledger/src/ledger-panel.ts). The second shows the original definition. Only the wrapper can import the original from another module. Each component has one preferred owner. Replacement chains are rejected.

## Browse the examples

[Layout](layout.md) · [Controls](controls.md) · [Surfaces and tables](patterns.md) · [Composition](composition.md) · [Interactions](interactions.md) · [Icons](icons.md)

These guides describe the [private example library](../examples/ui/README.md). The [independent consumer](../scripts/consumer/ui.ts.txt) uses its own small set of controls.

## Node API

```ts
import { find, inspect, loadProject } from "@flick/dev"

const project = loadProject("examples/ledger")
const suggestions = find(project, "filter a table")
const surface = inspect(project, "Card")
```
