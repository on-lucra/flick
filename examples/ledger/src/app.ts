import { Schema } from "effect"
import { Command, Component, UiSchema } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import {
  Avatar,
  Badge,
  Button,
  ButtonGroup,
  Cluster,
  ConfirmDialog,
  DataView,
  EmptyState,
  Heading,
  IconButton,
  Inline,
  Screen,
  SearchField,
  Stack,
  Text,
  TextField,
} from "@flick/ui"
import { dollars, statuses, Transfer, TransferAmount, TransferBook } from "./transfer.js"
import { Engraving, Glyph, VendorMark, Wordmark } from "./marks.js"

const title = Html.ref("title", "h1")
const filterButton = Html.ref("status", "button")
const rowButton = Html.ref("inspect", "button")
const feedbackNode = Html.ref("feedback", "div")

const filters = ["All", ...statuses] as const
const Filter = Schema.Literals(filters)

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
        const target = next.selected ? rowButton.at(next.selected) : filterButton.at(next.filter)
        return $.set(next).run(HtmlCommand.focus(target, () => Component.noop))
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
        HtmlCommand.focus(filterButton.at("All"), () => Component.noop),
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
      {},
      Masthead(h),
      h.div
        .class("ledger-frame")
        .children(
          h.div
            .class("ledger-heading")
            .children(
              Cluster(
                h,
                { justify: "between", gap: "sm" },
                Heading(h, { level: 1, text: "Transfers", id: "transfers" })
                  .ref(title)
                  .attr("tabindex", "-1"),
                model.phase === "ready" && model.rows.length > 0 && Outstanding(h, model.rows),
              ),
            ),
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
              h.span.class("ledger-date").children(Glyph(h, "calendar"), "Sep 22, 2026"),
              Avatar(h, { name: "Mira Chen", size: "sm" }),
            ),
          ),
        ),
    )
}

function Outstanding(h: H, rows: readonly Transfer[]) {
  const pending = rows.filter((row) => row.status === "Pending")
  return h.div
    .class("ledger-outstanding")
    .attr("role", "status")
    .children(
      Glyph(h, pending.length ? "clock" : "check"),
      pending.length ? pending.length + " awaiting approval" : "All approved",
      pending.length > 0 &&
        TransferAmount(h, { cents: pending.reduce((n, row) => n + row.cents, 0) }),
    )
}

function Book(h: H, model: Model) {
  if (model.phase === "loading")
    return h.div
      .class("ledger-state")
      .attr("id", "loading")
      .children(DataView(h, { state: "loading", label: "Loading transfers" }))
  if (model.phase === "failed")
    return h.div
      .class("ledger-state")
      .attr("id", "failed")
      .children(
        DataView(h, {
          state: "error",
          title: "Couldn’t load transfers",
          description: "Check your connection and try again.",
          action: Button(h, { label: "Retry", onPress: Message.Retry() }),
        }),
      )
  if (!model.rows.length)
    return h.div
      .class("ledger-state")
      .attr("id", "empty")
      .children(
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
      h.div.class("ledger-tools").children(
        ButtonGroup(
          h,
          { label: "Transfer status" },
          filters.map((filter) =>
            Button(h, {
              label: filter,
              size: "sm",
              intent: "quiet",
              pressed: filter === model.filter,
              onPress: Message.Filter({ filter }),
            }).ref(filterButton.at(filter)),
          ),
        ),
        SearchField(h, {
          id: "search",
          label: "Search transfers",
          placeholder: "Search name or ID",
          hideLabel: true,
          value: model.search,
          onInput: (search) => Message.Search({ search }),
        }),
      ),
      model.feedback &&
        model.feedback.id !== model.selected &&
        h.div.class("ledger-update").attr("role", "status").children(model.feedback.text),
      !rows.length
        ? h.div.class("ledger-no-results").children(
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
              h.span.class("ledger-recipient").children("Recipient"),
              h.span.class("ledger-due").children("Date"),
              h.span.class("ledger-status").children("Status"),
              h.span.class("ledger-total").children("Amount"),
            ),
      rows.map((row) => Entry(h, row, model)),
      rows.length > 0 &&
        !model.selected &&
        h.div.class("ledger-prompt").children(EmptyState(h, { title: "Select a transfer" })),
    )
}

const tones = { Pending: "warning", Scheduled: "neutral", Sent: "positive" } as const

function Entry(h: H, row: Transfer, model: Model) {
  const selected = row.id === model.selected
  return h.div
    .class("ledger-entry")
    .key(row.id)
    .children(
      h.div.class("ledger-row", selected && "ledger-row--active").children(
        VendorMark(h, row.mark),
        h.strong
          .class("ledger-recipient")
          .attr("id", "recipient-" + row.id)
          .children(row.recipient),
        h.span.class("ledger-reference").children(row.id),
        h.span.class("ledger-due").children(row.date),
        h.span
          .class("ledger-status")
          .children(Badge(h, { text: row.status, tone: tones[row.status] })),
        h.span.class("ledger-total").children(TransferAmount(h, row)),
        IconButton(h, {
          id: "view-" + row.id,
          icon: Glyph(h, "next"),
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

function Detail(h: H, label: string, value: string) {
  return h.div.class("ledger-detail").children(h.dt(label), h.dd(value))
}

function Slip(h: H, row: Transfer, model: Model) {
  const memo = model.drafts[row.id] ?? row.memo
  const dirty = memo !== row.memo
  const approve = row.status === "Pending"
  return h.aside
    .class("ledger-slip")
    .attrs({ id: "transfer-details", "aria-label": "Transfer details" })
    .children(
      h.header
        .class("ledger-value")
        .children(
          Engraving(h),
          h.span.class("ledger-slip-id").children(row.id + "  /  USD"),
          TransferAmount(h, row),
          h.span.class("ledger-payee").children(row.recipient),
        ),
      h.div.class("ledger-details").children(
        h.div
          .class("ledger-feedback")
          .ref(feedbackNode)
          .attrs({ role: "status", tabindex: "-1" })
          .children(model.feedback?.id === row.id ? model.feedback.text : ""),
        Stack(
          h,
          { gap: "lg" },
          Heading(h, { level: 2, text: "Transfer details" }),
          h.dl
            .class("ledger-facts")
            .children(
              Detail(h, "From", "Operating •• 2914"),
              Detail(h, "To", "Checking •• " + row.bank),
              Detail(h, "Method", row.method),
              Detail(h, "Date", row.date + ", 2026"),
            ),
          h.div.class("ledger-memo").children(
            TextField(h, {
              label: "Memo",
              id: "memo",
              value: memo,
              placeholder: "Add a note",
              onInput: (value) => Message.Edit({ value }),
            }),
            dirty &&
              ButtonGroup(
                h,
                { label: "Memo changes" },
                Button(h, { label: "Save memo", intent: "secondary", onPress: Message.Save() }),
                Button(h, { label: "Discard", intent: "quiet", onPress: Message.Discard() }),
              ),
          ),
          row.status === "Sent"
            ? Text(h, { text: "Transfer sent", role: "label", tone: "positive" })
            : ConfirmDialog(h, {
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
                    row.date +
                    "."
                  : "Stop the scheduled payment to " + row.recipient + ".",
                confirmLabel: approve ? "Approve" : "Remove approval",
                intent: approve ? "primary" : "danger",
                disabled: dirty,
                onOpen: Message.Review(),
                onCancel: Message.Cancel(),
                onConfirm: Message.Confirm(),
              }),
        ),
      ),
    )
}
