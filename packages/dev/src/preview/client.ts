import * as Effect from "effect/Effect"
import * as BrowserCase from "effect/ui/html/testing/BrowserCase"
import * as Case from "effect/ui/testing/Case"

type Status = { state: "ready"; id: string } | { state: "error"; message: string }
declare global {
  interface Window {
    __flickReady?: Status
    __flickCases?: string[]
  }
}
interface Entry {
  item: Case.Case<Case.AnyComponent, never>
  selector?: string
}

function required(id: string) {
  const node = document.getElementById(id)
  if (!node) throw new Error("Missing preview element: " + id)
  return node
}

const root = required("flick-root")
const errorBox = required("flick-error")
const controller = new AbortController()
const timeout = window.setTimeout(
  () => fail(new Error("The preview did not become ready. Check the case and its ready selector.")),
  15_000,
)

function publish(status: Status) {
  if (status.state === "ready" && controller.signal.aborted) return
  window.clearTimeout(timeout)
  window.__flickReady = status
}

function fail(error: unknown) {
  if (controller.signal.aborted) return
  controller.abort()
  const message = error instanceof Error ? error.message : String(error)
  errorBox.textContent = message
  errorBox.hidden = false
  publish({ state: "error", message })
}

addEventListener("pagehide", () => controller.abort(), { once: true })
addEventListener("error", (event) => fail(event.error ?? event.message))
addEventListener("unhandledrejection", (event) => fail(event.reason))
document.addEventListener(
  "click",
  (event) => {
    const link = event.target instanceof Element && event.target.closest("a[href]")
    if (link && !link.getAttribute("href")?.startsWith("#")) event.preventDefault()
  },
  true,
)

// BrowserCase supplies the HTML host and the case's Layer supplies the rest.
// A missing service is reported by the actual mount at this dynamic boundary.
function isPreview(value: unknown): value is Entry["item"] {
  return Case.isCase(value) && typeof value.name === "string" && !!value.component
}

async function cases(files: string[]) {
  const result = new Map<string, Entry>()
  const modules = await Promise.all(
    files.map(async (file) => {
      const module: { previews?: Record<string, unknown>; ready?: Record<string, unknown> } =
        await import(/* @vite-ignore */ file)
      if (!module.previews) throw new Error("Export previews from " + file)
      return module
    }),
  )
  for (const module of modules) {
    for (const [key, item] of Object.entries(module.previews ?? {})) {
      if (!isPreview(item)) throw new Error("Expected an Effect Case for " + key)
      if (result.has(item.name)) throw new Error("Duplicate case: " + item.name)
      const selector = module.ready?.[key]
      if (selector !== undefined && (typeof selector !== "string" || !selector.trim())) {
        throw new Error("Expected a readiness selector for " + item.name)
      }
      result.set(item.name, selector === undefined ? { item } : { item, selector })
    }
  }
  if (!result.size) throw new Error("Export a named case using Case.make.")
  return result
}

function paint() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
}

async function ready(entry: Entry, signal: AbortSignal) {
  const target = () =>
    entry.selector ? root.querySelector(entry.selector) : root.firstElementChild
  const visible = () => {
    const node = target()
    if (!node || !node.checkVisibility({ checkVisibilityCSS: true, checkOpacity: true }))
      return false
    const { width, height } = node.getBoundingClientRect()
    return width > 0 && height > 0
  }
  while (!visible()) {
    signal.throwIfAborted()
    await paint()
  }
  await Promise.all(Array.from(root.querySelectorAll("img"), (image) => image.decode()))
  await document.fonts.ready
  await paint()
  await paint()
  signal.throwIfAborted()
  if (!visible()) throw new Error("The preview disappeared before capture.")
  publish({ state: "ready", id: entry.item.name })
}

async function start() {
  const params = new URL(location.href).searchParams
  const config: { theme: string; locale: string; files: string[] } = JSON.parse(
    required("flick-config").textContent ?? "",
  )
  const html = document.documentElement
  html.lang = params.get("locale") || config.locale
  html.dataset.flickTheme = config.theme
  html.dataset.flickMode = params.get("mode") ?? "system"
  if (params.get("motion") === "reduced") html.dataset.flickMotion = "reduced"
  const collection = await cases(config.files)
  controller.signal.throwIfAborted()
  window.__flickCases = [...collection.keys()]
  const id = params.get("case") ?? (location.pathname === "/" ? window.__flickCases[0] : undefined)
  if (id === undefined) {
    publish({ state: "ready", id: "" })
    return
  }
  const entry = collection.get(id)
  if (!entry)
    throw new Error("Unknown case: " + id + ". Available: " + window.__flickCases.join(", "))
  document.title = id + " · Flick"
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        yield* BrowserCase.mount(entry.item, root)
        yield* Effect.promise((signal) => ready(entry, signal))
        yield* Effect.never
      }),
    ),
    { signal: controller.signal },
  )
}

void start().catch(fail)
