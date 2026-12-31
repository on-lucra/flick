import {
  ActionBar,
  Button,
  Cluster,
  EmptyState,
  Grid,
  Heading,
  Icon,
  IconButton,
  Inline,
  Screen,
  SearchField,
  Stack,
  Text,
  TextArea,
  TextField,
} from "@flick/ui"
import {
  arrowRight,
  bookmark,
  bookmarkFilled,
  close,
  flower,
  leaf,
  pen,
  sun,
} from "@flick/ui/icons"
import { Schema } from "effect"
import { Component, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { Form } from "effect/ui/kit/Form"
import alpine from "./alpine.webp"
import { Journal, journal, type Entry } from "./journal.js"
import { FieldStamp } from "./stamp.js"

export const Message = UiSchema.TaggedEnum({
  Search: { query: Schema.String },
  FilterSaved: {},
  Clear: {},
  Bookmark: { id: Schema.Number },
  Read: { id: Schema.Number },
  Compose: {},
  Close: {},
  Edit: { field: Schema.Literals(["title", "date", "place", "note"]), value: Schema.String },
  Add: {},
})
type H = Html.H<typeof Message.Type>
const entriesHeading = Html.ref("Entries", "div")
const focusEntries = HtmlCommand.focus(entriesHeading, () => Component.noop)
const day = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" })

function Bookmark(h: H, saved: boolean) {
  return Icon(h, {
    glyph: saved ? bookmarkFilled : bookmark,
    decorative: true,
    tone: saved ? "green" : "muted",
  })
}

function Cover(h: H, model: Journal) {
  return h.header.children(
    h.div.class("masthead").children(
      h.div
        .class("wordmark")
        .children(
          Icon(h, { glyph: flower, decorative: true, size: "inline", tone: "pink" }),
          " Fieldnotes",
        ),
      Inline(
        h,
        {},
        IconButton(h, {
          label: "Saved entries",
          icon: Bookmark(h, model.savedOnly),
          intent: "secondary",
          pressed: model.savedOnly,
          onPress: Message.FilterSaved(),
        }).attr("title", "Saved entries"),
        Button(h, {
          label: "Write",
          icon: Icon(h, { glyph: pen, decorative: true }),
          intent: "secondary",
          onPress: Message.Compose(),
        }),
      ),
    ),
    h.div
      .class("cover-title")
      .children(
        h.div.class("edition").children(h.span("Vol. 03"), "Summer 2026"),
        h.h1(
          "North ",
          Icon(h, { glyph: sun, decorative: true, size: "inline", tone: "yellow" }),
          h.span(" Cascades"),
        ),
        FieldStamp(h, { site: "Washington, USA", coordinates: "48°32′ N · 121°11′ W" }),
      ),
    h.img.class("panorama").attrs({
      src: alpine,
      width: "2172",
      height: "724",
      alt: "An orange sun above a lake, evergreen foothills and a snow-striped peak.",
    }),
  )
}

function Dateline(h: H, entry: Entry) {
  return h.div
    .class("dateline")
    .children(
      h.time.attr("datetime", entry.date).children(day.format(new Date(entry.date))),
      entry.place && h.span(entry.place),
    )
}

function Excerpt(h: H, entry: Entry) {
  const title = "entry-" + entry.id
  return h.article
    .key(title)
    .class("excerpt")
    .attr("aria-labelledby", title)
    .children(
      h.div.class("byline").children(
        Dateline(h, entry),
        IconButton(h, {
          label: "Save entry",
          intent: "secondary",
          size: "sm",
          icon: Bookmark(h, entry.saved),
          pressed: entry.saved,
          onPress: Message.Bookmark({ id: entry.id }),
        }).attr("aria-describedby", title),
      ),
      Heading(h, { id: title, level: 3, text: entry.title, size: "title" }),
      h.p(entry.note),
      h.div.class("read-action").children(
        Button(h, {
          label: "Read entry",
          intent: "secondary",
          size: "sm",
          icon: Icon(h, { glyph: arrowRight, decorative: true }),
          onPress: Message.Read({ id: entry.id }),
        }).attr("aria-describedby", title),
      ),
    )
}

function Entries(h: H, model: Journal) {
  const term = model.query.trim().toLowerCase()
  const visible = model.entries.filter(
    (entry) =>
      (!model.savedOnly || entry.saved) &&
      [entry.title, entry.place, entry.note, entry.detail].some((field) =>
        field.toLowerCase().includes(term),
      ),
  )
  return h.section.attr("aria-labelledby", "entries-title").children(
    h.div.class("index-tools").children(
      h.div
        .ref(entriesHeading)
        .class("index-title")
        .attrs({ tabindex: "-1", "aria-live": "polite" })
        .children(
          Icon(h, { glyph: leaf, decorative: true, tone: "green", size: "lg" }),
          Heading(h, {
            level: 2,
            id: "entries-title",
            text: model.savedOnly ? "Saved" : "All entries",
            size: "display",
          }),
          h.sup(String(visible.length)),
        ),
      SearchField(h, {
        id: "search",
        label: "Search entries",
        hideLabel: true,
        placeholder: "Search entries",
        value: model.query,
        onInput: (query) => Message.Search({ query }),
      }),
    ),
    visible.length
      ? Grid(
          h,
          { columns: 3, gap: "lg" },
          visible.map((entry) => Excerpt(h, entry)),
        )
      : EmptyState(h, {
          title: term ? "No matching entries" : "Nothing saved yet",
          action: Button(h, { label: "Show all", onPress: Message.Clear() }),
        }),
  )
}

function Editor(h: H, { draft, attempted }: Journal) {
  function field(key: keyof Journal["draft"], error: string) {
    return {
      id: "entry-" + key,
      value: draft[key],
      required: true,
      onInput: (value: string) => Message.Edit({ field: key, value }),
      ...(attempted && !draft[key].trim() ? { error } : {}),
    }
  }
  return Form(h, {
    onEmit: () => Message.Add(),
    view: (form) =>
      form.root(h.form).children(
        Stack(
          h,
          { gap: "md" },
          Inline(
            h,
            {},
            Icon(h, { glyph: pen, decorative: true, tone: "blue", size: "lg" }),
            Heading(h, { level: 2, text: "New entry", id: "dialog-title", size: "display" }),
          ),
          TextField(h, { ...field("title", "Give your entry a title."), label: "Title" }),
          TextField(h, { ...field("date", "Choose a date."), label: "Date", type: "date" }),
          TextField(h, { ...field("place", "Name the field site."), label: "Place" }),
          TextArea(h, {
            ...field("note", "Write an observation."),
            label: "Observation",
            rows: 3,
          }),
          ActionBar(h, {
            status: Text(h, {
              role: "caption",
              tone: "muted",
              text: "Reloading clears your changes.",
            }),
            secondary: Button(h, { label: "Cancel", intent: "quiet", onPress: Message.Close() }),
            primary: Button(h, { label: "Add entry", type: "submit" }),
          }),
        ),
      ),
  })
}

function Details(h: H, entry: Entry) {
  return h.article.class("reading").children(
    Cluster(
      h,
      { justify: "between" },
      Dateline(h, entry),
      IconButton(h, {
        label: "Close entry",
        intent: "secondary",
        icon: Icon(h, { glyph: close, decorative: true }),
        onPress: Message.Close(),
      }),
    ),
    Heading(h, { level: 2, text: entry.title, id: "dialog-title", size: "display" }),
    h.p(entry.note),
    entry.detail && h.p(entry.detail),
    Button(h, {
      label: "Save entry",
      icon: Bookmark(h, entry.saved),
      intent: "secondary",
      pressed: entry.saved,
      onPress: Message.Bookmark({ id: entry.id }),
    }),
  )
}

export const Fieldnotes = Html.component({
  name: "Fieldnotes",
  model: Journal,
  message: Message,
}).make({
  init: () => journal,
  update: {
    Search: ($, { query }) => ({ ...$.model, query }),
    FilterSaved: ($) => ({ ...$.model, savedOnly: !$.model.savedOnly }),
    Clear: ($) => $.evolve({ query: "", savedOnly: false }).run(focusEntries),
    Bookmark: ($, { id }) => {
      const entries = $.model.entries.map((entry) =>
        entry.id === id ? { ...entry, saved: !entry.saved } : entry,
      )
      const next = $.evolve({ entries })
      return $.model.savedOnly && $.model.open === null ? next.run(focusEntries) : next
    },
    Read: ($, { id }) => ({ ...$.model, open: id }),
    Compose: ($) => ({ ...$.model, open: "new" }),
    Close: ($) => {
      const removed =
        $.model.savedOnly &&
        $.model.entries.some((entry) => entry.id === $.model.open && !entry.saved)
      const next = $.evolve({ open: null, draft: journal.draft, attempted: false })
      return removed ? next.run(focusEntries) : next
    },
    Edit: ($, { field, value }) => ({ ...$.model, draft: { ...$.model.draft, [field]: value } }),
    Add: ($) => {
      const { entries, draft } = $.model
      if (Object.values(draft).some((value) => !value.trim()))
        return { ...$.model, attempted: true }
      const [note = "", ...rest] = draft.note.trim().split(/\n\s*\n/)
      const entry = {
        id: entries.length + 1,
        date: draft.date,
        title: draft.title.trim(),
        place: draft.place.trim(),
        note,
        detail: rest.join("\n\n"),
        saved: false,
      }
      return $.evolve({ ...journal, entries: [entry, ...entries] }).run(focusEntries)
    },
  },
  view: (h, model) => {
    const selected = model.entries.find((entry) => entry.id === model.open)
    return Screen(
      h,
      {},
      h.div.class("journal").children(
        Cover(h, model),
        Entries(h, model),
        h.dialog
          .class("leaf")
          .modal(model.open !== null)
          .attr("aria-labelledby", model.open !== null ? "dialog-title" : undefined)
          .on("cancel", Message.Close())
          .children(model.open === "new" ? Editor(h, model) : selected && Details(h, selected)),
      ),
    )
  },
})
