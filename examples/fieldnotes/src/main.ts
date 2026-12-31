import "@flick/ui/allo.css"
import "@flick/ui/styles.css"
import "../flick.theme.css"
import "./app.css"
import { Effect, Layer } from "effect"
import { BrowserHost } from "effect/ui/html"
import { Fieldnotes } from "./app.js"

const root = document.getElementById("app")
if (!root) throw new Error("Missing app root.")
Effect.runFork(Layer.launch(BrowserHost.mount(Fieldnotes, {}, root)))
