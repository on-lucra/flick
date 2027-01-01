import type { DesignRule } from "../design-rules.js"
import type { Finding } from "./dom.js"

// Shared by the workbench and Chrome's private pipe. Keep all runtime helpers inside.
export function inspectDesign(
  root: HTMLElement,
  selector: (node: Element) => string,
  rules: readonly DesignRule[],
  ignored: readonly { file: string; rule: string }[] = [],
) {
  const findings: Finding[] = []
  const skipped = new Set<string>()
  const doc = root.ownerDocument
  let context: CanvasRenderingContext2D | null | undefined
  const pixels = (n: number) => Math.round(n * 100) / 100 + "px"

  type Item = { node: Element; box: DOMRect }
  // Group by overlap on the cross axis before measuring neighbors. Sorting
  // all items by x alone would interleave separate rows of a wrapped toolbar.
  function lines(items: Item[], axis: "x" | "y") {
    const end = axis === "x" ? "right" : "bottom"
    const result: Item[][] = []
    let line: Item[] = []
    let edge = -Infinity
    for (const item of items.sort((a, b) => a.box[axis] - b.box[axis])) {
      if (item.box[axis] >= edge) {
        line = []
        result.push(line)
      }
      edge = Math.max(edge, item.box[end])
      line.push(item)
    }
    return result
  }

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
    const m = context.measureText(run.textContent)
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

  function visible(node: Element) {
    return node.checkVisibility({ visibilityProperty: true, opacityProperty: true })
  }
  function groupsFor(query: string) {
    return Array.from(root.querySelectorAll(query)).filter(
      (node) =>
        visible(node) ||
        (getComputedStyle(node).display === "contents" &&
          Array.from(node.querySelectorAll("*")).some(visible)),
    )
  }

  let count = 0
  for (const rule of rules) {
    const id = "design-" + rule.kind
    if (ignored.some((item) => item.file === window.__flickSource && item.rule === id)) continue
    count++
    const skip = (reason: string) => skipped.add(id + " · " + rule.selector + " · " + reason)
    function report(node: Element, message: string, hint: string) {
      findings.push({
        selector: selector(node),
        rule: id,
        message,
        hint: rule.hint ?? hint,
        severity: "warning",
      })
    }

    try {
      const groups = rule.within ? groupsFor(rule.within) : [root]
      if (!groups.length) {
        if (rule.kind === "require")
          report(
            root,
            "Missing group " + rule.within + ".",
            "Show the required group in this state.",
          )
        else skip("No visible group matching " + rule.within + ".")
        continue
      }
      for (const group of groups) {
        const nodes = Array.from(group.querySelectorAll(rule.selector)).filter(visible)
        if (rule.kind === "require" || rule.kind === "avoid") {
          const target = nodes.find((node) => {
            const box = node.getBoundingClientRect()
            return box.width > 0 && box.height > 0
          })
          if (rule.kind === "require" && !target)
            report(
              group,
              "Missing " + rule.selector + ".",
              "Show the required element in this group.",
            )
          if (rule.kind === "avoid" && target)
            report(
              target,
              "Unexpected " + rule.selector + ".",
              "Remove this extra element from the group.",
            )
          continue
        }
        function check(
          node: Element,
          label: string,
          value: number,
          bounds: { min?: number; max?: number },
          unit: (n: number) => string = pixels,
        ) {
          const { min, max } = bounds
          const expected =
            min !== undefined && value < min
              ? "at least " + unit(min)
              : max !== undefined && value > max
                ? "at most " + unit(max)
                : undefined
          if (expected) report(node, label + " is " + unit(value) + ".", "Use " + expected + ".")
        }
        if (rule.kind === "font-size") {
          const base = parseFloat(getComputedStyle(doc.documentElement).fontSize)
          if (!nodes.length || !Number.isFinite(base) || base <= 0) {
            skip("No visible type with a measurable root font size.")
            continue
          }
          for (const node of nodes) {
            const ratio = parseFloat(getComputedStyle(node).fontSize) / base
            check(node, "Font size", ratio, rule, (n) => Math.round(n * 1000) / 1000 + "rem")
          }
          continue
        }
        if (nodes.length < (rule.kind === "size" ? 1 : 2)) {
          skip("Too few visible elements in " + selector(group) + ".")
          continue
        }
        const axis = rule.axis ?? "y"
        const size = axis === "x" ? "width" : "height"
        const items = nodes.flatMap((node) => {
          const rects = node.getClientRects()
          if (rects.length === 1 && rects[0]) return [{ node, box: rects[0] }]
          skip("Expected one layout box for " + selector(node) + ".")
          return []
        })
        if (items.length !== nodes.length && rule.kind !== "size") continue
        if (rule.kind === "align") {
          const css = getComputedStyle(group)
          const wrap =
            css.flexWrap !== "nowrap" &&
            (css.flexDirection.startsWith("row") ? axis === "y" : axis === "x")
          for (const line of wrap ? lines(items, axis) : [items]) {
            if (line.length < 2) {
              skip("No aligned peer in a wrapped line of " + selector(group) + ".")
              continue
            }
            let low = Infinity
            let high = -Infinity
            let target = group
            for (const { node, box } of line) {
              const center = rule.ink ? ink(node, axis) : box[axis] + box[size] / 2
              if (center === undefined || !Number.isFinite(center)) {
                skip("Cannot measure one line of ink in " + selector(node) + ".")
                continue
              }
              if (center < low || center > high) target = node
              low = Math.min(low, center)
              high = Math.max(high, center)
            }
            const tolerance = rule.tolerance ?? 2
            if (high - low <= tolerance) continue
            report(
              target,
              (rule.ink ? "Ink" : "Box") +
                " centers differ by " +
                pixels(high - low) +
                " on " +
                axis +
                ".",
              "Align peers within " + pixels(tolerance) + ".",
            )
          }
          continue
        }

        if (rule.kind === "size") {
          for (const { node, box } of items)
            check(node, size === "width" ? "Width" : "Height", box[size], rule)
          continue
        }
        let measured = false
        for (const line of lines(items, axis === "x" ? "y" : "x")) {
          // Visual order also works for RTL and reversed flex layouts.
          line.sort((a, b) => a.box[axis] - b.box[axis])
          for (const [index, { node, box }] of line.entries()) {
            const prev = line[index - 1]?.box
            if (!prev) continue
            measured = true
            check(node, "Gap", box[axis] - prev[axis] - prev[size], rule)
          }
        }
        if (!measured) skip("Peers in different rows or columns in " + selector(group) + ".")
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "SyntaxError")) throw error
      findings.push({
        selector: selector(root),
        rule: id,
        severity: "error",
        message: "Invalid selector in " + id + ".",
        hint: "Check " + [rule.within, rule.selector].filter(Boolean).join(" and ") + ".",
      })
    }
  }
  return { findings, skipped: [...skipped], count }
}
