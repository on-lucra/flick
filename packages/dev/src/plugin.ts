import { lstatSync } from "node:fs"
import { dirname, join, relative, sep } from "node:path"
import { definePlugin, defineRule, type ESTree } from "@oxlint/plugins"
import { loadProject } from "./config.js"
import { source } from "./guard/source.js"
import { applyPolicy, matchesSource } from "./policy.js"
import type { Project, Severity } from "./types.js"

const configs = new Map<string, { modified: number; project: Project }>()

function nearest(file: string): { project: Project; file: string } | undefined {
  let dir = dirname(file)
  for (;;) {
    const stat = lstatSync(join(dir, "flick.config.json"), { throwIfNoEntry: false })
    if (stat) {
      let cached = configs.get(dir)
      if (!cached || cached.modified !== stat.mtimeMs) {
        if (configs.size >= 64) configs.clear()
        cached = { modified: stat.mtimeMs, project: loadProject(dir) }
        configs.set(dir, cached)
      }
      // Oxlint may retain a symlinked workspace path. loadProject resolves it.
      return { project: cached.project, file: relative(dir, file).split(sep).join("/") }
    }
    const parent = dirname(dir)
    if (dir === parent) return
    dir = parent
  }
}

// Oxlint assigns severity to a rule, not a report. Analyze each program once,
// then let each configured rule publish its own findings after project policy.
type Finding = { node: ESTree.Node; message: string }
const results = new WeakMap<ESTree.Program, Record<Severity, Finding[]>>()

function channel(severity: Severity) {
  return defineRule({
    create(context) {
      let visitor: ReturnType<typeof source> | undefined
      return {
        Program(program) {
          if (results.has(program)) return
          const findings: Record<Severity, Finding[]> = { error: [], warning: [] }
          results.set(program, findings)
          let selected: ReturnType<typeof nearest>
          try {
            selected = nearest(context.physicalFilename)
          } catch (error) {
            findings.error.push({
              node: program,
              message: error instanceof Error ? error.message : "Invalid Flick configuration.",
            })
            return
          }
          if (!selected) return
          const { project, file } = selected
          if (!matchesSource(project, file)) return
          visitor = source(context, project, (node, issue) => {
            const diagnostic = applyPolicy(project, {
              ...issue,
              file,
              line: node.loc.start.line,
              column: node.loc.start.column + 1,
            })
            if (!diagnostic) return
            const message =
              context.settings.flickFormat === "json"
                ? JSON.stringify(diagnostic)
                : "[" + diagnostic.rule + "] " + diagnostic.message + " " + diagnostic.hint
            findings[diagnostic.severity].push({ node, message })
          })
        },
        MemberExpression(node) {
          visitor?.member(node)
        },
        CallExpression(node) {
          visitor?.call(node)
        },
        "Program:exit"(program) {
          for (const finding of results.get(program)?.[severity] ?? []) context.report(finding)
        },
      }
    },
  })
}

export default definePlugin({
  meta: { name: "flick" },
  rules: { error: channel("error"), warning: channel("warning") },
})
