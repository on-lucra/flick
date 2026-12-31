import type { Html } from "effect/ui/html"
import { nonblank } from "./required.js"

export const Unsafe = {
  /** For trusted drawing or integration code in a file approved by allowStyles. */
  style(options: { readonly reason: string; readonly value: Html.Style }): Html.Style {
    nonblank(options.reason, "Unsafe.style reason")
    return options.value
  },
}
