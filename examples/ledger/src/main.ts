import "@flick/ui/allo.css"
import "@flick/ui/styles.css"
import "../flick.theme.css"
import "./app.css"
import { Effect, Layer } from "effect"
import { BrowserHost } from "effect/ui/html"
import { Ledger } from "./app.js"
import { TransferBook } from "./transfer.js"
import { transfers } from "./transfers.js"

const root = document.getElementById("app")
if (!root) throw new Error("Missing app root.")
const app = BrowserHost.mount(Ledger, {}, root).pipe(Layer.provide(TransferBook.memory(transfers)))
Effect.runFork(Layer.launch(app))
