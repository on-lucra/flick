import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import {
  Button,
  Cluster,
  Container,
  Divider,
  Grid,
  Heading,
  Inline,
  Label,
  Link,
  Screen,
  ScrollArea,
  Section,
  Spacer,
  Split,
  Stack,
  Text,
} from "@flick/ui"
import { dollars, TransferAmount } from "./transfer.js"

const activity = [
  { day: 31, name: "North Press", cents: 128000 },
  { day: 28, name: "City freight", cents: -21500 },
  { day: 25, name: "Pine Street Studio", cents: 325000 },
  { day: 24, name: "Paper stock", cents: -18430 },
  { day: 19, name: "Binding", cents: -42500 },
  { day: 16, name: "Letterpress rental", cents: -78000 },
  { day: 14, name: "Townsend Books", cents: 118500 },
  { day: 11, name: "Proof copies", cents: -9200 },
  { day: 9, name: "Harbor Museum", cents: 216000 },
  { day: 6, name: "Ink and rollers", cents: -32610 },
  { day: 3, name: "Van rental", cents: -18500 },
  { day: 1, name: "Workshop rent", cents: -225000 },
]
const deposits = activity.filter((row) => row.cents > 0)
const incoming = deposits.reduce((sum, row) => sum + row.cents, 0)
const change = activity.reduce((sum, row) => sum + row.cents, 0)

const Statement = UiSchema.TaggedEnum({ Toggle: {} })
export const Structure = Html.component({
  name: "Structure",
  model: Schema.Struct({ depositsOnly: Schema.Boolean }),
  message: Statement,
}).make({
  init: () => ({ depositsOnly: false }),
  update: { Toggle: ($) => ({ depositsOnly: !$.model.depositsOnly }) },
  view: (h, model) => {
    const rows = model.depositsOnly ? deposits : activity
    const summary = Stack(
      h,
      { gap: "lg" },
      Stack(
        h,
        { gap: "xs" },
        Label(h, { text: "Net change", htmlFor: "statement-net" }),
        h.output.id("statement-net").children(Text(h, { role: "metric", text: dollars(change) })),
      ),
      Grid(
        h,
        { columns: 2, gap: "sm" },
        Stack(
          h,
          { gap: "xs" },
          Text(h, { text: "Money in", role: "caption", tone: "muted" }),
          TransferAmount(h, { cents: incoming }),
        ),
        Stack(
          h,
          { gap: "xs" },
          Text(h, { text: "Money out", role: "caption", tone: "muted" }),
          TransferAmount(h, { cents: incoming - change }),
        ),
      ),
      Link(h, { label: "View activity", href: "#statement-lines" }),
    )
    const entries = Section(
      h,
      { labelledBy: "statement-activity" },
      Cluster(
        h,
        {},
        Heading(h, { level: 2, id: "statement-activity", text: "Activity" }),
        Spacer(h, {}),
        Button(h, {
          intent: "secondary",
          size: "sm",
          label: model.depositsOnly ? "Show all" : "Deposits only",
          onPress: Statement.Toggle(),
        }),
      ),
      ScrollArea(
        h,
        { id: "statement-lines", label: "May transactions", axis: "block" },
        Stack(
          h,
          { gap: "md" },
          rows.map((row) =>
            Cluster(
              h,
              { justify: "between" },
              Inline(
                h,
                { gap: "md" },
                Text(h, {
                  text: "May " + String(row.day).padStart(2, "0"),
                  role: "caption",
                  tone: "muted",
                }),
                Text(h, { text: row.name }),
              ),
              TransferAmount(h, { cents: row.cents }),
            ),
          ),
        ),
      ),
    )
    return Screen(
      h,
      { padding: "lg" },
      Container(
        h,
        { size: "md", gap: "lg" },
        Stack(
          h,
          { gap: "xs" },
          Text(h, { role: "caption", tone: "muted", text: "Account ending 8216" }),
          Heading(h, { level: 1, text: "May statement" }),
        ),
        Divider(h),
        Split(h, { gap: "xl" }, summary, entries),
      ),
    )
  },
})
