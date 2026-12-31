import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { nonblank } from "./required.js"

/** Pair a visible name with a portrait, supporting detail or a trailing view. */
export function Identity<M, Leading = never, Trailing = never>(
  h: Html.H<M>,
  props: {
    readonly id?: string
    readonly title: string
    readonly detail?: string
    readonly leading?: View.Content<NoInfer<M>, Leading>
    readonly trailing?: View.Content<NoInfer<M>, Trailing>
  },
) {
  return h.div
    .class("fl-identity")
    .attr("id", props.id)
    .children(
      props.leading,
      h.div
        .class("fl-identity-name")
        .children(
          h.strong(h.bdi(nonblank(props.title, "Identity.title"))),
          props.detail && h.small(h.bdi(props.detail)),
        ),
      props.trailing,
    )
}

type Fact<Value> = {
  readonly label: string
  readonly value: Value
}

/** A description list for one record. Keep every value's service requirements. */
export function Facts<
  M,
  const I extends readonly Fact<View.Content<NoInfer<M>, unknown> | string>[],
>(
  h: Html.H<M>,
  props: {
    readonly id?: string
    readonly items: I
  },
) {
  return h.dl
    .class("fl-facts")
    .attr("id", props.id)
    .children(
      props.items.map(({ label, value }: Fact<I[number]["value"]>, index) =>
        h.div(
          h.dt(nonblank(label, `Facts.items[${index}].label`)),
          h.dd.attr("dir", typeof value === "string" ? "auto" : undefined).children(value),
        ),
      ),
    )
}

/** Keep the actions outside the polite status region and in visual tab order. */
export function ActionBar<M, Primary = never, Secondary = never, Status = never>(
  h: Html.H<M>,
  props: {
    readonly id?: string
    readonly primary: View.Content<NoInfer<M>, Primary>
    readonly secondary?: View.Content<NoInfer<M>, Secondary>
  } & (
    | { readonly status?: View.Content<NoInfer<M>, Status> | string; readonly announcement?: never }
    | { readonly announcement: string; readonly status?: never }
  ),
) {
  const { status, announcement } = props
  return h.div
    .class("fl-action-bar")
    .attr("id", props.id)
    .children(
      h.div
        .class("fl-action-status", announcement !== undefined && "fl-visually-hidden")
        .attr("role", "status")
        .children(announcement ?? (typeof status === "string" && status ? h.bdi(status) : status)),
      h.div.class("fl-action-buttons").children(props.secondary, props.primary),
    )
}
