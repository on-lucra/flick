import type { CompositionContext } from "./composition.js"

// Sent to Chrome as source. Match visible frames around the same content,
// even when the renderer inserts a layout wrapper between two surfaces.
export function inspectSurfaces(ctx: CompositionContext) {
  const { box, style, contrast } = ctx
  const shells = "div,section,article,aside"
  const excluded =
    "dialog,fieldset,details,label,button,a[href],[popover],[contenteditable],[role=dialog],[role=alertdialog],[role=tablist],[role=button],[role=link],[role=menu],[role=listbox]"

  function passive(node: Element) {
    if (
      !node.matches(shells) ||
      node.matches(
        "[tabindex],[aria-label],[aria-labelledby],[onclick],[draggable=true],[role]:not([role=group],[role=presentation],[role=none])",
      )
    )
      return false
    const kind = ctx.role(node)
    if (kind !== "section" && kind !== "group" && kind !== "text") return false
    const css = style(node)
    return (
      (css.position === "static" || css.position === "relative") &&
      css.cursor !== "pointer" &&
      !/auto|scroll/.test(css.overflow) &&
      css.backgroundImage === "none"
    )
  }

  function frame(node: Element) {
    const css = style(node)
    // Ignore separators, transparent edges and painted edges that disappear
    // into the fill. Single-value shorthands mean all four edges agree.
    if (
      css.borderStyle === "solid" &&
      css.borderImageSource === "none" &&
      css.borderColor === css.borderTopColor &&
      css.borderWidth === css.borderTopWidth &&
      parseFloat(css.borderWidth) > 0 &&
      (contrast(node, css.borderColor) ?? 0) >= 1.1
    )
      return css.borderTop
    return undefined
  }

  function sameBounds(outer: Element, inner: Element) {
    const a = box(outer)
    const b = box(inner)
    const left = b.left - a.left
    const right = a.right - b.right
    const top = b.top - a.top
    const bottom = a.bottom - b.bottom
    // Control-sized boxes and clearly separate, off-center regions are
    // weak evidence even when they use the same border token.
    return (
      b.width >= 120 &&
      b.height >= 48 &&
      b.width >= a.width * 0.6 &&
      b.height >= a.height * 0.55 &&
      Math.min(left, right, top, bottom) >= 0 &&
      Math.max(left, right, top, bottom) <= 48 &&
      Math.abs(left - right) <= 4 &&
      Math.abs(top - bottom) <= 4
    )
  }

  for (const inner of ctx.nodes) {
    if (!inner.hasChildNodes() || !inner.matches(shells) || style(inner).borderTopStyle !== "solid")
      continue
    const edge = frame(inner)
    if (!edge || !passive(inner) || inner.closest(excluded)) continue
    if (!inner.childElementCount && !inner.textContent?.trim()) continue
    let outer = inner.parentElement
    while (outer && outer !== ctx.root && passive(outer)) {
      if (
        outer.childElementCount !== 1 ||
        Array.from(outer.childNodes).some(
          (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
        )
      )
        break
      const css = style(outer)
      if (css.borderStyle !== "none" || css.boxShadow !== "none") {
        if (ctx.visible(outer) && edge === frame(outer) && sameBounds(outer, inner))
          ctx.report(
            inner,
            "nested-surface",
            "Duplicate borders",
            "Keep one frame around this group.",
          )
        break
      }
      outer = outer.parentElement
    }
  }
}
