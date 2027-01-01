// One canvas per inspection. Explicit rules and automatic checks share the
// same browser metrics and abstain when we cannot recover the ink box.
export function inkReader(doc: Document) {
  let context: CanvasRenderingContext2D | null | undefined
  // Use the glyph's own coordinates, including a shifted viewBox. For type,
  // measure the actual run in its font and direction, never a Latin stand-in.
  function ink(node: Element, axis: "x" | "y") {
    if (node instanceof SVGGraphicsElement) {
      const matrix = node.getScreenCTM()
      if (!matrix) return
      let box
      try {
        box = node.getBBox()
      } catch {
        // An SVG resource without a computed shape has no usable ink bounds.
        return
      }
      if (!box.width && !box.height) return
      // getScreenCTM can expose SVGMatrix without DOMMatrix.transformPoint.
      const x = box.x + box.width / 2
      const y = box.y + box.height / 2
      return axis === "x"
        ? matrix.a * x + matrix.c * y + matrix.e
        : matrix.b * x + matrix.d * y + matrix.f
    }
    const runs = Array.from(node.childNodes).filter(
      (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
    )
    const run = runs[0]
    if (!run?.textContent || runs.length !== 1) return
    const range = doc.createRange()
    range.selectNodeContents(run)
    const boxes = range.getClientRects()
    const box = boxes[0]
    if (!box || boxes.length !== 1 || !box.width || !box.height) return
    const css = getComputedStyle(node)
    if (css.writingMode !== "horizontal-tb" || css.textTransform !== "none") return
    if (context === undefined) context = doc.createElement("canvas").getContext("2d")
    if (!context) return
    context.font =
      css.font || [css.fontStyle, css.fontWeight, css.fontSize, css.fontFamily].join(" ")
    context.textAlign = "left"
    context.direction = css.direction === "rtl" ? "rtl" : "ltr"
    context.letterSpacing = css.letterSpacing === "normal" ? "0px" : css.letterSpacing
    context.wordSpacing = css.wordSpacing === "normal" ? "0px" : css.wordSpacing
    let m = context.measureText(run.textContent)
    if (Math.abs(m.width - box.width) > 1 && css.whiteSpaceCollapse === "collapse") {
      // Inline text next to an icon can lose leading spaces in a flex item.
      const collapsed = run.textContent.replace(/[ \t\n\r\f]+/g, " ")
      for (const text of [
        collapsed,
        collapsed.trimStart(),
        collapsed.trimEnd(),
        collapsed.trim(),
      ]) {
        if (!text) continue
        m = context.measureText(text)
        if (Math.abs(m.width - box.width) <= 1) break
      }
    }
    const { fontBoundingBoxAscent: up, fontBoundingBoxDescent: down } = m
    // A transform, unsupported font feature or whitespace collapsing can make
    // canvas metrics disagree with layout. Do not guess a baseline in that case.
    if (
      !Number.isFinite(up + down) ||
      Math.abs(m.width - box.width) > 1 ||
      Math.abs(up + down - box.height) > 1
    )
      return
    if (axis === "x") return box.left + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2
    const baseline = box.top + (box.height + up - down) / 2
    return baseline + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2
  }

  return ink
}
