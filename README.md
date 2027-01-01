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

Flick checks your UI as you build it. Preview real screens with local data, spot layout issues and reuse your own components.

## Catch the rough edges

![Before and after the same invoice form. Flick flagged the oversized heading, outlined subject field and long save label.](docs/images/comparison.png)

In [Ledger’s invoice form](examples/ledger/src/catalog-editor.ts), we reduced the heading from 42px to 26px, restored the shared field style and shortened the button to **Save changes**. [See the findings](docs/rendering.md#invoice-comparison).

## How it works

![The same screen uses live services in the app and local fixtures for previews and checks.](docs/images/flow.png)

1. **Preview a screen.** `flick dev` runs your code with local fixtures.
2. **Inspect the layout.** Press `Shift I` to find a misplaced label, competing buttons or a row that breaks the pattern. Select a finding to highlight it.
3. **Check the change.** `flick check` inspects source. `flick verify` measures the rendered UI in Chrome.

## Try it

Use Node 24.10+ and pnpm 10.11.1 in this checkout.

```sh
pnpm install --frozen-lockfile --ignore-scripts
pnpm check
pnpm ledger --case Controls/editor
```

Open **Live review** and select **Largest heading**. Clear the subject, then leave the field. Start typing again to clear the error.

| Example | Run | Try |
| --- | --- | --- |
| [Ledger](examples/ledger/src/catalog.preview.ts) | `pnpm ledger` | Edit an invoice or approve a transfer. |
| [Studio](examples/plain/src/studio.preview.ts) | `pnpm plain` | Validate email and phone in a plain DOM form. |
| [Fieldnotes](examples/fieldnotes/src/fieldnotes.preview.ts) | `pnpm fieldnotes` | Search the journal or save an entry. |
| [Hello](examples/hello/src/hello.preview.ts) | `pnpm dev` | Switch languages or inspect icon alignment. |
| [Wallet](examples/starter/src/Starter.preview.ts) | `pnpm wallet` | Compare English, French and Arabic balances. |

## Use your own design system

[Install Flick](docs/distribution.md) and mount a screen. [Composition checks](docs/design.md) work immediately. Your app supplies its own UI, fonts and styles.

```sh
pnpm exec flick init
pnpm exec flick mock Profile --from src/Profile.ts
pnpm exec flick dev --case Profile/default
```

The named `Profile` export can mount your renderer in a DOM element. [Effect UI cases](docs/previews.md#effect-ui) also work. An optional [catalog](docs/catalog.md) helps agents find your components.

### Check a change

```sh
pnpm exec flick check --changed --strict
pnpm exec flick verify Profile/default --mobile --width 390 --height 844 --strict
pnpm exec flick render Profile/default --critique
```

[Source rules](docs/guard.md) · [Live previews](docs/previews.md) · [Rendered checks](docs/rendering.md) · [Forms](docs/validation.md) · [Typography](docs/theming.md) · [Icons](docs/icons.md) · [Copy](docs/copy.md) · [Languages and money](docs/locale.md) · [Verification](docs/DELIVERY.md) · [Artwork](docs/ART.md)

## License

Flick’s code uses the [MIT License](LICENSE). The Allo example font retains its [SIL Open Font License](examples/fonts/OFL.txt). The [Relative Design icons](docs/ART.md#workbench-icons) are excluded from the MIT grant.
