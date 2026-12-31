import { isAbsolute, matchesGlob, relative, sep } from "node:path"
import type { Diagnostic, Project } from "./types.js"

function local(project: Project, file: string): string {
  return (isAbsolute(file) ? relative(project.root, file) : file).split(sep).join("/")
}

export function matchesSource(project: Project, file: string): boolean {
  const name = local(project, file)
  return (
    !name.split("/").some((s) => ["..", "node_modules", ".git", ".flick", "dist"].includes(s)) &&
    project.sources.some((pattern) => matchesGlob(name, pattern))
  )
}

export function applyPolicy(project: Project, diagnostic: Diagnostic): Diagnostic | undefined {
  const file = local(project, diagnostic.file)
  const severity = project.rules[diagnostic.rule] ?? diagnostic.severity
  if (severity === "off") return
  if (
    project.exceptions.some(
      (exception) =>
        exception.rule === diagnostic.rule &&
        exception.file === file &&
        (exception.key === undefined || exception.key === diagnostic.key),
    )
  )
    return
  return { ...diagnostic, file, severity }
}
