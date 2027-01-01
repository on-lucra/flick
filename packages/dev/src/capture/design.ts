import type { DesignRule } from "../design-rules.js"
import type { inkReader } from "./ink.js"
import type { Finding } from "./dom.js"

// Shared by the workbench and Chrome's private pipe. Keep all runtime helpers inside.
export function inspectDesign(
  root: HTMLElement,
  selector: (node: Element) => string,
  rules: readonly DesignRule[],
  ink: ReturnType<typeof inkReader>,
  ignored: readonly { file: string; rule: string }[] = [],
) {
  const findings: Finding[] = []
  const skipped = new Set<string>()
  const doc = root.ownerDocument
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
