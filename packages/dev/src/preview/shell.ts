function element<T extends HTMLElement = HTMLElement>(id: string) {
  const node = document.querySelector<T>("#" + id)
  if (!node) throw new Error("Missing preview control: " + id)
  return node
}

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
let started = performance.now()
let names: string[] = []
let browser: Window["__flickBrowse"]

for (const control of [size, mode]) {
  const value = params.get(control.id)
  if (value && Array.from(control.options).some((option) => option.value === value)) {
    control.value = value
  }
}

function drawer(show: boolean) {
  if (!show && !library.hasAttribute("data-open")) return
  const active = narrow.matches && show
  library.toggleAttribute("data-open", active)
  menu.setAttribute("aria-expanded", String(active))
  element("shade").hidden = !active
  const main = board.parentElement
  if (main) main.inert = active
  if (active) search.focus()
  else if (narrow.matches) menu.focus()
}

menu.onclick = () => drawer(true)
element("shade").onclick = element("close").onclick = () => drawer(false)
narrow.onchange = () => drawer(false)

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

new ResizeObserver(viewport).observe(board)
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
  if (location.search !== "?" + options) history.replaceState(null, "", "?" + options)
}

size.onchange = () => {
  viewport()
  syncUrl()
}
mode.onchange = () => {
  const html = frame.contentDocument?.documentElement
  if (html) html.dataset.flickMode = mode.value
  syncUrl()
}
locale.onchange = () => {
  if (current && names.includes(current)) select(current)
  else syncUrl()
}

function mark(state: "loading" | "ready" | "error", message?: string) {
  status.dataset.state = state
  status.textContent =
    state === "ready"
      ? "Ready · " + Math.round(performance.now() - started) + " ms"
      : state === "error"
        ? "Error"
        : "Loading"
  frame.toggleAttribute("data-visible", state !== "error")
  frame.setAttribute("aria-busy", String(state === "loading"))
  error.hidden = state !== "error"
  error.textContent = message ?? ""
}

function split(name: string) {
  const slash = name.indexOf("/")
  return { group: name.slice(0, slash), label: name.slice(slash + 1) }
}

function buttons() {
  return Array.from(list.querySelectorAll("button"))
}

function select(name: string) {
  if (!browser) return
  started = performance.now()
  current = name
  reset.disabled = false
  const { group, label } = split(name)
  const prefix = document.createElement("span")
  prefix.textContent = group
  title.replaceChildren(prefix, label)
  title.title = frame.title = name
  document.title = name + " · Flick"
  syncUrl()
  for (const button of buttons()) {
    if (button.value === name) button.setAttribute("aria-current", "true")
    else button.removeAttribute("aria-current")
  }
  if (library.hasAttribute("data-open")) drawer(false)
  mark("loading")
  browser.select(name, locale.value)
  element("source").textContent = frame.contentWindow?.__flickSource ?? ""
}

function filter() {
  const needle = search.value.trim().toLocaleLowerCase()
  const groups = new Map<string, HTMLElement>()
  for (const name of names) {
    if (!name.toLocaleLowerCase().includes(needle)) continue
    const { group, label } = split(name)
    let section = groups.get(group)
    if (!section) {
      section = document.createElement("section")
      const heading = document.createElement("h3")
      heading.textContent = group
      section.append(heading)
      groups.set(group, section)
    }
    const button = document.createElement("button")
    button.type = "button"
    button.value = name
    button.textContent = label
    button.title = name
    if (current === name) button.setAttribute("aria-current", "true")
    button.onclick = () => select(name)
    section.append(button)
  }
  list.replaceChildren(...groups.values())
  if (!groups.size) list.textContent = needle ? "No matches" : "No cases"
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
    element("issue-count").textContent = errors.length === 1 ? "1 issue" : errors.length + " issues"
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
  frame.contentWindow?.addEventListener("flickchange", connect)
  connect()
}
frame.src = "/__flick/frame?browse=1&" + frameOptions()

function cycle(control: HTMLSelectElement) {
  control.selectedIndex = (control.selectedIndex + 1) % control.length
  control.dispatchEvent(new Event("change"))
}

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.metaKey || event.ctrlKey) return
  if (event.key === "Escape" && library.hasAttribute("data-open")) {
    drawer(false)
    return
  }
  if (event.target === search) {
    if (event.key === "Enter") buttons()[0]?.click()
    if (event.key === "ArrowDown") {
      event.preventDefault()
      buttons()[0]?.focus()
    }
    return
  }
  if (event.target instanceof HTMLSelectElement) return
  if (event.key === "/") {
    event.preventDefault()
    if (narrow.matches) drawer(true)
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
    button?.click()
    button?.focus()
  } else if (event.shiftKey) {
    if (event.key === "R") reset.click()
    if (event.key === "V") cycle(size)
    if (event.key === "M") cycle(mode)
    if (event.key === "L" && locale.length > 1) cycle(locale)
  }
})
