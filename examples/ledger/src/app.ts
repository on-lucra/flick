import { Schema } from "effect"
import { Command, Component, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import {
  ActionBar,
  Avatar,
  Badge,
  Button,
  Cluster,
  ConfirmDialog,
  DataView,
  EmptyState,
  Facts,
  Heading,
  Icon,
  IconButton,
  Identity,
  Inline,
  RadioGroup,
  Screen,
  SearchField,
  Text,
  TextField,
} from "@flick/example-ui"
import { arrowRight, calendar, chevronRight } from "@flick/example-ui/icons"
import {
  dollars,
  language,
  statuses,
  Transfer,
  TransferAmount,
  TransferBook,
  transferDate,
} from "./transfer.js"
import { LedgerPanel } from "./ledger-panel.js"
import { VendorMark, Wordmark } from "./marks.js"

const title = Html.ref("title", "h1")
const filterGroup = Html.ref("status", "fieldset")
const rowButton = Html.ref("inspect", "button")
const feedbackNode = Html.ref("feedback", "div")

const filters = ["All", ...statuses] as const
const Filter = Schema.Literals(filters)
const choices = filters.map((value) => ({ value, label: value }))

const Model = Schema.Struct({
  phase: Schema.Literals(["loading", "failed", "ready"]),
  rows: Schema.Array(Transfer),
  filter: Filter,
  search: Schema.String,
  selected: Schema.NullOr(Schema.String),
  drafts: Schema.Record(Schema.String, Schema.String),
  confirming: Schema.Boolean,
  feedback: Schema.NullOr(Schema.Struct({ id: Schema.String, text: Schema.String })),
})
type Model = typeof Model.Type

export const Message = UiSchema.TaggedEnum({
  Loaded: { rows: Schema.Array(Transfer), feedback: Schema.String },
  Failed: {},
  Retry: {},
  Filter: { filter: Filter },
  Search: { search: Schema.String },
  Clear: {},
  Inspect: { id: Schema.String },
  Edit: { value: Schema.String },
  Save: {},
  Discard: {},
  Review: {},
  Cancel: {},
  Confirm: {},
})
type H = Html.H<typeof Message.Type>

const initial: Model = {
  phase: "loading",
  rows: [],
  filter: "All",
  search: "",
  selected: null,
  drafts: {},
  confirming: false,
  feedback: null,
}

export const loaded = (rows: readonly Transfer[]): Model => ({
  ...initial,
  phase: "ready",
  rows,
  selected: rows[0]?.id ?? null,
})

function transact(change?: Pick<Transfer, "id" | "memo" | "status">, feedback = "") {
  return TransferBook.make({ change }).pipe(
    Command.match({
      onSuccess: (rows) => Message.Loaded({ rows, feedback }),
      onFailure: () => Message.Failed(),
    }),
  )
}

function visible(model: Model) {
  const query = model.search.trim().toLowerCase()
  return model.rows.filter(
    (row) =>
      (model.filter === "All" || row.status === model.filter) &&
      (row.recipient + " " + row.id).toLowerCase().includes(query),
  )
}

function refresh(model: Model): Model {
  const rows = visible(model)
  const selected = rows.find((row) => row.id === model.selected) ?? rows[0]
  return { ...model, selected: selected?.id ?? null, confirming: false }
}

function current(model: Model) {
  return model.rows.find((row) => row.id === model.selected)
}

export const Ledger = Html.component({
  name: "Ledger",
  model: Model,
  message: Message,
}).make({
  init: ($) => $.set(initial).run(transact()),
  update: {
    Loaded: ($, { rows, feedback }) => {
      if ($.model.phase === "loading") return loaded(rows)
      const drafts = { ...$.model.drafts }
      if ($.model.selected) delete drafts[$.model.selected]
      const next = refresh({
        ...$.model,
        rows,
        drafts,
        feedback: $.model.selected ? { id: $.model.selected, text: feedback } : null,
      })
      // A status filter can remove the dialog trigger. Continue at the next row.
      if (next.selected !== $.model.selected) {
        const focus = next.selected
          ? HtmlCommand.focus(rowButton.at(next.selected), () => Component.noop)
          : HtmlCommand.focus(filterGroup, () => Component.noop)
        return $.set(next).run(focus)
      }
      if (current(next)?.memo !== current($.model)?.memo)
        return $.set(next).run(HtmlCommand.focus(feedbackNode, () => Component.noop))
      return next
    },
    Failed: ($) => $.evolve({ phase: "failed", confirming: false }),
    Retry: ($) =>
      $.set(initial).run(
        transact(),
        HtmlCommand.focus(title, () => Component.noop),
      ),
    Filter: ($, { filter }) => refresh({ ...$.model, filter, feedback: null }),
    Search: ($, { search }) => refresh({ ...$.model, search, feedback: null }),
    Clear: ($) =>
      $.set(refresh({ ...$.model, filter: "All", search: "", feedback: null })).run(
        HtmlCommand.focus(filterGroup, () => Component.noop),
      ),
    Inspect: ($, { id }) =>
      $.evolve({ selected: $.model.selected === id ? null : id, feedback: null }),
    Edit: ($, { value }) => {
      const id = $.model.selected
      return id ? $.evolve({ drafts: { ...$.model.drafts, [id]: value }, feedback: null }) : $
    },
    Discard: ($) => {
      if (!$.model.selected) return $
      const drafts = { ...$.model.drafts }
      delete drafts[$.model.selected]
      return $.evolve({
        drafts,
        feedback: { id: $.model.selected, text: "Changes discarded" },
      }).run(HtmlCommand.focus(feedbackNode, () => Component.noop))
    },
    Save: ($) => {
      const row = current($.model)
      if (!row) return $
      const memo = $.model.drafts[row.id]
      if (memo === undefined || memo === row.memo) return $
      return $.run(transact({ id: row.id, status: row.status, memo }, "Memo saved"))
    },
    Review: ($) => $.evolve({ confirming: true, feedback: null }),
    Cancel: ($) => $.evolve({ confirming: false }),
    Confirm: ($) => {
      const row = current($.model)
      if (!row || row.status === "Sent" || !$.model.confirming) return $
      const approve = row.status === "Pending"
      return $.evolve({ confirming: false }).run(
        transact(
          { id: row.id, memo: row.memo, status: approve ? "Scheduled" : "Pending" },
          row.id + (approve ? " scheduled" : " back in review"),
        ),
      )
    },
  },
  view: (h, model) =>
    Screen(
      h,
      { id: "ledger", lang: language.lang, dir: language.dir },
      Masthead(h),
      h.div
        .class("ledger-frame")
        .children(
          Heading(h, { level: 1, text: "Transfers", id: "transfers" })
            .ref(title)
            .attr("tabindex", "-1"),
          Book(h, model),
        ),
    ),
})

function Masthead(h: H) {
  return h.header
    .class("ledger-masthead")
    .children(
      h.div
        .class("ledger-frame")
        .children(
          Cluster(
            h,
            { justify: "between", gap: "md" },
            Inline(
              h,
              { gap: "lg" },
              Wordmark(h),
              h.span.class("ledger-company").children("Northline Studio"),
            ),
            Inline(
              h,
              { gap: "md" },
              h.span
                .class("ledger-date")
                .children(
                  Icon(h, { glyph: calendar, size: "sm", decorative: true }),
                  transferDate("2026-09-22", true),
                ),
              Avatar(h, { name: "Mira Chen", size: "sm" }),
            ),
          ),
        ),
    )
}

function Book(h: H, model: Model) {
  if (model.phase === "loading")
    return LedgerPanel(
      h,
      { id: "loading" },
      DataView(h, { state: "loading", label: "Loading transfers" }),
    )
  if (model.phase === "failed")
    return LedgerPanel(
      h,
      { id: "failed" },
      DataView(h, {
        state: "error",
        title: "Couldn’t load transfers",
        description: "Check your connection and try again.",
        action: Button(h, { label: "Retry", onPress: Message.Retry() }),
      }),
    )
  if (!model.rows.length)
    return LedgerPanel(
      h,
      { id: "empty" },
      DataView(h, {
        state: "empty",
        title: "No transfers yet",
        description: "New requests will appear here.",
      }),
    )

  const rows = visible(model)
  return h.section
    .class("ledger-book", !rows.length && "ledger-book--empty")
    .attr("aria-labelledby", "transfers")
    .children(
      Cluster(
        h,
        { id: "ledger-tools", justify: "between", gap: "md" },
        RadioGroup(h, {
          id: "status",
          label: "Transfer status",
          presentation: "segmented",
          hideLabel: true,
          value: model.filter,
          options: choices,
          onChange: (filter) => Message.Filter({ filter }),
        })
          .ref(filterGroup)
          .attr("tabindex", "-1"),
        SearchField(h, {
          id: "search",
          label: "Search transfers",
          placeholder: "Search transfers",
          hideLabel: true,
          value: model.search,
          onInput: (search) => Message.Search({ search }),
        }),
      ),
      model.feedback &&
        model.feedback.id !== model.selected &&
        h.div.class("ledger-update").attr("role", "status").children(model.feedback.text),
      !rows.length
        ? LedgerPanel(
            h,
            {},
            EmptyState(h, {
              title: "No matches",
              description: "Try another name or ID.",
              action: Button(h, { label: "Clear filters", onPress: Message.Clear() }),
            }),
          )
        : h.div
            .class("ledger-columns")
            .attr("aria-hidden", "true")
            .children(
              h.span("Recipient"),
              h.span("Date"),
              h.span("Status"),
              h.span.class("ledger-total").children("Amount"),
            ),
      rows.map((row) => Entry(h, row, model)),
      rows.length > 0 &&
        !model.selected &&
        h.div
          .class("ledger-prompt")
          .children(LedgerPanel(h, {}, EmptyState(h, { title: "Select a transfer" }))),
    )
}

const tones = { Pending: "warning", Scheduled: "accent", Sent: "positive" } as const

function Entry(h: H, row: Transfer, model: Model) {
  const selected = row.id === model.selected
  return h.div
    .class("ledger-entry")
    .key(row.id)
    .children(
      h.div.class("ledger-row", selected && "ledger-row--active").children(
        Identity(h, {
          id: "recipient-" + row.id,
          title: row.recipient,
          leading: VendorMark(h, row.mark),
        }),
        h.time.class("ledger-when").attr("datetime", row.date).children(transferDate(row.date)),
        Badge(h, { text: row.status, tone: tones[row.status] }),
        h.span.class("ledger-total").children(TransferAmount(h, row)),
        IconButton(h, {
          id: "view-" + row.id,
          icon: Icon(h, {
            glyph: selected ? arrowRight : chevronRight,
            decorative: true,
            size: "sm",
          }),
          label: "View " + row.id,
          intent: "quiet",
          size: "sm",
          onPress: Message.Inspect({ id: row.id }),
        })
          .ref(rowButton.at(row.id))
          .attrs({
            "aria-expanded": selected ? "true" : "false",
            "aria-describedby": "recipient-" + row.id,
            "aria-controls": selected ? "transfer-details" : undefined,
          }),
      ),
      selected && Slip(h, row, model),
    )
}

function Slip(h: H, row: Transfer, model: Model) {
  const memo = model.drafts[row.id] ?? row.memo
  const heading = h.header
    .class("ledger-value")
    .children(
      VendorMark(h, row.mark, "xl"),
      Heading(h, { level: 2, text: row.recipient }),
      h.span.class("ledger-reference").children(row.id + " · " + language.currency),
      TransferAmount(h, row),
    )

  return h.aside
    .class("ledger-slip")
    .attrs({ id: "transfer-details", "aria-label": "Transfer details" })
    .children(
      LedgerPanel(
        h,
        {
          as: "article",
          padding: "xl",
          gap: "xl",
          header: heading,
          footer: Actions(h, row, model, memo !== row.memo),
        },
        Facts(h, {
          items: [
            { label: "From", value: "Operating •• 2914" },
            { label: "To", value: "Checking •• " + row.bank },
            { label: "Method", value: row.method },
            { label: "Date", value: transferDate(row.date, true) },
          ],
        }),
        TextField(h, {
          label: "Memo",
          validation: "optional",
          id: "memo",
          value: memo,
          placeholder: "Add a note",
          onInput: (value) => Message.Edit({ value }),
        }),
      ),
    )
}

function Actions(h: H, row: Transfer, model: Model, editing: boolean) {
  if (editing)
    return ActionBar(h, {
      status: "",
      primary: Button(h, { label: "Save memo", onPress: Message.Save() }),
      secondary: Button(h, { label: "Discard", intent: "quiet", onPress: Message.Discard() }),
    })

  const status =
    model.feedback?.id === row.id
      ? h.div
          .class("ledger-feedback")
          .ref(feedbackNode)
          .attrs({ role: row.status === "Sent" ? "status" : undefined, tabindex: "-1" })
          .children(model.feedback.text)
      : undefined
  if (row.status === "Sent")
    return status ?? Text(h, { text: "Transfer sent", role: "label", tone: "positive" })

  const approve = row.status === "Pending"
  return ActionBar(h, {
    status: status ?? "",
    primary: ConfirmDialog(h, {
      id: "approval",
      open: model.confirming,
      trigger: approve ? "Approve transfer" : "Return to review",
      title: approve ? "Approve transfer?" : "Remove approval?",
      description: approve
        ? "Schedule " +
          dollars(row.cents) +
          " for " +
          row.recipient +
          " on " +
          transferDate(row.date) +
          "."
        : "Stop the scheduled payment to " + row.recipient + ".",
      confirmLabel: approve ? "Approve" : "Remove approval",
      intent: approve ? "primary" : "danger",
      onOpen: Message.Review(),
      onCancel: Message.Cancel(),
      onConfirm: Message.Confirm(),
    }),
  })
}
