import type { CompositionContext } from "./composition.js"

/** Only the selector identifies the target. Comparisons use roles and
 * measurements, never text, user input, class names or generated IDs. */
export interface Pattern {
  parent: number
  context: string
  selector: string
  tokens: string[]
  spacing: number[]
  first: boolean
  last: boolean
}

// Read what the browser actually placed. CSS order, grid placement and RTL
// can all change the sequence without changing the source tree.
export function readPatterns(ctx: CompositionContext, selector: (node: Element) => string) {
  const { box, style, role, visible } = ctx
  const out: Pattern[] = []
  const parents = new Map<Element, number>()
  const variant =
    "[aria-selected=true],[aria-current]:not([aria-current=false]),[aria-expanded=true],[aria-invalid=true],[aria-busy=true],[aria-disabled=true],:disabled"
  function token(part: Element): string {
    const kind = role(part)
    // Transparently handle wrapper elements, retaining small subtrees as
    // one token. Different row contents should not collide just because
    // both rows use a div.
    if (kind === "group" && part.childElementCount <= 6) {
      const inside = Array.from(part.children).filter(visible).map(role)
      if (inside.length) return inside.sort().join("+")
    }
    if (kind === "text") {
      const css = style(part)
      if (parseFloat(css.fontWeight) >= 600) return "strong"
      if (
        part.parentElement &&
        parseFloat(css.fontSize) <= parseFloat(style(part.parentElement).fontSize) * 0.9
      )
        return "hint"
    }
    return kind
  }

  // A trailing control can wrap below the rest of a row at large text
  // sizes. Only flatten distinct flex lines with a common band of overlap.
  function wrappedRow(parts: Element[], direction: number) {
    parts.sort((a, b) => box(a).top - box(b).top)
    let line = 0
    let bottom = -Infinity
    let shared = -Infinity
    const lines = new Map<Element, number>()
    for (const part of parts) {
      const rect = box(part)
      if (rect.top >= bottom - 0.5) {
        line++
        shared = rect.bottom
      } else if (rect.top >= shared - 1) return false
      bottom = Math.max(bottom, rect.bottom)
      shared = Math.min(shared, rect.bottom)
      lines.set(part, line)
    }
    parts.sort(
      (a, b) =>
        (lines.get(a) ?? 0) - (lines.get(b) ?? 0) || direction * (box(a).left - box(b).left),
    )
    return true
  }

  for (const node of ctx.nodes) {
    const parent = node.parentElement
    const kind = role(node)
    if (
      !parent ||
      node.childElementCount > 12 ||
      (kind !== "item" && node.childElementCount < 2) ||
      !["group", "form", "section", "item", "action", "link"].includes(kind) ||
      node.closest(variant)
    )
      continue
    const css = style(node)
    if (css.writingMode !== "horizontal-tb") continue
    const parts = Array.from(node.children).filter(
      (child) => visible(child) && !["fixed", "absolute"].includes(style(child).position),
    )
    if (parts.length < 2 && (kind !== "item" || parent.childElementCount < 3)) continue

    let axis = "single"
    if (parts.length >= 2) {
      const rects = parts.map(box)
      const along = (start: "top" | "left", end: "bottom" | "right") =>
        Math.min(...rects.map((r) => r[end])) - Math.max(...rects.map((r) => r[start])) > 1
      const row = along("top", "bottom")
      const column = along("left", "right")
      const direction = css.direction === "rtl" ? -1 : 1
      if (row !== column) {
        axis = row ? "row" : "column"
        parts.sort((a, b) =>
          row ? direction * (box(a).left - box(b).left) : box(a).top - box(b).top,
        )
      } else if (
        !row &&
        css.display.includes("flex") &&
        css.flexDirection.startsWith("row") &&
        css.flexWrap !== "nowrap" &&
        wrappedRow(parts, direction)
      )
        axis = "row"
      else axis = "wrapped"
    }
    if (!parents.has(parent)) parents.set(parent, parents.size)
    const tokens = parts.length ? parts.map(token) : ["text"]
    const spacing = [
      css.paddingBlockStart,
      css.paddingBlockEnd,
      css.paddingInlineStart,
      css.paddingInlineEnd,
    ].map((v) => Math.round(parseFloat(v)))
    if ((axis === "row" || axis === "column") && /flex|grid/.test(css.display)) {
      const gap = axis === "row" ? css.columnGap : css.rowGap
      if (gap === "normal" || gap.endsWith("px")) spacing.push(Math.round(parseFloat(gap) || 0))
    }
    out.push({
      parent: parents.get(parent) ?? 0,
      context: [parent.localName, role(parent), node.localName, kind, axis].join("/"),
      selector: selector(node),
      first: !node.previousElementSibling,
      last: !node.nextElementSibling,
      tokens,
      spacing,
    })
  }
  return out
}
