# Flick UI

Typed components for Effect 4.2.1. Load the shared styles once. Import the optional Allo face before the styles to match the examples.

```ts
import "@flick/ui/allo.css"
import "@flick/ui/styles.css"
import type { Html } from "effect/ui/html"
import { Button, Icon } from "@flick/ui"
import { plus } from "@flick/ui/icons"

export function AddEntry<M>(h: Html.H<M>, add: M) {
  return Button(h, {
    label: "Add entry",
    icon: Icon(h, { glyph: plus, decorative: true }),
    onPress: add,
  })
}
```

Use `@flick/ui/locale` for translation catalogs, number formatting and reading direction. The app supplies the translations and currencies.

[Layout](https://github.com/on-lucra/flick/blob/main/docs/layout.md) · [Controls](https://github.com/on-lucra/flick/blob/main/docs/controls.md) · [Patterns](https://github.com/on-lucra/flick/blob/main/docs/patterns.md) · [Themes](https://github.com/on-lucra/flick/blob/main/docs/theming.md)

The Allo subset includes its license and author notices in `dist/fonts/OFL.txt`. Keep those notices with redistributed font assets.
