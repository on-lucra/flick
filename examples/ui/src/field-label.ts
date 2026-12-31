import type { Html } from "effect/ui/html"
import { Icon } from "./icon.js"
import { asterisk } from "./icons.js"

/** Keep the required mark with the last word. The control carries the semantics. */
export function fieldLabel<M>(h: Html.H<M>, text: string, required?: boolean) {
  return [
    text,
    required &&
      h.span
        .class("fl-required")
        .attr("aria-hidden", "true")
        .children(
          "\u00a0",
          Icon(h, { glyph: asterisk, decorative: true, tone: "orange", size: "inline" }),
        ),
  ]
}
