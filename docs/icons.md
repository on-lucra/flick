# Icons

Register the icons your project exports in [its catalog](catalog.md). Keep the drawings and any optical corrections alongside the source.

```json
{
  "components": [{ "name": "Mark", "role": "Icon", "from": "./ui.js", "file": "src/ui.ts" }],
  "icons": [{ "name": "bookmark", "from": "./icons.js", "file": "src/icons.ts" }]
}
```

Run `flick find "bookmark icon"` to look up the import. The preview sidebar also accepts your own `PreviewGlyph` path data or a text label alone.

## Example kit

The [example kit](../examples/ui/src/icon.ts) uses named imports and the surrounding text color. The examples below use its [own glyphs](../examples/ui/src/icons.ts).

```ts
import type { Html } from "effect/ui/html"
import { Icon, IconButton } from "@flick/example-ui"
import { bookmark, bookmarkFilled, clock } from "@flick/example-ui/icons"

export function SaveEntry<M>(h: Html.H<M>, saved: boolean, toggle: M) {
  return IconButton(h, {
    label: "Save entry",
    intent: "quiet",
    pressed: saved,
    onPress: toggle,
    icon: Icon(h, {
      glyph: saved ? bookmarkFilled : bookmark,
      decorative: true,
    }),
  })
}

export function Pending<M>(h: Html.H<M>) {
  return Icon(h, { glyph: clock, label: "Pending", tone: "warning" })
}
```

## Pick one name

- **Inside a button**, mark the icon decorative. Give the [button](controls.md) a short action label. A toggle keeps its name when its pressed state changes.
- **Beside equivalent text**, use `decorative: true`. Assistive technology skips the image.
- **On its own**, give an informative icon a [localized label](locale.md) such as `"Pending"`. It becomes an image with that accessible name.

`Icon` requires exactly one of `label` and `decorative: true`. The action slots accept its typed result, `IconView<M>`.

## Choose a glyph

| Use         | Named imports from `@flick/example-ui/icons`                               |
| ----------- | ------------------------------------------------------------------ |
| Actions     | `plus`, `close`, `check`, `search`, `pen`, `undo`, `redo`          |
| Directions  | `arrowRight`, `arrowUpRight`, `chevronRight`, `chevronDown`        |
| Information | `calendar`, `clock`, `globe`, `mail`, `bookmark`, `bookmarkFilled` |
| Library | `book`, `layers`, `inbox`, `filter`, `person`, `warning` |
| Fields | `asterisk`, used automatically by required labels |
| Expression  | `heart`, `star`, `sun`, `flower`, `bolt`, `smile`, `spark`, `leaf` |

Use `size: "inline"` beside text. It follows the font's capital height. The fixed steps `sm`, `md`, `lg`, `xl` and `display` are 16, 20, 24, 40 and 64 pixels at the standard root size. The default is `md`. Controls size their own slots. Required marks use a one-capital-high square with its lower edge on the baseline. The centered drawing scales with the font.

Use [theme tones](theming.md) for meaning. Save the `blue`, `pink`, `violet`, `orange`, `green` and `yellow` swatches for decoration. Keep status and actions readable without color.

## Draw a project symbol

Keep reusable geometry in a module beside the component that owns it. Use an SVG path in a 24 × 24 square. The default even-odd fill lets a second contour cut a hole.

```ts
import type { IconGlyph } from "@flick/example-ui"

export const nextTrack = {
  path: "M6 5v14l10-7ZM19 5v14",
  stroke: true,
  shift: [-0.5, 0],
} satisfies IconGlyph
```

- `stroke: true` draws rounded 2.4-unit lines. `detail` adds an optional highlight path. Keep the silhouette legible without it.
- `mirror: true` reverses a directional glyph in RTL. Use this for forward navigation. Keep media controls, clocks and brand marks fixed.
- `shift: [x, y]` moves the drawing right and down in view-box units before mirroring. The surrounding click target stays put.

Check the visible weight at the intended size. A search lens pulls toward the top left. A slight positive shift balances it. Keep both bookmark states on the same outer contour to avoid a jump.

Compare the symbols in `Hello/optics` using the [preview controls](previews.md). Correct the shared drawing once, then review it in a button, beside a label and in RTL.
