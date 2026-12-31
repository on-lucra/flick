import type { Html } from "effect/ui/html"

const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

export function Dateline<M>(
  h: Html.H<M>,
  { date, place }: { readonly date: string; readonly place: string },
) {
  return h.div
    .class("dateline")
    .children(
      h.time.attr("datetime", date).children(day.format(new Date(date))),
      place && h.span(place),
    )
}
