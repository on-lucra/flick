<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/brand/flick-light.svg">
    <img src="./docs/brand/flick.svg" width="176" alt="flick">
  </picture>
</p>

<p align="center"><strong>A design system and live previews for Effect UI.</strong></p>

<p align="center">
  <a href="#try-it">Start</a> ·
  <a href="./docs/catalog.md">Components</a> ·
  <a href="./docs/theming.md">Themes</a> ·
  <a href="./docs/guard.md">Linting</a> ·
  <a href="./docs/previews.md">Previews</a>
</p>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/preview-dark.png">
  <img src="./docs/images/preview.png" width="100%" alt="Flick showing Hello, a colorful greeting with a language picker, six illustrated choices and live preview controls">
</picture>

Flick helps people and coding agents use the components a project already has. Pick a pattern, render the real screen with local data and catch visual drift before review.

## Try it

Use Node 24.10+ and pnpm 10.11.1. From this checkout, run

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm dev
```

Open the printed address. Choose a greeting, personalize it, then switch to Arabic. Press `/` to find a case, `Shift B` to hide the sidebar or `Shift R` to reset.

| Example | Run | Try |
| --- | --- | --- |
| [Hello](examples/hello/src/hello.preview.ts) | `pnpm dev` | Change the language or inspect optical guides. |
| [Ledger](examples/ledger/src/ledger.preview.ts) | `pnpm ledger` | Filter transfers, edit a memo or recover from an error. |
| [Fieldnotes](examples/fieldnotes/src/fieldnotes.preview.ts) | `pnpm fieldnotes` | Search the journal, save a story or write an entry. |

## How it works

![An Effect view uses live services in production and local fixtures for previews and checks.](docs/images/flow.png)

[**@flick/ui**](packages/ui/README.md) provides 46 components and 32 icons. Views carry your Effect messages and services. Your app owns the model, update logic and data.

[**@flick/dev**](packages/dev/README.md) reads the project catalog, checks source and mounts preview cases in Vite. Each case can supply a model, messages and an in-memory Effect layer.

### Reuse the right component

```sh
pnpm flick find "filter a table" --root examples/ledger
pnpm flick inspect Card --root examples/ledger
```

The first command finds `SearchField`. The second returns [LedgerPanel](examples/ledger/src/ledger-panel.ts), the project's preferred card, with its import and usage. Only that module can import the underlying `Card`.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/images/ledger.png">
  <img src="./docs/images/ledger-light.png" width="100%" alt="Ledger showing a selected transfer beside its details, amount, memo and approval action">
</picture>

### Give each project its own look

Set the palette, [type scale](docs/theming.md), spacing and component choices once. Fieldnotes uses the same controls for a journal with larger headlines and illustrations.

![Fieldnotes showing a North Cascades panorama, an entry search and three journal excerpts](docs/images/fieldnotes.png)

[Allo](docs/ART.md#allo) ships locally in the examples. Swap the font stack or bring your own [icons](docs/icons.md). Shared controls align their marks to the lettering.

### Catch the rough edges

[Guard](docs/guard.md) flags duplicate components, raw controls, stray field styles, missing labels and wordy copy. A button starts with a [three-word limit](docs/copy.md). Projects can adjust the limits.

The [render check](docs/rendering.md) catches issues that need a live screen, including clipped text, broken references, inconsistent inputs and oversized headings on working screens.

<p align="center">
  <img src="./docs/images/transfers.png" width="31%" alt="Transfer details expand below the selected row on a phone">
  <img src="./docs/images/editor.png" width="31%" alt="Invoice editor with matching fields, centered required marks and one save action">
  <img src="./docs/images/balances.png" width="31%" alt="Compact account rows align names on the left and amounts on the right">
</p>

## Add Flick to your app

Run `pnpm run distribution` in this checkout. [Install the two private archives](docs/distribution.md) in your Effect 4.2.1 app. Then run these commands there.

```sh
pnpm exec flick init --locale fr-CA --currency CAD
pnpm exec flick mock Profile
pnpm exec flick dev
```

Edit `flick.config.json` to set project defaults. Run `pnpm exec flick theme` after changes. Import the styles in your app and [preview](docs/previews.md) entries.

```ts
import "@flick/ui/allo.css"
import "@flick/ui/styles.css"
import "../flick.theme.css"
import { Button, Icon, Money } from "@flick/ui"
import { plus } from "@flick/ui/icons"

// Inside an Effect HTML view
Button(h, {
  label: "Add account",
  icon: Icon(h, { glyph: plus, decorative: true }),
  onPress: addAccount,
})

Money(h, { minor: 428050, currency: "CAD", locale: "fr-CA" })
```

### Languages and money

The [starter](docs/locale.md) includes English, French and Arabic catalogs. Language controls formatting and reading direction. Each amount carries its currency and exact minor units. Flick never converts balances.

<details>
<summary>See the Arabic starter</summary>

![Right-to-left balance screen with US dollar, yen and Kuwaiti dinar accounts](docs/images/arabic.png)

</details>

## Check a change

From the Flick checkout, use these commands. PNG capture and rendered checks need an installed Chrome or Chromium.

```sh
pnpm check:changed
pnpm flick check --root examples/ledger --strict
pnpm flick verify Controls/editor --root examples/ledger --width 320 --text-scale 2
pnpm render
```

[CI](.github/workflows/ci.yml) runs source and preview checks in parallel. Shared changes widen coverage. Full runs build the examples, inspect the bundles and install the packed libraries in a fresh consumer.

The [button adds 240 bytes](docs/size.md) of compressed JavaScript over the Effect Kit baseline. A plain button loads no font, icon collection or preview tools.

[Measurements and limits](docs/DELIVERY.md) · [Plan](docs/PLAN.md) · [Fable review](docs/REVIEW.md) · [Sources](docs/SOURCES.md) · [Artwork](docs/ART.md)
