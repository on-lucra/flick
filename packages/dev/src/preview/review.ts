import { inspectDom, type Hooks } from "../capture/dom.js"
import { inspectors } from "../capture/inspectors.js"
import { forCase, renderedDiagnostics } from "../report.js"
import type { Diagnostic, Project, VisualCue } from "../types.js"

export type ReviewConfig = Pick<Project, "design" | "copy" | "rules" | "exceptions"> & {
  hooks: Hooks
}
export type LiveReport = {
  id: string
  diagnostics: Diagnostic[]
  critique?: readonly VisualCue[]
  guidance?: string[]
  skipped: string[]
  error?: string
}
export interface LiveReview {
  watch(listener: (report: LiveReport) => void): () => void
  refresh(): void
  locate(selector?: string): void
}

// Highlight the actual node without mutating it, interfering with focus or
// changing its measurements. Keep the transient overlay outside the app.
function marker(root: HTMLElement, selector: string) {
  const target = document.querySelector(selector)
  if (!target || !root.contains(target)) return
  target.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" })
  const box = document.createElement("div")
  box.dataset.flickMarker = ""
  box.setAttribute("aria-hidden", "true")
  box.style.cssText =
    "position:fixed;pointer-events:none;box-sizing:border-box;z-index:2147483647;border-radius:6px;outline:2px solid #ff713d;outline-offset:3px;box-shadow:0 0 0 6px #ff713d22"
  function position() {
    if (!target?.isConnected) return remove()
    const rect = target.getBoundingClientRect()
    Object.assign(box.style, {
      left: rect.left + "px",
      top: rect.top + "px",
      width: rect.width + "px",
      height: rect.height + "px",
    })
  }
  const stop = new AbortController()
  const timer = window.setTimeout(remove, 2500)
  function remove() {
    clearTimeout(timer)
    stop.abort()
    box.remove()
  }
  document.body.append(box)
  addEventListener("scroll", position, { signal: stop.signal, capture: true, passive: true })
  addEventListener("resize", position, { signal: stop.signal })
  position()
  return remove
}

/** Observe the already-mounted state. No snapshots, server roundtrips or remounts. */
export function createReview(root: HTMLElement, config: ReviewConfig): LiveReview {
  const listeners = new Set<(report: LiveReport) => void>()
  let timer: number | undefined
  let remove: (() => void) | undefined
  let cancel: (() => void) | undefined
  let editing: Element | null = null
  // Opening the report blurs a field. Keep the observed timing issue until
  // the next edit, reset or removal, without retaining input values.
  const early = new Set<Element>()
  function errorVisible(field: Element) {
    if (field.getAttribute("aria-invalid") === "true") return true
    const ref = field.getAttribute("aria-errormessage")
    const outlet = ref ? document.getElementById(ref) : null
    return (
      !!outlet?.textContent?.trim() &&
      outlet.checkVisibility({ opacityProperty: true, visibilityProperty: true })
    )
  }
  function refresh() {
    clearTimeout(timer)
    const status = window.__flickReady
    if (!listeners.size || status?.state !== "ready" || !status.id) return
    const id = status.id
    let report: LiveReport
    try {
      const { guidance, checks, ignored } = forCase(config, id)
      const evidence = inspectDom(root, config.hooks, inspectors, checks, ignored, true)
      if (editing && editing === document.activeElement && errorVisible(editing)) early.add(editing)
      if (early.size) {
        const nodes = root.querySelectorAll("*")
        for (const field of early) {
          if (!root.contains(field) || !errorVisible(field)) {
            early.delete(field)
            continue
          }
          const index = Array.prototype.indexOf.call(nodes, field)
          const selector = evidence.controls.find((c) => c.index === index)?.selector
          if (selector)
            evidence.findings.push({
              selector,
              rule: "early-validation",
              severity: "warning",
              message: "An error appeared while typing.",
              hint: "Clear stale feedback on input. Validate on blur or submit.",
            })
        }
      }
      const skipped = evidence.skipped
      if (!evidence.count || !root.getClientRects().length) skipped.push("No visible screen.")
      report = {
        id,
        guidance,
        skipped,
        critique: evidence.composition.critique,
        diagnostics: renderedDiagnostics(config, id, evidence),
      }
    } catch (e) {
      report = {
        id,
        diagnostics: [],
        skipped: [],
        error: e instanceof Error ? e.message : "Could not inspect this state.",
      }
    }
    for (const callback of listeners) callback(report)
  }
  function schedule() {
    clearTimeout(timer)
    timer = window.setTimeout(refresh, 180)
  }
  function observe() {
    const stop = new AbortController()
    const options = { signal: stop.signal, capture: true }
    function input(e: Event) {
      if (
        e.target instanceof HTMLElement &&
        e.target.matches(
          "input,textarea,[role=textbox],[contenteditable]:not([contenteditable=false])",
        )
      ) {
        early.delete(e.target)
        editing = e.target
        schedule()
      }
    }
    function finished(event: Event) {
      if (event.type === "reset") early.clear()
      editing = null
      schedule()
    }
    root.addEventListener("input", input, options)
    for (const event of ["focusout", "submit", "reset"])
      root.addEventListener(event, finished, options)
    for (const event of ["change", "focusin", "transitionend", "animationend", "load"])
      root.addEventListener(event, schedule, options)
    addEventListener("resize", schedule, options)
    addEventListener("scroll", schedule, { ...options, passive: true })
    document.fonts.addEventListener("loadingdone", schedule, options)
    const observer = new MutationObserver(schedule)
    observer.observe(root, {
      childList: true,
      subtree: true,
      characterData: true,
      attributes: true,
    })
    observer.observe(document.documentElement, { attributes: true })
    observer.observe(document.head, { childList: true, subtree: true, characterData: true })
    const bounds = new ResizeObserver(schedule)
    bounds.observe(root)
    return () => {
      clearTimeout(timer)
      stop.abort()
      observer.disconnect()
      bounds.disconnect()
      editing = null
      early.clear()
      remove?.()
    }
  }
  return {
    watch(listener) {
      if (!listeners.size) cancel = observe()
      listeners.add(listener)
      refresh()
      return () => {
        listeners.delete(listener)
        if (!listeners.size) cancel?.()
      }
    },
    refresh,
    locate(selector) {
      remove?.()
      remove = selector ? marker(root, selector) : undefined
    },
  }
}
