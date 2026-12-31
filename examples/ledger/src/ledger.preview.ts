import "@flick/ui/styles.css"
import "../flick.theme.css"
import "./app.css"
import { Effect } from "effect"
import { Case } from "effect/ui/testing"
import { Ledger, loaded, Message } from "./app.js"
import { TransferBook } from "./transfer.js"
import { transfers } from "./transfers.js"

const layer = TransferBook.memory(transfers)
const longNames = transfers.map((row, index) =>
  index === 0 ? { ...row, recipient: "Atlantic Coast Letterpress & Bookbinding Cooperative" } : row,
)

export const previews = Case.make(Ledger, {
  default: { layer },
  loading: { layer: TransferBook.toLayer(() => Effect.never) },
  empty: { layer: TransferBook.memory([]) },
  failed: { layer: TransferBook.memory(transfers, true) },
  long: { layer: TransferBook.memory(longNames) },
  filtered: { layer, model: loaded(transfers), messages: [Message.Filter({ filter: "Pending" })] },
  approved: { layer, model: loaded(transfers), messages: [Message.Review(), Message.Confirm()] },
  confirm: { layer, model: loaded(transfers), messages: [Message.Review()] },
})

export const ready = {
  default: "#memo",
  loading: "#loading",
  empty: "#empty",
  failed: "#failed",
  long: "#memo",
  filtered: "#memo",
  approved: ".ledger-feedback",
  confirm: '[role="alertdialog"]',
}
