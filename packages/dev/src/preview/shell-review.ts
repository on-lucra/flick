import type { Diagnostic } from "../types.js"
import type { LiveReport, LiveReview } from "./review.js"
import { element } from "./shell-dom.js"

const trigger = element<HTMLButtonElement>("review-toggle")
const count = element("review-count")
const panel = element("review")
const note = element("review-note")
const findings = element("findings")
const recheck = element<HTMLButtonElement>("recheck")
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
  findings.replaceChildren()
  findings.hidden = true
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

function summary(state: string, label: string, detail?: string) {
  if (trigger.dataset.state !== state) trigger.dataset.state = state
  if (count.textContent !== label) {
    trigger.setAttribute("aria-label", "Live review · " + label)
    count.textContent = label
  }
  note.hidden = !detail
  if (note.textContent !== (detail ?? "")) note.textContent = detail ?? ""
}

function finding(issue: Diagnostic) {
  const row = document.createElement("li")
  const target = document.createElement(issue.selector ? "button" : "div")
  target.className = "finding"
  target.dataset.severity = issue.severity
  const message = document.createElement("strong")
  message.textContent = issue.message
  const hint = document.createElement("span")
  hint.textContent = issue.hint
  target.append(message, hint)
  const severity = issue.severity === "error" ? "Error" : "Warning"
  if (target instanceof HTMLButtonElement) {
    target.type = "button"
    target.setAttribute(
      "aria-label",
      severity + ". " + issue.message + " " + issue.hint + " Locate.",
    )
    target.title = [issue.rule, issue.selector].join(" · ")
    target.onclick = () => {
      closeReview()
      active?.locate(issue.selector)
    }
  } else target.title = severity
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
    summary(severity, n === 1 ? "1 finding" : n + " findings")
  } else if (skipped.length)
    summary("partial", "Partial review", "No findings in the parts checked.")
  else summary("clear", "No findings", "No findings.")
  if (panel.matches(":popover-open")) details(report)
}

// Only build the list while open. Repeated measurements must not interrupt a click.
function details(report: LiveReport) {
  const key = JSON.stringify(report)
  if (key === rendered) return
  rendered = key
  const focused = document.activeElement
  const selected =
    focused instanceof HTMLButtonElement && findings.contains(focused) ? focused.title : undefined
  group("guide", report.guidance ?? [])
  group("skipped", report.skipped)
  findings.hidden = report.diagnostics.length === 0
  findings.replaceChildren(...report.diagnostics.map(finding))
  // A live update must not send a keyboard user back to the start of the page.
  if (selected) {
    const next =
      Array.from(findings.querySelectorAll("button")).find((b) => b.title === selected) ?? recheck
    next.focus()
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
  summary("pending", "Checking", "Checking this view…")
  unwatch = api.watch((result) => {
    if (version === mounted && id === result.id) show(result)
  })
}

recheck.onclick = () => {
  if (!active) return
  count.textContent = "Checking"
  recheck.setAttribute("aria-busy", "true")
  active.refresh()
}

panel.addEventListener("beforetoggle", (event) => {
  trigger.setAttribute("aria-expanded", String(event.newState === "open"))
  if (event.newState === "open" && latest) details(latest)
})

panel.addEventListener("toggle", () => {
  if (!panel.matches(":popover-open")) return
  const first =
    findings.querySelector("button") ?? panel.querySelector<HTMLButtonElement>("button:enabled")
  first?.focus({ preventScroll: true })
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
    const items = Array.from(findings.querySelectorAll("button"))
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
