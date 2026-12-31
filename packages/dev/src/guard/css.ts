import { parse, CssSyntaxError, type Rule } from "postcss"
import type { Diagnostic, Project } from "../types.js"
import { reservedSurface, suggestion } from "./ownership.js"
import { designValue } from "./style.js"

const control =
  /\.fl-(?:icon(?:-button|-detail|--(?:inline|sm|md|lg|xl|display|mirror))?|button(?:-icon|-label|--(?:primary|secondary|danger|quiet|sm|md))?)(?![\w-])/
const offset =
  /^(?:margin(?:-.+)?|inset(?:-.+)?|left|right|top|bottom|position|transform|translate|vertical-align)$/
const zero =
  /^(?:auto|none|static|initial|inherit|unset|revert(?:-layer)?|[+-]?0+(?:\.0+)?(?:[a-z]+|%)?)$/i

function shifted(prop: string, value: string) {
  if (prop === "transform") {
    for (const move of value.matchAll(/translate(?:[xyz]|3d)?\(([^)]*)\)/gi))
      if (move[1]?.split(/[,\s]+/).some((part) => part && !zero.test(part))) return true
    return false
  }
  if (prop === "vertical-align" && !/[\d(]/.test(value)) return false
  return value.split(/\s+/).some((part) => !zero.test(part))
}

// Only protect a component's own chrome. A layout may still arrange a field,
// or place and size its wrapper. The render pass also sees global selectors.
const fieldPart = /\.fl-(?:input|select-value|field|segments?|tab(?:-list)?)(?![\w-])/
const fieldStyle =
  /^(?:background|border|box-shadow|outline|padding|font(?:-size|-weight|-family)?|line-height|resize)(?:-|$)/
function componentStyle(rule: Rule, prop: string) {
  if (!rule.selector.includes(".fl-")) return
  const changesField = fieldStyle.test(prop) || /^--fl-(?:field-|radius-field|inset)/.test(prop)
  if (!changesField) return
  for (let parent = rule.parent; parent && parent.type !== "root"; parent = parent.parent) {
    if (
      parent.type === "atrule" &&
      parent.name === "media" &&
      /\((?:forced-colors:\s*active|prefers-contrast:\s*more)\)/i.test(parent.params)
    )
      return
  }
  for (const selector of rule.selectors) {
    const subject = selector
      .replace(/\[[^\]]*\]|:(?:has|not)\([^()]*\)/g, "*")
      .trim()
      .split(/[\s>+~]+/)
      .at(-1)
    if (!subject || subject.includes("::") || !fieldPart.test(subject)) continue
    return {
      rule: "field-consistency",
      severity: "error" as const,
      message: "Local " + prop + " on a shared field.",
      hint: "Set theme.radius, density, typography or inset. Arrange fields with a parent layout.",
    }
  }
}

function opticalOffset(rule: Rule, prop: string, value: string) {
  if (!offset.test(prop) || !rule.selector.includes(".fl-") || !shifted(prop, value)) return
  const direct = rule.selectors.some((selector) => {
    if (selector.includes("::") || /:(?:hover|active|focus(?:-visible|-within)?)\b/.test(selector))
      return false
    // The selector subject matters. A product element inside a button is not a private part.
    const subject = selector
      .replace(/\[[^\]]*\]|:[\w-]+\([^()]*\)/g, "*")
      .trim()
      .split(/[\s>+~]+/)
      .at(-1)
    return !!subject && control.test(subject)
  })
  if (direct)
    return {
      rule: "optical-offset",
      severity: "error" as const,
      message: "Local offset on a shared control.",
      hint: "Adjust the parent layout, shared control or glyph.",
    }
}

/** A CSS parser keeps selectors, comments and at-rules out of the value checks. */
export function inspectCSS(file: string, text: string, project: Project): Diagnostic[] {
  const issues: Diagnostic[] = []
  try {
    const root = parse(text, { from: file, map: false })
    root.walkRules((rule) => {
      const selector = rule.selectors.find(
        (item) => item.startsWith(".") && reservedSurface.test(item.slice(1)),
      )
      if (!selector) return
      const start = rule.source?.start
      issues.push({
        rule: "raw-surface",
        severity: "error",
        file,
        line: start?.line ?? 1,
        column: start?.column ?? 1,
        message: "Reserved card selector " + selector + ".",
        hint: suggestion(project, file, "Card"),
      })
    })
    root.walkDecls((decl) => {
      const parent = decl.parent
      if (parent?.type === "atrule" && parent.name.toLowerCase() === "font-face") return
      const prop = decl.prop.toLowerCase()
      const issue =
        (parent?.type === "rule"
          ? (componentStyle(parent, prop) ?? opticalOffset(parent, prop, decl.value))
          : undefined) ?? designValue(prop, decl.value)
      if (!issue) return
      const start = decl.source?.start
      issues.push({ ...issue, file, line: start?.line ?? 1, column: start?.column ?? 1 })
    })
  } catch (error) {
    if (!(error instanceof CssSyntaxError)) throw error
    issues.push({
      file,
      rule: "syntax",
      severity: "error",
      line: error.line ?? 1,
      column: error.column ?? 1,
      message: error.reason,
      hint: "Fix the stylesheet and run Flick again.",
    })
  }
  return issues
}
