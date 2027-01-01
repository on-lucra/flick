# Production size

Run `pnpm size` to build the private examples in memory and write `.flick/size.json`. Run `pnpm run distribution` to inspect the two actual archives in an independent app.

## Packages

[Core](../packages/core/README.md) has no dependencies. Importing the full locale API costs **2,022 B gzip** in the measured build. The [validation helper](validation.md) costs **1,619 B gzip** when imported alone, below its 3 KiB budget. Apps using only development checks can omit runtime imports.

The [release check](../scripts/release.mjs) rejects example assets, UI modules and fonts in the archives. The preview workbench has its own development-only stylesheet. The isolated consumer bundles its own controls, icon and stylesheet.

## Example kit

These measurements apply to the [example library](../examples/ui), which stays in the checkout.

| Import | Gzip JS | Limit |
| --- | ---: | ---: |
| Effect Kit button baseline | 57,997 B | — |
| Example button with the same host | 58,237 B | Below 5 KiB added |
| Money view alone | 1,447 B | 1,536 B |
| Icon and one arrow | 633 B | 1,024 B |

The button adds 240 B. The main and button-only imports must retain the same modules. The shared example CSS is 7,952 B gzip against a 12 KiB limit. Each full example using the kit loads one local [font](ART.md#allo) under 100 KiB.

## Example apps

| App | Gzip JS | Gzip CSS |
| --- | ---: | ---: |
| Ledger | 97,424 B | 10,038 B |
| Fieldnotes | 75,282 B | 9,568 B |
| Hello | 75,084 B | 9,562 B |
| Studio (plain DOM) | 2,567 B | 1,464 B |

The [inspector](../scripts/size/inspect.mjs) sums compressed responses separately, including lazy chunks. It rejects preview modules, development tooling, unresolved imports, extra runtimes and the theme compiler. Fonts and other assets are listed separately.

Measurements use Node 24.17.0, Vite 8.4.6 and Effect 4.2.1. The JSON report records tool versions and the full module list.
