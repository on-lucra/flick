# Preview a screen

In an [installed project](distribution.md), start with a real Effect UI case.

```sh
pnpm exec flick init
pnpm exec flick mock Profile --from src/Profile.ts
pnpm exec flick dev
```

Open the printed loopback URL. This creates a case from the named `Profile` export. Add any required props, styles and services to `mocks/Profile.preview.ts`. For a blank case, run `pnpm exec flick mock Profile` without `--from`. Use `--dir` to select another governed preview folder.

Use `--root apps/web` for a workspace app. For a reusable local bookmark, start `flick dev --port 5178`. The address tracks the case, viewport, theme and language.

## Browse

| In the toolbar or sidebar | Action                                            |
| ------------------------- | ------------------------------------------------- |
| `/`                       | Find a case. Press Enter to open the first match. |
| ↑ or ↓                    | Switch between matching cases                     |
| Shift B | Hide or show the sidebar without resetting the case. |
| Shift V                   | Cycle viewport sizes                              |
| Shift M                   | Cycle system, light and dark                      |
| Shift L                   | Cycle configured languages                        |
| Shift R                   | Reset the case and its services                   |
| ↗                         | Open the case alone at the browser’s size         |

**Fit** fills the available space. A preset gives the frame real CSS dimensions. The footer shows any scaling needed to fit your display. Changing the theme or size keeps the current model.

The sidebar groups cases by screen. Fold a group to hide it. Search still finds its cases by label or ID. On small screens, open the drawer to browse. Escape closes it and returns focus to the menu.

## Check a translation

The toolbar shows a language picker when `locale.supported` offers multiple choices. Run `pnpm wallet` in the Flick checkout and switch **Starter / default** between English, French and Arabic. The toolbar restarts the case with the new document language and direction. **Starter / french** and **Starter / arabic** pin their own screen languages.

Read `document.documentElement.lang` at initialization and pass it to [`createLocale`](locale.md). Your catalog supplies the translated text. A CLI override sets the requested document language even outside your supported list. The helper still falls back to a supported language or your configured default.

```sh
pnpm flick verify Starter/default --root examples/starter --locale ar-KW --width 320 --text-scale 2
```

`--text-scale` accepts 1 through 3. It scales the root font while keeping the CSS viewport fixed. Use `?locale=ar-KW&textScale=2` on the local browser URL for the same view.

## Add a case

Import the production component and styles in a sibling `*.preview.ts` module. Use its normal props, model, messages and an in-memory Layer. The following excerpt uses the private example kit in [Ledger](../examples/ledger/src/ledger.preview.ts).

```ts
import "@flick/example-ui/styles.css"
import "../flick.theme.css"
import "./app.css"
import type { PreviewNavigation } from "@flick/dev"
import { clock, layers } from "@flick/example-ui/icons"
import { Effect } from "effect"
import { Case } from "effect/ui/testing"
import { Ledger } from "./app.js"
import { TransferBook } from "./transfer.js"
import { transfers } from "./transfers.js"

export const previews = Case.make(Ledger, {
  default: { layer: TransferBook.memory(transfers) },
  loading: { layer: TransferBook.toLayer(() => Effect.never) },
})

export const ready = { default: "#memo", loading: "#loading" }

export const navigation = {
  default: { label: "Transfers", glyph: layers, tone: "blue" },
  loading: { glyph: clock, tone: "violet" },
} satisfies PreviewNavigation<typeof previews>
```

The component name and key form the ID, such as `Ledger/loading`. Each ID must be unique. Optional `ready` selectors identify the visible state inside the mounted screen. A loading fixture can be ready while its service stays pending.

The optional `navigation` record sets a case label, group, [glyph](icons.md) or decorative tone. Keys match `previews`. Changing a label leaves links, CLI commands and the case ID intact.

Flick discovers `src/**/*.preview.ts` and `mocks/**/*.preview.ts` by default. Set `previews` in `flick.config.json` to change the roots. Keep fixtures out of production imports. All matched preview modules load in the frame for discovery, so keep top-level work small and scope styles to their screen.

## Inspect a frame

```sh
pnpm exec flick verify Ledger/loading
pnpm exec flick render Ledger/default --width 390 --height 844 --mode dark --output .flick/phone.png
```

The direct route `/__flick/frame?case=Ledger%2Fdefault&mode=light` mounts only the selected case. Omit `case` to read `window.__flickCases`. The frame exposes `window.__flickSource` for a selected module and `window.__flickReady` with either `{ state: "ready", id }` or `{ state: "error", message }`. Discovery uses an empty ID.

Readiness follows the Effect commit, visible content, image decoding, font loading and two animation frames. Choose a selector that distinguishes the intended state. Each switch interrupts the old Effect scope before mounting again. Vite keeps edits live in development. A full reload starts from the selected fixture. Capture disables hot reload.

## Observed speed

These historical measurements precede the move to project-owned catalogs. See [current checks](DELIVERY.md) for the release.

| Warm operation                    | Samples |   Median |      p95 |
| --------------------------------- | ------: | -------: | -------: |
| Select a case to ready            |      40 |  33.3 ms |  34.1 ms |
| Write a heading to visible update |      20 | 133.4 ms | 216.5 ms |

One local Fieldnotes copy, 1320 × 840 light shell, Apple M4, macOS 27.0, Node 26.8.2, Vite 8.4.6, Effect 4.2.1 and headless Chrome 159.0.8154.113. Timings use monotonic clocks and exclude server and browser startup.

After visiting all eight cases, we cycled through them five times. Each source edit changed the heading in `src/app.ts`. Timing ended when the updated heading appeared and the frame reported ready. First visits vary. An earlier run included two stalls of 252 ms and 364 ms.

## Local only

Use trusted code and fictional data. Flick binds to `127.0.0.1`, checks the host and origin, and restricts frame requests to local assets. It skips project Vite and PostCSS configuration, environment loading and public directory mounting. Import assets explicitly. Restart after project configuration changes.

Form handlers run locally. Handle submit events in your view and prevent the default navigation. The frame blocks outbound form actions.

The shell and frame share an origin for interaction and focus. Preview code can access that origin. Never load untrusted projects or production credentials.
