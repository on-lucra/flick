<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/brand/flick-light.svg">
    <img src="./docs/brand/flick.svg" width="156" alt="flick">
  </picture>
</p>

<p align="center"><strong>Keep your UI consistent.</strong></p>

<p align="center">
  <a href="#try-it">Try it</a> ·
  <a href="./docs/design.md">Layouts</a> ·
  <a href="./docs/catalog.md">Components</a> ·
  <a href="./docs/validation.md">Validation</a> ·
  <a href="./docs/distribution.md">Install</a>
</p>

Flick helps you and your coding agent reuse the right screen, preview changes with local data and catch UI mistakes before review.

## Catch the rough edges

![Before and after the same invoice form. Flick flagged the oversized heading, outlined subject field and long save label.](docs/images/comparison.png)

In [Ledger’s invoice form](examples/ledger/src/catalog-editor.ts), we reduced the heading from 42px to 26px, restored the shared field style and shortened the button to **Save changes**. [See the findings](docs/rendering.md#invoice-comparison).

## How it works

![The same screen uses live services in the app and local fixtures for previews and checks.](docs/images/flow.png)

1. **Start with a layout.** `flick brief "edit an email"` finds an approved screen, its source, states and components.
2. **Edit in context.** `flick dev` runs your code with local fixtures. Press `Shift I` and select a finding to locate it.
3. **Check the result.** `flick check` inspects source. `flick verify` measures the mounted screen in Chrome and reports anything it skipped.

## Try it

Use Node 24.10+ and pnpm 10.11.1 in this checkout.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm flick brief "edit an email" --root examples/ledger
pnpm ledger --case Controls/editor
```

Clear the subject, then leave the field. Start typing again to clear the error. Press `/` to find another case or `Shift R` to reset.

| Example | Run | Try |
| --- | --- | --- |
| [Ledger](examples/ledger/src/catalog.preview.ts) | `pnpm ledger` | Edit an invoice or approve a transfer. |
| [Studio](examples/plain/src/studio.preview.ts) | `pnpm plain` | Validate email and phone in a plain DOM form. |
| [Fieldnotes](examples/fieldnotes/src/fieldnotes.preview.ts) | `pnpm fieldnotes` | Search the journal or save an entry. |
| [Hello](examples/hello/src/hello.preview.ts) | `pnpm dev` | Switch languages or inspect icon alignment. |
| [Wallet](examples/starter/src/Starter.preview.ts) | `pnpm wallet` | Compare English, French and Arabic balances. |

## Use your own design system

[Install Flick](docs/distribution.md), register your [components and icons](docs/catalog.md) and link [approved layouts](docs/design.md) in `flick.config.json`. Your app supplies the UI, fonts and styles.

```sh
pnpm exec flick init
pnpm exec flick mock Profile --from src/Profile.ts
pnpm exec flick dev --case Profile/default
```

The named `Profile` export can mount your renderer in a DOM element. [Effect UI cases](docs/previews.md#effect-ui) also work.

### Check a change

```sh
pnpm exec flick check --changed --strict
pnpm exec flick verify Profile/default --mobile --width 390 --height 844 --strict
```

[Source rules](docs/guard.md) · [Live previews](docs/previews.md) · [Rendered checks](docs/rendering.md) · [Forms](docs/validation.md) · [Typography](docs/theming.md) · [Icons](docs/icons.md) · [Copy](docs/copy.md) · [Languages and money](docs/locale.md) · [Verification](docs/DELIVERY.md) · [Artwork](docs/ART.md)
