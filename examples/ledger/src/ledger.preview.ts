import "@flick/ui/styles.css"
import "../flick.theme.css"
import "./app.css"
import { Case } from "effect/ui/testing"
import { Ledger } from "./app"
export const previews = Case.make(Ledger, { default: {} })
export const ready = { default: "#memo" }
