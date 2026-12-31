import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import type { Space, ThemeMode } from "./theme.js"

export interface ScreenProps {
  readonly theme?: string
  readonly mode?: ThemeMode
  readonly lang?: string
  readonly dir?: "ltr" | "rtl"
}

export function Screen<M, const C extends readonly View.Input<M, unknown>[]>(
  h: Html.H<M>,
  props: ScreenProps,
  ...children: C
) {
  return h.main
    .class("fl-screen")
    .attrs({
      "data-flick": "",
      "data-flick-theme": props.theme,
      "data-flick-mode": props.mode,
      dir: props.dir,
      lang: props.lang,
    })
    .children(...children)
}

export function Stack<M, const C extends readonly View.Input<M, unknown>[]>(
  h: Html.H<M>,
  props: { readonly gap?: Space },
  ...children: C
) {
  return h.div.class(`fl-stack fl-gap-${props.gap ?? "md"}`).children(...children)
}
