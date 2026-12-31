import { parse, CssSyntaxError } from "postcss"
import type { Diagnostic, Project } from "../types.js"
import { reservedSurface, suggestion } from "./ownership.js"
import { designValue } from "./style.js"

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
      const issue = designValue(decl.prop.toLowerCase(), decl.value)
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
