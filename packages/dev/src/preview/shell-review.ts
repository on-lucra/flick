import type { Diagnostic, VisualCue } from "../types.js"
import type { LiveReport, LiveReview } from "./review.js"
import { element, glyph } from "./shell-dom.js"

const trigger = element<HTMLButtonElement>("review-toggle")
const count = element("review-count")
const panel = element("review")
const title = element("review-title")
const note = element("review-note")
const findings = element("findings")
const guide = element<HTMLDetailsElement>("guide")
const critique = element("critique")
const recheck = element<HTMLButtonElement>("recheck")
const marks = document.querySelectorAll<SVGUseElement>(".review-mark use")
const states = {
  clear: "check-circle",
  error: "alert-circle",
  warning: "alert-triangle",
  partial: "info-circle",
  pending: "eye",
}
const symbols: Record<string, string> = {
  "optical-drift": "focus",
  "design-align": "align-left",
  "label-proximity": "ruler",
  "inconsistent-spacing": "ruler",
  "inconsistent-order": "arrow-up-down",
  "nested-surface": "layers",
  "oversized-heading": "type",
  "inverted-hierarchy": "type",
  "competing-actions": "mouse-pointer-click",
}
let active: LiveReview | undefined
let unwatch: (() => void) | undefined
let latest: LiveReport | undefined
let rendered = ""
let version = 0

function dismiss() {
  if (panel.matches(":popover-open")) panel.hidePopover()
}

function closeReview() {
  dismiss()
  trigger.focus({ preventScroll: true })
}

function clear() {
  version++
  dismiss()
  unwatch?.()
  unwatch = undefined
  active = undefined
  latest = undefined
  rendered = ""
  trigger.hidden = true
  guide.open = false
  findings.replaceChildren()
  findings.hidden = true
  critique.hidden = true
  critique.replaceChildren()
  group("guide", [])
  group("skipped", [])
}

function group(id: string, lines: readonly string[]) {
  const container = element(id)
  container.hidden = lines.length === 0
  container.querySelector("ul")?.replaceChildren(
    ...lines.map((text) => {
      const item = document.createElement("li")
      item.textContent = text
      return item
    }),
  )
}

function summary(state: keyof typeof states, label: string, detail = "") {
  if (trigger.dataset.state !== state) {
    trigger.dataset.state = panel.dataset.state = state
    for (const mark of marks) mark.setAttribute("href", "/__flick/relative.svg#" + states[state])
  }
  if (title.textContent !== label) {
    trigger.setAttribute("aria-label", "Live review · " + label)
    count.textContent = state === "clear" ? "Live review" : label
    title.textContent = label
  }
  note.hidden = !detail
  if (note.textContent !== detail) note.textContent = detail
}

function reviewItem(issue: Diagnostic | VisualCue) {
  const row = document.createElement("li")
  const target = document.createElement(issue.selector ? "button" : "div")
  target.className = "review-item"
  const message = document.createElement("strong")
  const detail = document.createElement("span")
  const problem = "severity" in issue
  if (problem) {
    target.dataset.severity = issue.severity
    target.append(glyph(symbols[issue.rule] ?? "alert-circle"))
    message.textContent = issue.message
    detail.textContent = issue.hint
  } else {
    target.append(glyph(issue.kind === "type" ? "type" : "mouse-pointer-click"))
    message.textContent = issue.label
    detail.textContent = issue.value
  }
  target.append(message, detail)
  if (target instanceof HTMLButtonElement) {
    target.type = "button"
    target.append(glyph("chevron-right"))
    target.title = problem ? issue.rule + " · " + issue.selector : issue.hint
    const description = problem
      ? [issue.severity === "error" ? "Error" : "Warning", issue.message, issue.hint]
      : [issue.label + " " + issue.value, issue.hint]
    target.setAttribute(
      "aria-label",
      "Locate. " + description.map((s) => (/[.!?]$/u.test(s) ? s : s + ".")).join(" "),
    )
    target.onclick = () => {
      closeReview()
      active?.locate(issue.selector)
    }
  }
  row.append(target)
  return row
}

function show(report: LiveReport) {
  latest = report
  recheck.removeAttribute("aria-busy")
  const { diagnostics, skipped, error } = report
  const n = diagnostics.length
  if (error) summary("error", "Review failed", error)
  else if (n) {
    const severity = diagnostics.some((d) => d.severity === "error") ? "error" : "warning"
    summary(severity, n === 1 ? "1 issue" : n + " issues")
  } else if (skipped.length) summary("partial", "Partial review")
  else summary("clear", "All clear")
  if (panel.matches(":popover-open")) details(report)
}

// Only build the list while open. Repeated measurements must not interrupt a click.
function details(report: LiveReport) {
  const key = JSON.stringify(report)
  if (key === rendered) return
  rendered = key
  const focused = document.activeElement
  const selected =
    focused instanceof HTMLButtonElement && focused.matches("button.review-item")
      ? focused.title
      : undefined
  const notes = report.guidance ?? []
  group("guide", notes)
  element("note-count").textContent = String(notes.length)
  group("skipped", report.skipped)
  findings.hidden = report.diagnostics.length === 0
  findings.replaceChildren(...report.diagnostics.map(reviewItem))
  critique.hidden = !report.critique?.length
  critique.replaceChildren(...(report.critique ?? []).map(reviewItem))
  // A live update must not send a keyboard user back to the start of the page.
  if (selected) {
    const next =
      Array.from(panel.querySelectorAll<HTMLButtonElement>("button.review-item")).find(
        (b) => b.title === selected,
      ) ?? panel
    next.focus({ preventScroll: true })
  }
}

function start(id: string, api?: LiveReview) {
  clear()
  const mounted = version
  active = api
  trigger.hidden = false
  recheck.removeAttribute("aria-busy")
  recheck.disabled = !api
  if (!api) {
    summary("partial", "Not checked", "Live review is unavailable for this preview.")
    return
  }
  summary("pending", "Checking…")
  unwatch = api.watch((result) => {
    if (version === mounted && id === result.id) show(result)
  })
}

recheck.onclick = () => {
  if (!active) return
  recheck.setAttribute("aria-busy", "true")
  active.refresh()
}

panel.addEventListener("beforetoggle", (event) => {
  trigger.setAttribute("aria-expanded", String(event.newState === "open"))
  if (event.newState === "open" && latest) details(latest)
})

panel.addEventListener("toggle", () => {
  if (!panel.matches(":popover-open")) return
  panel.focus({ preventScroll: true })
  const body = panel.querySelector(".review-body")
  if (body) body.scrollTop = 0
})

function keydown(event: KeyboardEvent) {
  if (event.shiftKey && event.key === "I" && !trigger.hidden) {
    event.preventDefault()
    if (!event.repeat) trigger.click()
    return true
  }
  if (!panel.contains(document.activeElement)) return false
  if (event.key === "Escape") {
    event.preventDefault()
    closeReview()
  } else if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    const items = Array.from(
      panel.querySelectorAll<HTMLElement>("button.review-item, #guide:not([hidden]) summary"),
    )
    if (items.length) {
      event.preventDefault()
      const index = items.findIndex((item) => item === document.activeElement)
      const next = event.key === "ArrowDown" ? index + 1 : (index < 0 ? 0 : index) - 1
      items[(next + items.length) % items.length]?.focus()
    }
  }
  return true
}

export const review = { clear, dismiss, start, keydown }
