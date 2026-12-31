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
- Place imports at the top of the module. Use the example expression inside an Effect HTML view with its `h`, model and messages. The package declarations give the full prop types.

Discovery reads metadata locally. It never imports your application or runs a sample expression. Previewing a case runs trusted local code.

## Find type and icons

Try `pnpm exec flick find "large headline"`, `pnpm exec flick find monospace` or `pnpm exec flick find "search icon"`. For the input field, search for `search input`.

Choose the heading level from the document outline. Set the visual size separately with `body`, `title`, `display` or `poster`. A short reference can use the project’s `theme.mono` family.

```ts
import { Heading, Text } from "@flick/ui"

Heading(h, { level: 1, size: "poster", text: "Hello" })
Text(h, { role: "mono", text: "May 09" })
```

Set the [type scale](theming.md) once in `theme.typography`. The default font stack starts with Allo. Import `@flick/ui/allo.css` before `@flick/ui/styles.css` for its local font file.

Import the `Icon` view from `@flick/ui` and each [glyph](icons.md) by name from `@flick/ui/icons`. A button owns its accessible name, so its icon is decorative.

```ts
import type { Html } from "effect/ui/html"
import { Icon, IconButton } from "@flick/ui"
import { undo } from "@flick/ui/icons"

function Undo<M>(h: Html.H<M>, onPress: NoInfer<M>) {
  return IconButton(h, {
    label: "Undo changes",
    icon: Icon(h, { glyph: undo, decorative: true }),
    onPress,
  })
}
```

For a meaningful standalone icon, supply a short `label` in place of `decorative`. Use `size: "inline"` beside text to align the symbol with capital letters.

```ts
import { Icon } from "@flick/ui"
import { bookmarkFilled } from "@flick/ui/icons"

Icon(h, { glyph: bookmarkFilled, label: "Saved" })
```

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
import { ActionBar, Button, Facts, Icon, Identity, Money } from "@flick/ui"
import { arrowRight } from "@flick/ui/icons"
import { LedgerPanel } from "./ledger-panel.js"

function Invoice<M>(h: Html.H<M>, review: NoInfer<M>) {
  return LedgerPanel(
    h,
    {
      as: "article",
      header: Identity(h, { title: "North Press", detail: "Invoice 1043" }),
      footer: ActionBar(h, {
        status: "Awaiting review",
        primary: Button(h, {
          label: "Review",
          icon: Icon(h, { glyph: arrowRight, decorative: true }),
          onPress: review,
        }),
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

Built-in preview names refer to the checkout. Installed projects list their own cases.

From the repository root, run `pnpm --dir examples/hello exec flick dev`. Open [Hello/default](../examples/hello/src/hello.preview.ts) for the greeting composer or `Hello/optics` to compare headings, symbols and alignment guides.

Run `pnpm --dir examples/ledger exec flick dev` from the same root for the cases below.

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
