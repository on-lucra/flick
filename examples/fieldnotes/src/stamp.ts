import type { Html } from "effect/ui/html"

export function FieldStamp<M>(
  h: Html.H<M>,
  props: { readonly site: string; readonly coordinates: string },
) {
  return h.div.class("field-stamp").children(
    h.div.children(h.span(props.site), h.small(props.coordinates)),
    h.svg
      .attrs({
        "aria-hidden": "true",
        viewBox: "0 0 72 76",
        stroke: "currentColor",
        fill: "none",
      })
      .children(
        h.circle.attrs({ cx: "36", cy: "40", r: "28" }),
        h.circle.attrs({ cx: "36", cy: "40", r: "25", "stroke-dasharray": "1 2.927" }),
        h.path.attr("d", "M1 40H71M36 14V75M16 20L56 60M16 60L56 20"),
        h.path.class("rose").attr("d", "M36 7L41 35L68 40L41 45L36 69L31 45L4 40L31 35Z"),
        h.path.attrs({
          d: "M36 40V69L31 45ZM36 40H4L31 35ZM36 40H68L41 45Z",
          fill: "currentColor",
        }),
        h.path.class("needle").attr("d", "M36 7V40L41 35Z"),
        h.circle.class("rose").attrs({ cx: "36", cy: "40", r: "3" }),
      ),
  )
}

export function Wordmark<M>(h: Html.H<M>) {
  return h.div.class("wordmark").children(
    h.svg.attrs({ "aria-hidden": "true", viewBox: "0 0 38 42", fill: "currentColor" }).children(
      h.path.attrs({
        d: "M4 40Q14 25 26 12",
        fill: "none",
        stroke: "currentColor",
        "stroke-width": "1.9",
      }),
      h.path.attr(
        "d",
        [
          "M8 34Q-1 30 2 15Q11 23 8 34",
          "M8 33Q17 27 27 31Q19 39 8 33",
          "M14 26Q6 16 12 6Q18 14 14 26",
          "M14 26Q24 18 33 23Q24 29 14 26",
          "M20 19Q17 10 23 2Q27 12 20 19",
          "M20 19Q27 12 37 13Q32 20 20 19",
        ].join(" "),
      ),
      h.circle.class("berry").attrs({ cx: "31", cy: "6", r: "5" }),
    ),
    "Fieldnotes",
  )
}

export function Icon<M>(h: Html.H<M>, type: "plus" | "close" | "bookmark" | "arrow") {
  const paths = {
    plus: "M5 12H19M12 5V19",
    close: "M6 6L18 18M18 6L6 18",
    bookmark: "M5 4Q5 3 6 3H18Q19 3 19 4V21L12 16L5 21Z",
    arrow: "M5 12H19M12 5L19 12L12 19",
  }
  return h.svg
    .class(type)
    .attrs({
      "aria-hidden": "true",
      viewBox: "0 0 24 24",
      stroke: "currentColor",
      "stroke-width": "1.8",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      fill: "none",
    })
    .children(h.path.attr("d", paths[type]))
}
