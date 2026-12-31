import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import {
  Badge,
  Button,
  Checkbox,
  Container,
  DataTable,
  DataView,
  EmptyState,
  ErrorState,
  Grid,
  Heading,
  Icon,
  Identity,
  Metric,
  PageHeader,
  Progress,
  Screen,
  SearchField,
  Select,
  Skeleton,
} from "@flick/example-ui"
import { members } from "./catalog-members.js"
import { LedgerPanel } from "./ledger-panel.js"
import { TransferAmount } from "./transfer.js"

const accounts = [
  { id: "print", name: "Print shop", owner: members.rae, cents: 318000 },
  { id: "studio", name: "Studio", owner: members.jules, cents: 215000 },
  { id: "stock", name: "Supplies", owner: members.nora, cents: 110000 },
  { id: "freight", name: "Freight", owner: members.leo, cents: 85900 },
]
const sources = [
  { value: "cached", label: "Snapshot" },
  { value: "feed", label: "Bank feed" },
  { value: "pending", label: "Pending import" },
] as const
const Source = Schema.Literals(["cached", "feed", "pending"])
const Check = UiSchema.TaggedEnum({
  Source: { value: Source },
  Retry: {},
  Search: { query: Schema.String },
  Mark: { id: Schema.String, checked: Schema.Boolean },
})

export const Patterns = Html.component({
  name: "Patterns",
  model: Schema.Struct({
    source: Source,
    connected: Schema.Boolean,
    query: Schema.String,
    checked: Schema.Array(Schema.String),
  }),
  message: Check,
}).make({
  init: () => ({ source: "cached", connected: false, query: "", checked: ["print", "stock"] }),
  update: {
    Source: ($, { value }) => $.evolve({ source: value, query: "" }),
    Retry: ($) => $.evolve({ connected: true }),
    Search: ($, { query }) => $.evolve({ query }),
    Mark: ($, { id, checked }) =>
      $.evolve({
        checked: checked ? [...$.model.checked, id] : $.model.checked.filter((key) => key !== id),
      }),
  },
  view: (h, model) => {
    const pending = model.source === "pending"
    const offline = model.source === "feed" && !model.connected
    const ready = !pending && !offline
    const query = model.query.trim().toLowerCase()
    const rows = accounts.filter((row) =>
      (row.name + " " + row.owner.name).toLowerCase().includes(query),
    )
    const checked = accounts.filter((row) => model.checked.includes(row.id))
    const total = checked.reduce((sum, row) => sum + row.cents, 0)
    const source = Select(h, {
      id: "balance-source",
      label: "Source",
      hideLabel: true,
      options: sources,
      value: model.source,
      onChange: (value) => Check.Source({ value }),
    })
    const results = () => {
      if (offline)
        return ErrorState(h, {
          title: "Bank feed unavailable",
          action: Button(h, { label: "Retry", onPress: Check.Retry() }),
        })
      if (pending) return DataView(h, { state: "loading", label: "Importing balances" })
      if (!rows.length)
        return EmptyState(h, {
          title: "No matches",
          action: Button(h, { label: "Clear search", onPress: Check.Search({ query: "" }) }),
        })
      return DataView(h, {
        state: "ready",
        content: DataTable(h, {
          caption: "Account balances",
          narrow: "stack",
          rows,
          rowKey: (row) => row.id,
          columns: [
            {
              key: "name",
              heading: "Account",
              render: (row) =>
                Checkbox(h, {
                  id: "balance-" + row.id,
                  label: row.name,
                  checked: model.checked.includes(row.id),
                  onChange: (checked) => Check.Mark({ id: row.id, checked }),
                }),
            },
            {
              key: "owner",
              heading: "Owner",
              render: (row) =>
                Identity(h, {
                  title: row.owner.name,
                  leading: Icon(h, { ...row.owner.mark, size: "lg", decorative: true }),
                }),
            },
            {
              key: "status",
              heading: "Review",
              render: (row) =>
                model.checked.includes(row.id)
                  ? Badge(h, { text: "Confirmed", tone: "positive" })
                  : Badge(h, { text: "Pending", tone: "warning" }),
            },
            {
              key: "balance",
              heading: "Balance",
              align: "end",
              render: (row) => TransferAmount(h, row),
            },
          ],
        }),
      })
    }
    return Screen(
      h,
      { padding: "lg", placement: "center" },
      Container(
        h,
        { size: "md", gap: "xl" },
        PageHeader(h, { title: "Balance checks", actions: source }),
        LedgerPanel(
          h,
          { padding: "xl", gap: "lg" },
          pending && Skeleton(h, { lines: 2 }),
          ready &&
            Grid(
              h,
              { columns: 2, align: "center", gap: "lg" },
              Metric(h, { label: "Checked balance", value: TransferAmount(h, { cents: total }) }),
              Progress(h, {
                label: checked.length + " of " + accounts.length + " checked",
                value: checked.length,
                max: accounts.length,
              }),
            ),
          ready &&
            Grid(
              h,
              { columns: 2, align: "center", gap: "lg" },
              Heading(h, { level: 2, text: "Accounts" }),
              SearchField(h, {
                id: "balance-query",
                label: "Find account or owner",
                hideLabel: true,
                placeholder: "Search",
                value: model.query,
                onInput: (query) => Check.Search({ query }),
              }),
            ),
          results(),
        ),
      ),
    )
  },
})
