import type { Html } from "effect/ui/html"
import type { Transfer } from "./transfer.js"

const marks = {
  atlas: "M2 20 10 4h4l8 16h-5L12 9.5 7 20Zm8-1 2-4.5 2 4.5Z",
  orbit:
    "M5 12a7 7 0 1 1 14 0 7 7 0 1 1-14 0Zm-3 5c-2-3 4-7 8-9 6-3 11-4 12-1s-4 7-9 9c-6 3-10 4-11 1Z",
  fold: "M4 4h17l-5 5H9v4h8l-5 5H9v3H4Z",
  mill: "M2 19 7 5h4L6 19Zm6 0 5-14h4l-5 14Zm6 0 5-14h3l-5 14Z",
  aster: "M10 2h4v6l5-3 2 4-5 3 5 3-2 4-5-3v6h-4v-6l-5 3-2-4 5-3-5-3 2-4 5 3Z",
  plain: "M4 4h9a7 7 0 1 1 0 14H9v3H4Zm5 5v4h4a2 2 0 0 0 0-4Z",
  arc: "M2 19V9h5v10Zm7 0v-8a8 8 0 0 1 8-8h5v5h-5a3 3 0 0 0-3 3v8Zm8 0v-8h5v8Z",
}

export function VendorMark<M>(h: Html.H<M>, mark: Transfer["mark"]) {
  return h.span
    .class("ledger-mark", "ledger-mark--" + mark)
    .attr("aria-hidden", "true")
    .children(
      h.svg
        .attrs({ viewBox: "0 0 24 24", fill: "currentColor", "fill-rule": "evenodd" })
        .children(h.path.attr("d", marks[mark])),
    )
}

export function Wordmark<M>(h: Html.H<M>) {
  return h.span
    .class("ledger-wordmark")
    .children(
      h.svg
        .attrs({ viewBox: "0 0 32 32", fill: "currentColor", "aria-hidden": "true" })
        .children(
          h.path.attr(
            "d",
            "M2 9 10 3v21l-8 6Zm10 0 8-6v12l-8 6Zm0 15L24 15h7L19 24Zm-8 6 5-4h19l-5 4Z",
          ),
        ),
      "Ledger",
    )
}

const icons = {
  next: "m9 6 6 6-6 6",
  clock: "M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 1 1 18 0",
  calendar:
    "M7 3v4m10-4v4M3 10h18M5 5h14a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z",
  check: "m5 12 4 4L19 6",
}

export function Glyph<M>(h: Html.H<M>, name: keyof typeof icons) {
  return h.svg
    .class("ledger-glyph")
    .attrs({
      viewBox: "0 0 24 24",
      "aria-hidden": "true",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.8",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
    })
    .children(h.path.attr("d", icons[name]))
}

/** The fine-line rosette on the transfer slip is a currency engraving motif. */
export function Engraving<M>(h: Html.H<M>) {
  return h.svg
    .class("ledger-engraving")
    .attrs({
      viewBox: "0 0 200 200",
      "aria-hidden": "true",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "0.65",
    })
    .children(
      Array.from({ length: 45 }, (_, i) =>
        h.ellipse.attrs({
          cx: "100",
          cy: "100",
          rx: "98",
          ry: "44",
          transform: "rotate(" + i * 4 + " 100 100)",
        }),
      ),
    )
}
