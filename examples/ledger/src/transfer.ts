import { Effect, Schema } from "effect"
import { Command } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Money } from "@flick/example-ui"
import { createLocale, formatMoney } from "@flick/core/locale"
import { locale } from "../flick.locale.js"

export const statuses = ["Pending", "Scheduled", "Sent"] as const
export const Transfer = Schema.Struct({
  id: Schema.String,
  recipient: Schema.String,
  mark: Schema.Literals(["atlas", "orbit", "fold", "mill", "aster", "plain", "arc"]),
  bank: Schema.String,
  date: Schema.String,
  method: Schema.Literals(["ACH", "Wire"]),
  status: Schema.Literals(statuses),
  cents: Schema.Int,
  memo: Schema.String,
})
export type Transfer = typeof Transfer.Type

export const language = createLocale(locale)
const denomination = { currency: locale.currency, locale: language.lang }

export function transferDate(date: string, includeYear = false) {
  return language.date(Date.parse(date), {
    timeZone: "UTC",
    month: "short",
    day: "numeric",
    ...(includeYear && { year: "numeric" }),
  })
}

export const dollars = (cents: number | bigint) => formatMoney(cents, denomination)

export function TransferAmount<M>(h: Html.H<M>, { cents }: { readonly cents: number | bigint }) {
  return Money(h, { minor: cents, ...denomination })
}

const Change = Transfer.mapFields(({ id, memo, status }) => ({ id, memo, status }))

/** Reading and updating share one snapshot. A mount owns its copy of the book. */
export class TransferBook extends Command.Service<TransferBook>()("ledger/TransferBook", {
  args: { change: Schema.optional(Change) },
  mode: "queue",
  success: Schema.Array(Transfer),
  error: Schema.Literal("offline"),
}) {
  static memory(initial: readonly Transfer[], failOnce = false) {
    return this.toLayer(
      Effect.sync(() => {
        let rows = initial
        let offline = failOnce
        return ({ change }) =>
          Effect.suspend(() => {
            if (offline) {
              offline = false
              return Effect.fail("offline" as const)
            }
            if (change)
              rows = rows.map((row) => (row.id === change.id ? { ...row, ...change } : row))
            return Effect.succeed(rows)
          })
      }),
    )
  }
}
