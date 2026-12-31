# Find a component

Start with the task. From a built checkout, try Ledger’s catalog.

```sh
cd examples/ledger
pnpm exec flick find "filter a table"
pnpm exec flick inspect SearchField
pnpm exec flick find "USD amount" --json
pnpm exec flick inspect TransferAmount --json
pnpm exec flick dev
```

The first query finds `SearchField`. The currency query ranks Ledger’s own [TransferAmount](../examples/ledger/src/transfer.ts) first. Run the commands in another project to use its local entries instead.

## Read the result

- `find` ranks names, keyword phrases, categories and purpose. It understands compound names, common plurals and short questions. The terminal shows up to six results. JSON includes all matches in `entries`.
- `inspect` prints the import, prop summary, example, constraints, preview, platform and related choices when available. JSON returns the entry itself. A misspelling gives suggestions and exits with an error.
- Examples are expressions inside an Effect HTML view. Use the view’s `h`, model and messages. Follow the case links below for the surrounding definitions. The package declarations give the full prop types.

Discovery reads metadata locally. It never imports your application or runs a sample expression. Previewing a case runs trusted local code.

## Try the gallery

Built-in preview names refer to the Ledger checkout. Installed projects list their own cases. Open a gallery case in Ledger’s `flick dev` browser.

Each [registration](../examples/ledger/src/catalog.preview.ts) mounts a typed `Html.component` with local state. Reset restores its starting values.

| Case and source                                                    | What to try                                                                                                                                            |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Structure/statement](../examples/ledger/src/catalog-statement.ts) | Jump to activity. Show deposits only, then bring back all transactions.                                                                                |
| [Controls/editor](../examples/ledger/src/catalog-editor.ts)        | Undo the draft. Clear the subject to reveal an error. Edit the message and save the new version in memory.                                             |
| [Patterns/balances](../examples/ledger/src/catalog-balances.ts)    | Check an account to update the total. Search for a missing name. Choose Bank feed and retry. Pending import holds the loading state.                   |
| [Interactions/access](../examples/ledger/src/catalog-access.ts)    | Open Remove access. Cancel with Escape, then confirm. Check History and restore access.                                                                |
| [Theme/stress](../examples/ledger/src/catalog-theme.ts)            | Swap the light and dark modes. Approve the invoice in Arabic. Both panels update. The English and Arabic scopes keep separate palettes and directions. |

For a narrow [render inspection](rendering.md), run the following command in Ledger.

```sh
pnpm exec flick verify Theme/stress --width 320 --height 844 --mode dark --strict
```

The gallery covers every web component. The catalog also documents `Unsafe.style`, a restricted escape for approved integration files. The examples use the public styling system throughout.

## Register a project component

Add metadata to `components` in [flick.config.json](../examples/ledger/flick.config.json). Each entry needs a unique PascalCase `name`, a `from` import specifier, a short `purpose`, an `example` and a `keywords` array.

```json
{
  "components": [
    {
      "name": "TransferAmount",
      "from": "./src/transfer.js",
      "purpose": "Display a transfer in US dollars with aligned digits.",
      "keywords": ["money", "currency", "USD", "amount", "cents"],
      "example": "TransferAmount(h, { cents: 128000 })",
      "props": "{ cents: number }",
      "constraints": ["Pass integer cents."],
      "related": ["Metric", "Text"],
      "platforms": ["web"],
      "preview": "Ledger/default"
    }
  ]
}
```

Use project-relative paths or package names. Adjust the relative path for the importing file. Register the actual case separately. The `preview` value is its name in the case browser.

Include terms people would use when they have yet to learn the component’s name. Names are compared without case. A name that conflicts with a built-in or another entry blocks configuration.

## Use the Node API

```ts
import { catalog, find, inspect, loadProject } from "@flick/dev"

const project = loadProject(".")
const builtins = catalog
const all = find(project, "")
const ranked = find(project, "confirm delete")
const dialog = inspect(project, "ConfirmDialog")
```

The [registry](../packages/dev/src/registry.ts) checks built-in names against the public TypeScript exports. The repository build also compares the catalog with the runtime export list.
