# Find a component

Start with the task. From a built checkout, try Ledger’s catalog.

```sh
cd examples/ledger
pnpm exec flick find "filter a table"
pnpm exec flick inspect SearchField
pnpm exec flick find "card with footer"
pnpm exec flick inspect Card --json
pnpm exec flick dev
```

The first query finds `SearchField`. The second finds [LedgerPanel](../examples/ledger/src/ledger-panel.ts), Ledger’s preferred `Card`. Run these commands in another project to use its choices.

## Read the result

- `find` ranks names, keyword phrases, categories and purpose. It understands compound names, common plurals and short questions. The terminal shows up to six results. JSON includes all matches in `entries`.
- `inspect` prints the import, prop summary, example, constraints, preview, platform and related choices when available. JSON returns the entry itself. A misspelling gives suggestions and exits with an error.
- Examples are expressions inside an Effect HTML view. Use the view’s `h`, model and messages. Follow the case links below for surrounding definitions. The package declarations give the full prop types.

Discovery reads metadata locally. It never imports your application or runs a sample expression. Previewing a case runs trusted local code.

## Choose one component per role

[Ledger’s definition](../examples/ledger/src/ledger-panel.ts) has one line of code. It carries the same generic props and typed children as Flick’s [Card](patterns.md).

```ts
export { Card as LedgerPanel } from "@flick/ui"
```

Register the named export in [flick.config.json](../examples/ledger/flick.config.json). Give `file` the exact source path from the project root. Use `from` for the import shown to application authors.

```json
{
  "components": [
    {
      "name": "LedgerPanel",
      "replaces": "Card",
      "file": "src/ledger-panel.ts",
      "from": "./ledger-panel.js",
      "purpose": "Group transfer details and actions on one Ledger surface.",
      "keywords": ["card", "panel", "surface", "transfer details"],
      "props": "{ header?, footer?, padding?, gap?, as?, id? }, ...children",
      "example": "LedgerPanel(h, { header: heading, footer: actions }, fields)",
      "constraints": ["Keep actions in the footer."],
      "related": ["Facts", "Identity", "ActionBar"],
      "platforms": ["web"],
      "preview": "Ledger/default"
    }
  ]
}
```

In Ledger, `inspect Card` and `inspect LedgerPanel` now select the same component. Its entry provides the example and prop contract. Search also recognizes the original role’s keywords.

For the package reference, run `pnpm exec flick inspect '@flick/ui#Card'`. This lookup leaves the project preference in effect.

### Compose the preferred surface

A view in `src` can import the panel beside it. Adjust relative imports for deeper folders. The [guard](guard.md) points direct uses of the superseded primitive to the project choice.

```ts
import type { Html } from "effect/ui/html"
import { ActionBar, Button, Facts, Identity, Money } from "@flick/ui"
import { LedgerPanel } from "./ledger-panel.js"

function Invoice<M>(h: Html.H<M>, review: NoInfer<M>) {
  return LedgerPanel(
    h,
    {
      as: "article",
      header: Identity(h, { title: "North Press", detail: "Invoice 1043" }),
      footer: ActionBar(h, {
        status: "Awaiting review",
        primary: Button(h, { label: "Review", onPress: review }),
      }),
    },
    Facts(h, {
      items: [
        { label: "Reference", value: "Printing" },
        {
          label: "Amount",
          value: Money(h, { minor: 128000, currency: "USD", locale: "en-US" }),
        },
      ],
    }),
  )
}
```

Use [Identity, Facts and ActionBar](composition.md) to organize the record. [Money](locale.md) takes integer minor units. Changing the display language preserves the underlying amount and currency.

### Registration rules

Every project entry needs a unique PascalCase `name`, a `from` import specifier, a short `purpose`, an `example` and a `keywords` array. Include terms people use before they know the component’s name.

- To add a local helper such as [TransferAmount](../examples/ledger/src/transfer.ts), omit both `file` and `replaces`. Try `pnpm exec flick find "USD amount"`.
- To set a preference, provide both fields. Use the built-in’s exact spelling. Each component role accepts one owner. The styling escape `Unsafe` has no replacement role.
- The owning file must be a regular, governed source file inside the project. It can import the underlying primitive. Other views compose the preferred export.
- Names are compared without case. A local component may share a built-in name only by claiming that exact role. For example, local `Card` must specify `"replaces": "Card"`.
- Use local imports or package names. Register a preview separately. The optional `preview` field gives its name in the case browser.

## Try the gallery

Built-in preview names refer to the Ledger checkout. Installed projects list their own cases. Open a gallery case in Ledger’s `flick dev` browser.

Each [registration](../examples/ledger/src/catalog.preview.ts) mounts a typed `Html.component` with local state. Reset restores its starting values.

| Case and source                                                    | What to try                                                                                                                                            |
| ------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [Structure/statement](../examples/ledger/src/catalog-statement.ts) | Jump to activity. Show deposits only, then bring back all transactions.                                                                                |
| [Controls/editor](../examples/ledger/src/catalog-editor.ts)        | Undo and redo the draft. Clear the subject for an error. Select a delivery channel and save a valid edit in memory.                                    |
| [Patterns/balances](../examples/ledger/src/catalog-balances.ts)    | Check an account to update the total. Search for a missing name. Choose Bank feed and retry. Pending import holds the loading state.                   |
| [Interactions/access](../examples/ledger/src/catalog-access.ts)    | Open Remove access. Cancel with Escape, then confirm. Check History and restore access.                                                                |
| [Theme/stress](../examples/ledger/src/catalog-theme.ts)            | Swap the light and dark modes. Approve the invoice in Arabic. Both panels update. The English and Arabic scopes keep separate palettes and directions. |

For a narrow [render inspection](rendering.md), run the following command in Ledger.

```sh
pnpm exec flick verify Theme/stress --width 320 --height 844 --mode dark --strict
```

The gallery covers every web component. The catalog also documents `Unsafe.style`, a restricted escape for approved integration files. The examples use the public styling system throughout.

## Use the Node API

```ts
import { catalog, find, inspect, loadProject } from "@flick/dev"

const project = loadProject(".")
const builtins = catalog
const choices = find(project, "")
const ranked = find(project, "card with footer")
const panel = inspect(project, "Card")
const original = inspect(project, "@flick/ui#Card")
```

The [registry](../packages/dev/src/registry.ts) checks built-in names against the public TypeScript exports. The repository checks compare the catalog with the runtime export list.
