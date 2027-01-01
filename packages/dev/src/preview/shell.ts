import type { PreviewGlyph } from "../types.js"
import { element, glyph as controlIcon } from "./shell-dom.js"
import { review } from "./shell-review.js"

const library = element("library")
const menu = element("menu")
const search = element<HTMLInputElement>("search")
const list = element("cases")
const title = element("title")
const size = element<HTMLSelectElement>("size")
const mode = element<HTMLSelectElement>("mode")
const locale = element<HTMLSelectElement>("locale")
const reset = element<HTMLButtonElement>("reset")
const open = element<HTMLAnchorElement>("open")
const board = element("board")
const frame = element<HTMLIFrameElement>("frame")
const error = element("error")
const status = element("status")
const narrow = matchMedia("(max-width: 800px)")
const params = new URL(location.href).searchParams
let current = params.get("case") ?? ""
let collapsed = params.get("sidebar") === "hide"
const folded = new Set<string>()
let started = performance.now()
let names: string[] = []
let browser: Window["__flickBrowse"]

for (const control of [size, mode]) {
  const value = params.get(control.id)
  if (value && Array.from(control.options).some((option) => option.value === value)) {
    control.value = value
  }
}

function setSidebar(show: boolean, focus = true) {
  if (show) review.dismiss()
  const modal = narrow.matches && show
  if (!narrow.matches) collapsed = !show
  document.body.toggleAttribute("data-collapsed", collapsed)
  library.toggleAttribute("data-open", modal)
  menu.setAttribute("aria-expanded", String(show))
  element("shade").hidden = !modal
  const main = board.parentElement
  if (main) main.inert = modal
  if (!focus) return
  if (show) {
    const active = list.querySelector<HTMLButtonElement>("details[open] > [aria-current]")
    const target = active ?? element("close")
    target.focus({ preventScroll: true })
    target.scrollIntoView({ block: "nearest" })
  } else menu.focus()
  syncUrl()
}

menu.onclick = () => setSidebar(true)
element("shade").onclick = element("close").onclick = () => setSidebar(false)
narrow.onchange = () => {
  const show = !narrow.matches && !collapsed
  const moveFocus = show
    ? document.activeElement === menu
    : library.contains(document.activeElement)
  setSidebar(show, moveFocus)
}
setSidebar(!narrow.matches && !collapsed, false)

function tint() {
  document.documentElement.style.colorScheme = mode.value === "system" ? "light dark" : mode.value
}
tint()

function viewport() {
  const w = board.clientWidth
  const h = board.clientHeight
  const [width = w, height = h] = size.value === "fit" ? [] : size.value.split("x").map(Number)
  const scale = Math.min(w / width, h / height, 1) || 1
  frame.width = String(width)
  frame.height = String(height)
  frame.style.transform = "translate(-50%, -50%) scale(" + scale + ")"
  element("dimensions").textContent =
    width + " × " + height + (scale < 1 ? " · " + Math.round(scale * 100) + "%" : "")
}

// Changing the iframe during observer delivery can invalidate a second
// ResizeObserver inside the app before the browser finishes the same frame.
new ResizeObserver(() => requestAnimationFrame(viewport)).observe(board)
viewport()

function frameOptions() {
  const options = new URLSearchParams({ mode: mode.value })
  const language = locale.value || params.get("locale")
  if (language) options.set("locale", language)
  for (const key of ["textScale", "motion"]) {
    const value = params.get(key)
    if (value) options.set(key, value)
  }
  return options
}

function syncUrl() {
  const options = frameOptions()
  const view = frame.contentWindow
  const query = "?browse=1&" + options
  if (view?.__flickBrowse && view.location.search !== query)
    view.history.replaceState(null, "", query)
  options.set("case", current)
  if (current) open.href = "/__flick/frame?" + options
  options.set("size", size.value)
  if (collapsed) options.set("sidebar", "hide")
  if (location.search !== "?" + options) history.replaceState(null, "", "?" + options)
}

size.onchange = () => {
  viewport()
  syncUrl()
}
mode.onchange = () => {
  tint()
  const html = frame.contentDocument?.documentElement
  if (html) html.dataset.flickMode = mode.value
  syncUrl()
}
locale.onchange = () => {
  if (current && names.includes(current)) select(current)
  else syncUrl()
}

function mark(state: "loading" | "ready" | "error", message?: string) {
  if (state === "ready") review.start(current, browser?.review)
  else review.clear()
  status.dataset.state = state
  status.textContent =
    state === "ready"
      ? "Loaded · " + Math.round(performance.now() - started) + " ms"
      : state === "error"
        ? "Error"
        : "Loading"
  frame.toggleAttribute("data-visible", state !== "error")
  frame.setAttribute("aria-busy", String(state === "loading"))
  error.hidden = state !== "error"
  error.textContent = message ?? ""
}

function humanize(value: string) {
  return value
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/[-_]+/g, " ")
    .replace(/^\p{Ll}/u, (first) => first.toLocaleUpperCase())
}

function split(name: string) {
  const slash = name.indexOf("/")
  const meta = browser?.navigation.get(name)
  return {
    group: meta?.group?.trim() || (slash < 0 ? "Cases" : humanize(name.slice(0, slash))),
    label: meta?.label?.trim() || humanize(name.slice(slash + 1)),
    glyph: meta?.glyph,
    tone: meta?.tone,
  }
}

// The shell stays outside the mounted preview. Draw only a case's own
// path data, preserving its optical correction without parsing markup.
function symbol(glyph: PreviewGlyph, tone?: string) {
  const ns = "http://www.w3.org/2000/svg"
  const svg = document.createElementNS(ns, "svg")
  svg.setAttribute("aria-hidden", "true")
  const [x, y] = glyph.shift ?? [0, 0]
  svg.setAttribute("viewBox", [-x, -y, 24, 24].join(" "))
  if (tone) svg.dataset.tone = tone
  const path = document.createElementNS(ns, "path")
  path.setAttribute("d", glyph.path)
  if (!glyph.stroke) {
    path.setAttribute("fill", "currentColor")
    path.setAttribute("fill-rule", "evenodd")
    path.setAttribute("stroke", "none")
  } else path.setAttribute("stroke-width", "2.4")
  svg.append(path)
  if (glyph.detail) {
    const detail = document.createElementNS(ns, "path")
    detail.setAttribute("d", glyph.detail)
    detail.setAttribute("fill", "white")
    detail.setAttribute("opacity", "0.6")
    detail.setAttribute("stroke", "none")
    svg.append(detail)
  }
  return svg
}

function buttons() {
  return Array.from(list.querySelectorAll<HTMLButtonElement>("details[open] > button"))
}

function select(name: string, dismiss = true) {
  if (!browser) return
  started = performance.now()
  current = name
  reset.disabled = false
  const { group, label } = split(name)
  const prefix = document.createElement("span")
  prefix.textContent = group
  const selected = document.createElement("strong")
  selected.textContent = label
  title.replaceChildren(prefix, controlIcon("chevron-right"), selected)
  title.title = frame.title = name
  document.title = name + " · Flick"
  syncUrl()
  for (const button of list.querySelectorAll("button")) {
    if (button.value === name) button.setAttribute("aria-current", "true")
    else button.removeAttribute("aria-current")
  }
  if (dismiss && library.hasAttribute("data-open")) setSidebar(false)
  mark("loading")
  browser.select(name, locale.value)
  element("source").textContent = frame.contentWindow?.__flickSource ?? ""
}

function filter() {
  const needle = search.value.trim().toLocaleLowerCase()
  const groups = new Map<string, HTMLDetailsElement>()
  for (const name of names) {
    const { group, label, glyph, tone } = split(name)
    if (
      needle &&
      ![name, group + " " + label].some((value) => value.toLocaleLowerCase().includes(needle))
    )
      continue
    let section = groups.get(group)
    if (!section) {
      const area = document.createElement("details")
      const heading = document.createElement("summary")
      heading.textContent = group
      heading.append(controlIcon("chevron-right"))
      area.open = !!needle || !folded.has(group)
      area.ontoggle = () => {
        if (needle || !area.isConnected) return
        if (area.open) folded.delete(group)
        else folded.add(group)
      }
      area.append(heading)
      section = area
      groups.set(group, area)
    }
    const button = document.createElement("button")
    button.type = "button"
    button.value = name
    const caption = document.createElement("span")
    caption.textContent = label
    if (glyph) button.append(symbol(glyph, tone))
    button.append(caption)
    button.title = name
    if (current === name) button.setAttribute("aria-current", "true")
    button.onclick = () => select(name)
    section.append(button)
  }
  list.replaceChildren(...groups.values())
  if (!groups.size) {
    const empty = document.createElement("p")
    empty.textContent = needle ? "No matches" : "No cases"
    list.append(empty)
  }
}

search.oninput = filter
reset.onclick = () => select(current)

function connect() {
  const view = frame.contentWindow
  if (!view) return
  const api = view.__flickBrowse
  const result = view.__flickReady
  if (api && api !== browser) {
    browser = api
    view.document.documentElement.dataset.flickMode = mode.value
    locale.replaceChildren(...api.languages.map((tag) => new Option(tag, tag)))
    locale.value = view.document.documentElement.lang
    for (const control of document.querySelectorAll<HTMLElement>("[data-languages]"))
      control.hidden = api.languages.length < 2
    // Put groups with a default view before secondary examples.
    names = (view.__flickCases ?? []).toSorted(
      (a, b) => Number(b.endsWith("/default")) - Number(a.endsWith("/default")),
    )
    filter()
    const { errors } = api
    const issues = element<HTMLDetailsElement>("issues")
    issues.hidden = !errors.length
    issues.open = !names.length
    element("issue-count").textContent =
      errors.length === 1 ? "1 load error" : errors.length + " load errors"
    element("issue-count").append(controlIcon("chevron-right"))
    element("messages").replaceChildren(
      ...errors.map((message) => {
        const li = document.createElement("li")
        li.textContent = message
        return li
      }),
    )
    const next = current || names[0]
    if (next && names.includes(next)) {
      select(next)
      list.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" })
    } else {
      reset.disabled = true
      open.removeAttribute("href")
      mark(
        "error",
        current && names.length
          ? "Unknown case " + current + ". Choose another."
          : errors.join("\n"),
      )
    }
  } else if (result?.state === "error") {
    mark("error", result.message)
  } else if (result?.id === current && current) {
    mark("ready")
  }
}

frame.onload = () => {
  frame.contentWindow?.addEventListener("pagehide", review.clear, { once: true })
  frame.contentWindow?.addEventListener("pointerdown", review.dismiss, true)
  frame.contentWindow?.addEventListener("keydown", (event) => {
    if (
      event.isComposing ||
      event.defaultPrevented ||
      event.altKey ||
      event.metaKey ||
      event.ctrlKey
    )
      return
    const target = frame.contentDocument?.activeElement
    if (target?.closest("input,textarea,select,[contenteditable]")) return
    if (event.shiftKey && event.key === "I") review.keydown(event)
  })
  frame.contentWindow?.addEventListener("flickchange", connect)
  connect()
}
frame.src = "/__flick/frame?browse=1&" + frameOptions()

function cycle(control: HTMLSelectElement) {
  control.selectedIndex = (control.selectedIndex + 1) % control.length
  control.dispatchEvent(new Event("change"))
}

document.addEventListener("keydown", (event) => {
  if (event.isComposing || event.altKey || event.metaKey || event.ctrlKey) return
  if (event.key === "Escape" && library.hasAttribute("data-open")) {
    setSidebar(false)
    return
  }
  if (event.target instanceof HTMLSelectElement) return
  if (event.shiftKey && event.key === "B" && event.target !== search) {
    event.preventDefault()
    setSidebar(!library.checkVisibility())
    return
  }
  if (event.target === search) {
    if (event.key === "Enter") {
      // Focus moves to the menu on mobile. Don't activate it a second time.
      event.preventDefault()
      buttons()[0]?.click()
    }
    if (event.key === "ArrowDown") {
      event.preventDefault()
      buttons()[0]?.focus()
    }
    return
  }
  if (review.keydown(event)) return
  if (event.key === "/") {
    event.preventDefault()
    if (narrow.matches || collapsed) setSidebar(true)
    search.focus()
    search.select()
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    const items = buttons()
    if (!items.length) return
    event.preventDefault()
    const focused = items.findIndex((button) => button === event.target)
    const i = focused < 0 ? items.findIndex((button) => button.value === current) : focused
    const delta = event.key === "ArrowUp" ? -1 : 1
    const button = items[(i + delta + items.length) % items.length]
    if (button) {
      select(button.value, false)
      if (library.checkVisibility()) button.focus()
    }
  } else if (event.shiftKey) {
    if (event.key === "R") reset.click()
    if (event.key === "V") cycle(size)
    if (event.key === "M") cycle(mode)
    if (event.key === "L" && locale.length > 1) cycle(locale)
  }
})
