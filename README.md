<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="./docs/brand/flick-light.svg">
    <img src="./docs/brand/flick.svg" width="156" alt="flick">
  </picture>
</p>

<p align="center"><strong>Keep your Effect UI consistent.</strong></p>

<p align="center">
  <a href="#try-it">Try it</a> ·
  <a href="./docs/catalog.md">Catalog</a> ·
  <a href="./docs/guard.md">Linting</a> ·
  <a href="./docs/previews.md">Previews</a> ·
  <a href="./docs/distribution.md">Install</a>
</p>

Flick helps you and your coding agent find the right component, preview real screens with local data and catch UI mistakes before review.

## Catch the rough edges

![Before and after the same invoice form. Flick flagged the large heading, outlined subject field and long save label. The corrected form passes.](docs/images/comparison.png)

Flick flagged three issues in [Ledger’s invoice form](examples/ledger/src/catalog-editor.ts). We reduced the heading from 42px to 26px, restored the shared field style and shortened the button to **Save changes**.

[See the findings](docs/rendering.md#invoice-comparison) or run the corrected case below.

## Try it

Use Node 24.10+ and pnpm 10.11.1 in this checkout.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm ledger
```

Open the printed address. Choose **Email template**, edit the subject and save. Press `/` to find a case or `Shift R` to reset it.

| Example | Run | Try |
| --- | --- | --- |
| [Ledger](examples/ledger/src/catalog.preview.ts) | `pnpm ledger` | Edit a template or approve a transfer. |
| [Hello](examples/hello/src/hello.preview.ts) | `pnpm dev` | Switch languages or inspect icon alignment. |
| [Fieldnotes](examples/fieldnotes/src/fieldnotes.preview.ts) | `pnpm fieldnotes` | Search the journal or save an entry. |
| [Wallet](examples/starter/src/Starter.preview.ts) | `pnpm wallet` | Compare English, French and Arabic balances. |

## Use your own design system

[Install the private packages](docs/distribution.md) in your Effect app. Register your components and icons in `flick.config.json`. Your app owns the styles and fonts.

```sh
pnpm exec flick init
pnpm exec flick mock Profile --from src/Profile.ts
pnpm exec flick dev
```

The command expects a named `Profile` screen. Omit `--from` for an empty mock.

### Find the right component

```sh
pnpm flick find "filter a table" --root examples/ledger
pnpm flick inspect Card --root examples/ledger
```

Ledger’s [catalog](docs/catalog.md) points to `SearchField` and [LedgerPanel](examples/ledger/src/ledger-panel.ts). The guard flags direct imports of `Card` outside its wrapper.

### Check a change

```sh
pnpm check:changed
pnpm flick verify Controls/message --root examples/ledger --width 396 --height 424 --strict
```

[Source checks](docs/guard.md) catch duplicate controls, style overrides and wordy copy. [Rendered checks](docs/rendering.md) use Chrome to catch clipping, missing labels and inconsistent fields. [CI](.github/workflows/ci.yml) runs both in parallel.

[Typography](docs/theming.md) · [Icons](docs/icons.md) · [Copy](docs/copy.md) · [Languages and money](docs/locale.md) · [Verification](docs/DELIVERY.md) · [Plan](docs/PLAN.md) · [Artwork](docs/ART.md)
