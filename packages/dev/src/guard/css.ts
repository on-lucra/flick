import { matchesGlob } from "node:path"
import { parse, CssSyntaxError, type Rule } from "postcss"
import type { Diagnostic, Project } from "../types.js"
import { catalogFor } from "./catalog.js"
import { designValue } from "./style.js"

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
const fieldStyle =
  /^(?:background|border|box-shadow|outline|padding|font(?:-size|-weight|-family)?|line-height|resize)(?:-|$)/
function targets(selector: string, classes: ReadonlySet<string>) {
  // Match only the element being styled. A descendant or a hit-area pseudo-element
  // can move independently from the shared control.
  const subject = selector
    .replace(/\[[^\]]*\]|:[\w-]+\([^()]*\)/g, "*")
    .trim()
    .split(/[\s>+~]+/)
    .at(-1)
  if (!subject || subject.includes("::")) return false
  for (const match of subject.matchAll(/\.([\w-]+)/g))
    if (match[1] && classes.has(match[1])) return true
  return false
}

function componentStyle(rule: Rule, prop: string, fields: ReadonlySet<string>) {
  if (!fields.size) return
  const changesField =
    fieldStyle.test(prop) || /^--(?:[\w-]+-)?(?:field-|radius-field|inset)/.test(prop)
  if (!changesField) return
  for (let parent = rule.parent; parent && parent.type !== "root"; parent = parent.parent) {
    if (
      parent.type === "atrule" &&
      parent.name === "media" &&
      /\((?:forced-colors:\s*active|prefers-contrast:\s*more)\)/i.test(parent.params)
    )
      return
  }
  if (rule.selectors.some((selector) => targets(selector, fields))) {
    return {
      rule: "field-consistency",
      severity: "error" as const,
      message: "Local " + prop + " on a shared field.",
      hint: "Change the shared field or its tokens. Arrange fields in the parent layout.",
    }
  }
}

function opticalOffset(rule: Rule, prop: string, value: string, controls: ReadonlySet<string>) {
  if (!controls.size || !offset.test(prop) || !shifted(prop, value)) return
  const direct = rule.selectors.some((selector) => {
    if (selector.includes("::") || /:(?:hover|active|focus(?:-visible|-within)?)\b/.test(selector))
      return false
    return targets(selector, controls)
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
  const catalog = catalogFor(project)
  const allowed = project.allowStyles.some((pattern) => matchesGlob(file, pattern))
  const hint = !allowed && catalog.suggest(file, "Card")
  try {
    const root = parse(text, { from: file, map: false })
    root.walkRules((rule) => {
      // Native :invalid may match before a field is touched. Limit this to
      // direct selectors, excluding gated states and :not(:invalid).
      if (
        rule.selectors.some(
          (selector) =>
            /(?:^|[\s>+~])(?:input|textarea|select|form|\.[\w-]+|#[-\w]+|&)?(?:\[[^\]]+\]|\.[\w-]+)*:invalid(?![\w-])/iu.test(
              selector.trim(),
            ) &&
            !/:(?:user-invalid|not\(\s*:focus)|(?:touched|submitted|was-validated|aria-invalid)/i.test(
              selector,
            ),
        )
      ) {
        issues.push({
          file,
          line: rule.source?.start?.line ?? 1,
          column: rule.source?.start?.column ?? 1,
          rule: "early-validation",
          severity: "warning",
          message: "Invalid styling can appear before blur.",
          hint: "Show errors after blur or submit. Style aria-invalid and clear it on input.",
        })
      }
      if (hint) {
        const selector = rule.selectors.find(
          (item) => item.startsWith(".") && catalog.surfaces.has(item.slice(1)),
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
          hint,
        })
      }
    })
    root.walkDecls((decl) => {
      const parent = decl.parent
      if (parent?.type === "atrule" && parent.name.toLowerCase() === "font-face") return
      const prop = decl.prop.toLowerCase()
      // Projects can define their own base tokens without importing a specific theme.
      if (
        prop.startsWith("--") &&
        parent?.type === "rule" &&
        parent.selectors.every((selector) => /^:(?:root|host)(?![\w-])[^\s>+~]*$/.test(selector))
      )
        return
      const issue =
        (!allowed && parent?.type === "rule"
          ? (componentStyle(parent, prop, catalog.fields) ??
            opticalOffset(parent, prop, decl.value, catalog.controls))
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
