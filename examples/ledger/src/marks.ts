import { Icon, type IconGlyph, type Swatch } from "@flick/example-ui"
import { bolt, flower } from "@flick/example-ui/icons"
import type { Html } from "effect/ui/html"
import type { Transfer } from "./transfer.js"

// The scalloped stamp, orbit and folded sheet also identify the selected recipient.
const marks = {
  atlas: {
    tone: "blue",
    glyph: {
      path:
        "M9 2.7Q12-1 15 2.7Q19.6 1.6 19.9 6.2Q24.4 8 21.8 12Q24.4 16 19.9 17.8Q19.6 22.4 15 21.3Q12 25 9 21.3Q4.4 22.4 4.1 17.8Q-.4 16 2.2 12Q-.4 8 4.1 6.2Q4.4 1.6 9 2.7Z" +
        "M8.2 10.4a1.1 1.85-12 1 0 2.15-.46 1.1 1.85-12 1 0-2.15.46M12.9 9.4a1.1 1.85-12 1 0 2.15-.46 1.1 1.85-12 1 0-2.15.46" +
        "M7.4 15.3a1 1 0 0 1 1.5-1.4c2.3 2.5 6.2 1.7 7.3-1.5a1 1 0 0 1 1.9.7c-1.6 4.6-7.3 5.9-10.7 2.2Z",
    },
  },
  orbit: {
    tone: "pink",
    glyph: {
      path:
        "M4.2 11.5A7.8 7.8 0 0 1 18.1 7c7.8-2.3 7.7 3.2 1.7 6.2A7.8 7.8 0 0 1 6 17c-7.7 2-7.5-2.6-1.8-5.5Z" +
        "M4.4 13.1Q.5 16.4 5 15.1 14 13 20.5 8.8q2.5-1.9-1.7-.6l.5 1Q12 12.6 4.6 14Z",
      detail: "M7 9a5.6 5.6 0 0 1 4-2.8c1.2-.2 1.4 1.4.2 1.6q-1.7.4-2.8 2C7.8 10.9 6.4 10.1 7 9Z",
    },
  },
  fold: {
    tone: "green",
    glyph: {
      path: "M2 6q-.9-1 .6-1.4L21.3 2q1.4-.2.8 1.2l-7 18.1q-.5 1.3-1.5.2L9 15.9l7.9-8.3-10 5.8Z",
      shift: [-1, 1.1],
    },
  },
  mill: {
    tone: "orange",
    glyph: {
      path: "M1.1 16.8 4.6 6.3C5.8 2.7 11 3 11.7 6.7l.5 2.6 1.7-3.5c1.7-3.3 6.4-2.5 6.9 1.1l2.1 10c.7 3.6-4.6 4.5-5.3 1.4l-1.2-5.7-2.6 5.9c-.9 2.4-4.5 2.3-5-.5l-.9-5.1-1.7 5.6C5.1 21.8 0 20.1 1.1 16.8Z",
    },
  },
  aster: { tone: "violet", glyph: flower },
  plain: {
    tone: "blue",
    glyph: {
      path: "M3.5 8Q3.5 2 9 2h4.2c11.6 0 11.2 15.2 0 15.2H10v1.6C10 23.4 3.5 23.4 3.5 19ZM10 7.1v5h2.6c3.7 0 3.7-5 0-5Z",
      shift: [0.7, 0.4],
    },
  },
  arc: { tone: "yellow", glyph: bolt },
} satisfies Record<Transfer["mark"], { glyph: IconGlyph; tone: Swatch }>

export function VendorMark<M>(h: Html.H<M>, mark: Transfer["mark"], size: "xl" | "lg" = "lg") {
  return h.span.class("ledger-mark").children(Icon(h, { ...marks[mark], decorative: true, size }))
}

const pages: IconGlyph = {
  path: "M2.3 6.4c.2-1.3 1-2.4 2.2-2.8l8-2.2Q15 .8 14.7 3l-1.6 10.7q-.2 1.6-1.6 2.1l-8.6 2.5q-2.4.7-2-1.7ZM6.2 19.6l6.2-1.9q2.6-.9 3-3.4l1.2-8H21q2.1 0 1.8 2.3l-1.9 11.3q-.4 2.2-2.7 2.2H6.6q-2.4-.1-.4-2.5Z",
  detail: "M5 7.6a1 1 0 0 1 .7-1l4.9-1.4q1.4-.4 1.1 1l-.1.5q-.1.6-.9.8L6 8.9q-1.2.4-1.1-.8Z",
}

export function Wordmark<M>(h: Html.H<M>) {
  return h.span
    .class("ledger-wordmark")
    .children(
      Icon(h, { glyph: pages, tone: "orange", decorative: true, size: "inline" }),
      h.span("Ledger"),
    )
}
