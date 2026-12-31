import { Text } from "@flick/ui"
import type { Html } from "effect/ui/html"

export function FieldStamp<M>(
  h: Html.H<M>,
  props: { readonly site: string; readonly coordinates: string },
) {
  return h.div
    .class("field-stamp")
    .children(
      Text(h, { role: "label", text: props.site }),
      h.small(Text(h, { role: "caption", tone: "muted", text: props.coordinates })),
    )
}
