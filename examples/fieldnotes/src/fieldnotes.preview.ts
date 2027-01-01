import "@flick/example-ui/styles.css"
import "../flick.theme.css"
import "./app.css"
import type { PreviewNavigation } from "@flick/dev"
import {
  leaf,
  bookmarkFilled,
  search,
  inbox,
  book,
  pen,
  warning,
  check,
} from "@flick/example-ui/icons"
import { Case } from "effect/ui/testing"
import { Fieldnotes, Message } from "./app.js"

export const previews = Case.make(Fieldnotes, {
  default: {},
  saved: { messages: [Message.Bookmark({ id: 4 }), Message.FilterSaved()] },
  search: { messages: [Message.Search({ query: "lake" })] },
  empty: { messages: [Message.Search({ query: "desert" })] },
  detail: { messages: [Message.Read({ id: 6 })] },
  new: { messages: [Message.Compose()] },
  invalid: { messages: [Message.Compose(), Message.Add()] },
  added: {
    messages: [
      Message.Compose(),
      Message.Edit({ field: "title", value: "The wind comes over Rainy Pass" }),
      Message.Edit({ field: "date", value: "2026-08-23" }),
      Message.Edit({ field: "place", value: "Rainy Pass" }),
      Message.Edit({
        field: "note",
        value:
          "The wind turned just after noon. Every aspen on the slope flashed silver at once.\n\nI could trace the next gust through the trees a full minute before it reached my tent.",
      }),
      Message.Add(),
    ],
  },
})

export const ready = {
  default: ".panorama",
  saved: "#entry-4",
  search: "#entry-5",
  empty: ".fl-state--empty",
  detail: ".reading",
  new: "#entry-title:not([aria-invalid=true])",
  invalid: '#entry-title[aria-invalid=true][aria-describedby~="entry-title-error"]',
  added: "#entry-7",
}

export const navigation = {
  default: { label: "Journal", glyph: leaf, tone: "green" },
  saved: { glyph: bookmarkFilled, tone: "orange" },
  search: { glyph: search, tone: "blue" },
  empty: { label: "No results", glyph: inbox },
  detail: { label: "Entry", glyph: book, tone: "violet" },
  new: { label: "Write", glyph: pen, tone: "pink" },
  invalid: { label: "Missing fields", glyph: warning, tone: "orange" },
  added: { label: "Entry added", glyph: check, tone: "green" },
} satisfies PreviewNavigation<typeof previews>
