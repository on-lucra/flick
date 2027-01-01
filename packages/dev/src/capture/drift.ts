import type { CompositionContext } from "./composition.js"

// Serialized into the preview. Only compare adjacent, single-line runs, in
// either reading direction. Wrappers around a glyph or its caption are common.
export function inspectDrift(ctx: CompositionContext) {
  const control = "button,a[href],[role=button],[role=tab],[role=link],label"
  const range = ctx.root.ownerDocument.createRange()
  function content(
    start: ChildNode | null,
    side: "previousSibling" | "nextSibling" = "nextSibling",
  ) {
    for (let item = start; item; item = item[side]) {
      if (item instanceof Element || (item instanceof Text && item.data.trim())) return item
    }
  }

  function run(node: Element | Text | undefined): Text | undefined {
    for (let depth = 0; node instanceof Element && depth < 3; depth++) {
      if (node instanceof SVGElement || !ctx.visible(node)) return
      const child = content(node.firstChild)
      if (!child || content(child.nextSibling)) return
      node = child
    }
    if (node instanceof Text) return node
  }

  function check(mark: Element, text: Text | undefined, count = false, other?: Text) {
    const title = text?.parentElement
    if (!text || !title || !ctx.visible(title) || title.closest(control) !== mark.closest(control))
      return
    const size = parseFloat(ctx.style(title).fontSize)
    const box = ctx.box(mark)
    if (!(size > 0 && box.width > 0 && box.height > 0)) return
    // Large illustrations and tiny marks on required fields need their own alignment.
    if (
      !count &&
      (box.height < Math.min(16, 0.8 * size) || Math.max(box.width, box.height) > 1.8 * size)
    )
      return
    // Ignore collapsed whitespace when deciding whether a number is attached.
    range.setStart(text, text.length - text.data.trimStart().length)
    range.setEnd(text, text.data.trimEnd().length)
    const rects = range.getClientRects()
    const line = rects[0]
    if (!line || rects.length !== 1 || !line.width) return
    const gap = Math.max(line.left - box.right, box.left - line.right)
    if (gap < -1 || gap > 1.5 * size || line.bottom <= box.top || box.bottom <= line.top) return
    // Leave attached superscripts, units and footnote references alone.
    if (count && ((gap < 1 && mark.matches("sup")) || !/\p{L}{2}/u.test(text.data))) return
    const center = ctx.ink(title, "y")
    const actual = ctx.ink(mark, "y")
    if (center === undefined || actual === undefined) return
    let shift = actual - center
    if (other?.parentElement && other.parentElement !== title) {
      // A glyph between two words belongs to the whole line. A word with
      // only short letters or descenders can move one ink center a long way.
      const neighbor = ctx.ink(other.parentElement, "y")
      if (neighbor !== undefined && neighbor >= box.top && neighbor <= box.bottom) {
        const opposite = actual - neighbor
        if (shift * opposite <= 0) return
        if (Math.abs(opposite) < Math.abs(shift)) shift = opposite
      }
    }
    // Small counts can legitimately sit lower on a shared baseline.
    if (count && shift >= 0) return
    if (!Number.isFinite(shift) || Math.abs(shift) <= Math.max(3, size * 0.18)) return
    const delta = Math.round(Math.abs(shift) * 10) / 10
    ctx.report(
      mark,
      "optical-drift",
      (count ? "Count" : "Icon") + " sits " + delta + "px too " + (shift < 0 ? "high" : "low"),
      count ? "Center it beside the heading." : "Align it with the visible text.",
    )
  }

  for (const node of ctx.nodes) {
    if (node instanceof SVGSVGElement) {
      let slot: Element = node
      for (let depth = 0; depth < 3; depth++) {
        if (["absolute", "fixed"].includes(ctx.style(slot).position)) break
        const before = content(slot.previousSibling, "previousSibling")
        const after = content(slot.nextSibling)
        if (before || after) {
          const next = run(after)
          const prior = run(before)
          check(node, next ?? prior, false, next && prior)
          break
        }
        const parent = slot.parentElement
        if (!parent || parent === ctx.root || parent.matches(control + ",sup,sub")) break
        slot = parent
      }
    } else if (ctx.role(node) === "heading") {
      for (const count of [node.lastElementChild, node.nextElementSibling]) {
        if (
          !count ||
          count.childElementCount ||
          !/^\p{Nd}{1,6}\+?$/u.test(count.textContent?.trim() ?? "")
        )
          continue
        if (
          !ctx.visible(count) ||
          count.matches("sub") ||
          ["absolute", "fixed"].includes(ctx.style(count).position)
        )
          continue
        check(count, run(content(count.previousSibling, "previousSibling")), true)
      }
    }
  }
}
