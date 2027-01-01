import { excerpt, inspectCopy } from "./copy.js"
import type { inspectDom } from "./capture/dom.js"
import { comparePatterns } from "./capture/repetition.js"
import type { Diagnostic, Project } from "./types.js"

type Policy = Pick<Project, "rules" | "exceptions">
/** Source files are made project-relative before applying these decisions. */
export function governed(project: Policy, diagnostic: Diagnostic): Diagnostic | undefined {
  const severity = project.rules[diagnostic.rule] ?? diagnostic.severity
  if (
    severity === "off" ||
    project.exceptions.some(
      (e) =>
        e.rule === diagnostic.rule &&
        e.file === diagnostic.file &&
        (e.key === undefined || e.key === diagnostic.key),
    )
  )
    return
  return { ...diagnostic, severity }
}

export function forCase(
  { design, rules, exceptions }: Policy & Pick<Project, "design">,
  id: string,
) {
  const patterns = design?.patterns?.filter((p) => p.preview === id || p.states?.includes(id)) ?? []
  return {
    guidance: [
      ...new Set([...(design?.guidance ?? []), ...patterns.flatMap((p) => p.guidance ?? [])]),
    ],
    checks: [...(design?.checks ?? []), ...patterns.flatMap((p) => p.checks ?? [])].filter(
      (rule) => rules["design-" + rule.kind] !== "off",
    ),
    ignored: exceptions
      .filter((e) => e.rule.startsWith("design-") && (e.key === undefined || e.key === id))
      .map(({ file, rule }) => ({ file, rule })),
  }
}

export function renderedDiagnostics(
  project: Policy & Pick<Project, "copy">,
  id: string,
  evidence: ReturnType<typeof inspectDom>,
) {
  const file = evidence.source
  if (!file) throw new Error("The preview did not identify its source file.")
  const location = { file, line: 0, column: 0, key: id }
  const diagnostics: Diagnostic[] = []
  function add(diagnostic: Diagnostic) {
    const result = governed(project, diagnostic)
    if (result) diagnostics.push(result)
  }
  for (const finding of evidence.findings) add({ ...location, ...finding })
  comparePatterns(evidence.composition.patterns, (_, finding) => add({ ...location, ...finding }))
  const seen = new Set<string>()
  for (const { text, selector, role, locale } of evidence.phrases) {
    const key = JSON.stringify([selector, role, text.replace(/\s+/gu, " ").trim()])
    if (seen.has(key)) continue
    seen.add(key)
    for (const issue of inspectCopy(text, role, { ...project.copy, locale })) {
      add({
        ...location,
        selector,
        ...issue,
        severity: issue.rule === "copy-length" ? "error" : "warning",
        excerpt: excerpt(text),
      })
    }
  }
  // Prefer an explicit project limit when both checks found the same
  // issue. A stricter severity on the automatic rule still takes priority.
  const preferred = new Map([
    ["design-font-size", "oversized-heading"],
    ["design-align", "optical-drift"],
  ])
  const limits = new Map<string, string>()
  for (const d of diagnostics) {
    const name = preferred.get(d.rule)
    if (name) limits.set(name + ":" + d.selector, d.severity)
  }
  if (!limits.size) return diagnostics
  return diagnostics.filter((d) => {
    const level = limits.get(d.rule + ":" + d.selector)
    return !level || (d.severity === "error" && level !== "error")
  })
}
