import { parse, CssSyntaxError } from "postcss"
import type { Diagnostic } from "../types.js"
import { designValue } from "./style.js"

/** A CSS parser keeps selectors, comments and at-rules out of the value checks. */
export function inspectCSS(file: string, text: string): Diagnostic[] {
  const issues: Diagnostic[] = []
  try {
    const root = parse(text, { from: file, map: false })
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
