import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import {
  Button,
  Cluster,
  Container,
  Divider,
  Facts,
  Heading,
  Icon,
  Identity,
  Inline,
  Label,
  Link,
  Metric,
  Money,
  Screen,
  ScrollArea,
  Section,
  Spacer,
  Split,
  Stack,
  Text,
} from "@flick/example-ui"
import { calendar } from "@flick/example-ui/icons"
import { LedgerPanel } from "./ledger-panel.js"
import { language, TransferAmount } from "./transfer.js"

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
const opening = 515610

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
      Metric(h, {
        label: "Net change",
        value: Money(h, { minor: change, currency: language.currency, locale: language.lang }),
        tone: change > 0 ? "positive" : "neutral",
      }),
      Divider(h),
      Facts(h, {
        items: [
          { label: "Opening balance", value: TransferAmount(h, { cents: opening }) },
          { label: "Money in", value: TransferAmount(h, { cents: incoming }) },
          { label: "Money out", value: TransferAmount(h, { cents: incoming - change }) },
          { label: "Closing balance", value: TransferAmount(h, { cents: opening + change }) },
        ],
      }),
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
            Identity(h, {
              leading: Text(h, {
                text: String(row.day).padStart(2, "0"),
                role: "caption",
                tone: "muted",
              }),
              title: row.name,
              trailing: TransferAmount(h, { cents: row.cents }),
            }),
          ),
        ),
      ),
      Inline(
        h,
        { gap: "md" },
        Label(h, { text: "Transactions shown", htmlFor: "statement-count" }),
        h.output.id("statement-count").children(rows.length + " of " + activity.length),
      ),
    )
    return Screen(
      h,
      { padding: "lg", placement: "center" },
      Container(
        h,
        { size: "md" },
        LedgerPanel(
          h,
          {
            padding: "xl",
            gap: "xl",
            header: Inline(
              h,
              { gap: "md" },
              Icon(h, { glyph: calendar, decorative: true, size: "display", tone: "orange" }),
              Stack(
                h,
                { gap: "xs" },
                Text(h, {
                  role: "caption",
                  tone: "muted",
                  text: "Print shop · Account ending 8216",
                }),
                Heading(h, { level: 1, text: "May statement" }),
              ),
            ),
          },
          Split(h, { gap: "2xl" }, summary, entries),
        ),
      ),
    )
  },
})
