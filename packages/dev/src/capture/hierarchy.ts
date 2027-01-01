import type { VisualCue } from "../types.js"
import type { CompositionContext } from "./composition.js"

// Review the current viewport. These are observable properties, not a gaze
// prediction or score. A large value can be exactly what this screen needs.
export function readHierarchy(ctx: CompositionContext, selector: (node: Element) => string) {
  const cues: VisualCue[] = []
  let largest: { node: Element; size: number; weight: number } | undefined
  let strongest: { node: Element; ratio: number } | undefined
  const title = "h1,h2,h3,h4,h5,h6,[role=heading]," + ctx.classes("Heading")
  for (const node of ctx.nodes) {
    const rect = ctx.box(node)
    if (rect.bottom <= 0 || rect.right <= 0 || rect.left >= innerWidth || rect.top >= innerHeight)
      continue
    if (ctx.role(node) === "action" && !node.matches(":disabled,[aria-disabled=true]")) {
      const ratio = ctx.contrast(node, true)
      if (ratio && ratio >= 1.5 && (!strongest || ratio > strongest.ratio))
        strongest = { node, ratio }
    }
    if (
      !(node instanceof HTMLElement) ||
      node.matches("input,textarea,select,option,[contenteditable=true]") ||
      !Array.from(node.childNodes).some(
        (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
      )
    )
      continue
    const css = ctx.style(node)
    const size = parseFloat(css.fontSize)
    const weight = parseFloat(css.fontWeight)
    if (
      size > 0 &&
      (!largest || size > largest.size || (size === largest.size && weight > largest.weight))
    )
      largest = { node, size, weight }
  }
  if (largest) {
    const { node, size } = largest
    const role = node.closest(title)
      ? "heading"
      : node.closest("data,output," + ctx.classes("Money", "Metric"))
        ? "value"
        : "text"
    cues.push({
      selector: selector(node),
      kind: "type",
      label: "Largest " + role,
      value: Math.round(size * 10) / 10 + "px",
      hint: "Should this draw attention first?",
    })
  }
  if (strongest) {
    cues.push({
      selector: selector(strongest.node),
      kind: "fill",
      label: "Fill contrast",
      value: Math.round(strongest.ratio * 10) / 10 + ":1",
      hint: "Does the strongest fill lead to the main action?",
    })
  }
  return cues
}
