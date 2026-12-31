# Layout and text

Import `@flick/ui/styles.css` once in the app entry. Inside an Effect `Html.component` view, pass its `h` to each function. Containers preserve the message type and the services their children require.

```ts
import type { Html } from "effect/ui/html"
import { Cluster, Container, Heading, Link, Screen, Section, Text } from "@flick/ui"

export function readingList<M>(h: Html.H<M>) {
  return Screen(
    h,
    { lang: "en" },
    Container(
      h,
      { size: "sm", padding: "lg" },
      Section(
        h,
        { labelledBy: "reading" },
        Heading(h, { level: 1, id: "reading", text: "Reading list" }),
        Cluster(
          h,
          { justify: "between" },
          Link(h, { label: "Field guide", href: "/guides/field" }),
          Text(h, { role: "caption", tone: "muted", text: "12 min" }),
        ),
      ),
    ),
  )
}
```

## Choose a layout

All primitives accept an optional `id`. The layouts below share `gap` and `padding` in named steps from `none` through `xs`, `sm`, `md`, `lg`, `xl` and `2xl`. Padding defaults to `none`.

| Layout      | Default gap | Behavior                                                                                                                                            |
| ----------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Screen`    | `none`      | A viewport-height minimum, safe-area insets and a main landmark. Set `as: "section"` for a nested [theme](theming.md) without the viewport minimum. |
| `Container` | `none`      | Centered column. Choose `size` of `sm` (36rem), `md` (56rem), `lg` (76rem, default) or `full`.                                                      |
| `Stack`     | `md`        | Vertical flow. Children stretch across the available width.                                                                                         |
| `Inline`    | `sm`        | A wrapping row sized to its contents.                                                                                                               |
| `Cluster`   | `sm`        | A wrapping row across the available width.                                                                                                          |
| `Grid`      | `md`        | Set `columns` to `1`, `2`, `3`, `4` or `"auto"` (default). The count is a maximum. Tracks reflow below 14rem and a single track can shrink further. |
| `Split`     | `lg`        | Pass two views. The leading pane gets a third of the width. The panes stack below 48rem plus the gap.                                               |
| `Section`   | `md`        | Vertical section. Name it with `labelledBy` pointing to a heading, or supply a `label`.                                                             |

Use `align` for the cross axis (`start`, `center`, `end`, `stretch`, `baseline`) and `justify` for the main axis (`start`, `center`, `end`, `between`). In a grid these position items within their cells. A grid fills the tracks by default. `Screen` inherits `theme`, `mode`, `dir` and `lang` unless supplied. Prefer `start` and `end` so content follows the reading direction.

Use `Spacer(h)` to push siblings apart in a flex layout. `Spacer(h, { size: "sm" })` reserves a fixed step in addition to the layout gap. `Divider(h)` draws a semantic horizontal rule.

## Keep content reachable

Text wraps, including long identifiers. For wide data, use `ScrollArea(h, { label: "Monthly totals" }, table)`. The focusable region keeps native scrollbars and its own keyboard scrolling. The default `axis: "inline"` leaves height unconstrained. Use `"block"` for a list with constrained width or `"both"` for wide, long content. Both cap the height at 32rem or 60% of the viewport, whichever is smaller.

| Primitive                                          | Use                                                                                                                                                                                                                        |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Text(h, { text })`                                | A span. Select `role` of `body`, `label`, `caption` or `metric` for tabular figures. Omit `tone` to inherit color or choose `neutral`, `muted`, `accent`, `positive`, `warning` or `danger`. Describe states in words too. |
| `Heading(h, { level: 2, text })`                   | Choose the document level from 1 through 6. The surrounding layout controls spacing.                                                                                                                                       |
| `Label(h, { htmlFor: "total", text: "Total" })`    | Connect a visible label to a labelable element with the matching ID. The label text style on `Text` has no control association.                                                                                            |
| `Link(h, { label: "Open guide", href: "/guide" })` | Use a path, a nonempty fragment, HTTP(S), mailto or tel. Set `current` to `"page"` or `"location"` when relevant. Empty destinations and other schemes throw.                                                              |

## Specialized drawing

Limit `allowStyles` in `flick.config.json` to the integration file, for example `["src/chart.ts"]`. Pass a literal reason at the exact use. The helper returns an Effect `Html.Style` object. It rejects blank reasons and leaves CSS values untouched. Only use trusted values.

```ts
import { Unsafe } from "@flick/ui"

h.canvas.style(
  Unsafe.style({
    reason: "Match the canvas to the measured chart width",
    value: { width: `${chartWidth}px` },
  }),
)
```
