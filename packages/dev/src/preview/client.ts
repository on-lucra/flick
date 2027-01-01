import type { PreviewContext } from "../adapter.js"
import { discover, type Entry, type Link } from "./cases.js"
import type { LiveReview, ReviewConfig } from "./review.js"

type Status = { state: "ready"; id: string } | { state: "error"; message: string }
declare global {
  interface Window {
    __flickReady?: Status
    __flickCases?: string[]
    __flickSource?: string
    __flickBrowse?: {
      errors: string[]
      navigation: Map<string, Link>
      languages: string[]
      review?: LiveReview
      select(id: string, locale: string): void
    }
  }
}

function required(id: string) {
  const node = document.getElementById(id)
  if (!node) throw new Error("Missing preview element: " + id)
  return node
}

const root = required("flick-root")
const errorBox = required("flick-error")
const params = new URL(location.href).searchParams
const timeout = Number(params.get("timeout"))
const limit = Number.isInteger(timeout) && timeout >= 100 && timeout <= 120_000 ? timeout : 15_000
const browsing = window.parent !== window && params.has("browse")
let active = new AbortController()
let closed = Promise.resolve()
let timer: number

function publish(status: Status) {
  window.clearTimeout(timer)
  window.__flickReady = status
  if (browsing) window.dispatchEvent(new Event("flickchange"))
}

function fail(error: unknown, signal = active.signal) {
  if (signal.aborted) return
  active.abort()
  const message = error instanceof Error ? error.message : String(error)
  errorBox.textContent = message
  errorBox.hidden = false
  publish({ state: "error", message })
}

function deadline(message: string) {
  window.clearTimeout(timer)
  timer = window.setTimeout(() => fail(new Error(message)), limit)
}

addEventListener("pagehide", () => active.abort(), { once: true })
// Let the component see the submit first. Never leave the local preview.
document.addEventListener("submit", (event) => event.preventDefault())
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

function paint() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()))
}

async function ready(entry: Entry, signal: AbortSignal) {
  const visible = () => {
    const node = entry.selector ? root.querySelector(entry.selector) : root.firstElementChild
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

function select(entry: Entry, lang: string, dir: PreviewContext["dir"]) {
  active.abort()
  active = new AbortController()
  const { signal } = active
  delete window.__flickReady
  window.__flickSource = entry.source
  errorBox.hidden = true
  document.title = entry.item.name + " · Flick"
  deadline("Timed out waiting for " + (entry.selector ?? "visible content") + ".")

  // Cleanup completes before reusing the root. Skip queued selections
  // superseded while a previous renderer was shutting down.
  closed = closed
    .then(async () => {
      if (signal.aborted) return
      root.replaceChildren()
      const html = document.documentElement
      html.lang = lang
      html.dir = dir
      const context: PreviewContext = {
        signal,
        locale: lang,
        dir,
        get mode() {
          const current = html.dataset.flickMode
          return current === "light" || current === "dark" ? current : "system"
        },
      }
      await entry.item.run(root, context, () => ready(entry, signal))
    })
    .catch((error) => fail(error, signal))
}

async function start() {
  deadline("Could not load previews. Check the local modules.")
  const config: {
    theme?: string
    languages: Record<string, "ltr" | "rtl"> | null
    files: string[]
    references: string[]
    effect?: string
    review?: ReviewConfig
  } = JSON.parse(required("flick-config").textContent ?? "")
  const languages = config.languages
  if (!languages) throw new Error("Choose a language tag such as en-US.")
  const html = document.documentElement
  const scale = Number(params.get("textScale") ?? 1)
  if (!(scale >= 1 && scale <= 3)) throw new Error("Choose a text scale from 1 to 3.")
  if (scale !== 1) html.style.fontSize = scale * 100 + "%"
  if (config.theme) html.dataset.flickTheme = config.theme
  const mode = params.get("mode")
  html.dataset.flickMode = mode === "light" || mode === "dark" ? mode : "system"
  if (params.get("motion") === "reduced") html.dataset.flickMotion = "reduced"
  const { entries, errors } = await discover(config.files, config.effect)
  active.signal.throwIfAborted()
  window.__flickCases = [...entries.keys()]
  const missing = config.references.filter((ref) => !entries.has(ref))
  if (missing.length)
    errors.push(
      "Unknown preview in this project's catalog or design patterns: " + missing.join(", "),
    )
  if (browsing) {
    const review = config.review
      ? (await import("./review.js")).createReview(root, config.review)
      : undefined
    active.signal.throwIfAborted()
    window.__flickBrowse = {
      errors,
      navigation: new Map(Array.from(entries, ([id, entry]) => [id, entry.link])),
      languages: Object.keys(languages),
      ...(review ? { review } : {}),
      select(id, locale) {
        const entry = entries.get(id)
        const dir = languages[locale]
        if (entry && dir) select(entry, locale, dir)
      },
    }
    publish({ state: "ready", id: "" })
    return
  }
  if (errors.length) throw new Error(errors.join("\n"))
  const id = params.get("case")
  if (id === null) {
    publish({ state: "ready", id: "" })
    return
  }
  const entry = entries.get(id)
  if (!entry) {
    const available = window.__flickCases.slice(0, 5).join(", ")
    throw new Error("Unknown case " + id + ". " + (errors.join("\n") || "Available: " + available))
  }
  select(entry, html.lang, html.dir === "rtl" ? "rtl" : "ltr")
}

void start().catch(fail)
