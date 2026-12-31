import { Effect, Schema } from "effect"
import { Command } from "effect/ui"
import type { Html } from "effect/ui/html"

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

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" })
export const dollars = (cents: number) => usd.format(cents / 100)

export function TransferAmount<M>(h: Html.H<M>, { cents }: { readonly cents: number }) {
  return h.bdi.class("ledger-amount").attr("dir", "ltr").children(dollars(cents))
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
