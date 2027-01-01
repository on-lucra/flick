import { lstatSync } from "node:fs"
import { dirname, join, relative, sep } from "node:path"
import { definePlugin, defineRule, type ESTree } from "@oxlint/plugins"
import { loadProject } from "./config.js"
import { source } from "./guard/source.js"
import { applyPolicy, matchesSource } from "./policy.js"
import type { Diagnostic, Project, Severity } from "./types.js"

const configs = new Map<
  string,
  { modified: number; catalog: number | undefined; project: Project }
>()

function catalogTime(project: Project) {
  return project.catalogPath
    ? lstatSync(project.catalogPath, { throwIfNoEntry: false })?.mtimeMs
    : undefined
}

function nearest(file: string): { project: Project; file: string } | undefined {
  let dir = dirname(file)
  for (;;) {
    const stat = lstatSync(join(dir, "flick.config.json"), { throwIfNoEntry: false })
    if (stat) {
      let cached = configs.get(dir)
      if (
        !cached ||
        cached.modified !== stat.mtimeMs ||
        cached.catalog !== catalogTime(cached.project)
      ) {
        if (configs.size >= 64) configs.clear()
        const project = loadProject(dir)
        cached = { modified: stat.mtimeMs, catalog: catalogTime(project), project }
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
type Finding = { node: ESTree.Node | ESTree.Comment; message: string }
const results = new WeakMap<ESTree.Program, Record<Severity, Finding[]>>()
const analyses = new WeakMap<ESTree.Program, ReturnType<typeof source>>()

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
          const seen = new Set<string>()
          function add(node: ESTree.Node | ESTree.Comment, diagnostic: Diagnostic) {
            const key = [node.start, diagnostic.rule, diagnostic.role, diagnostic.message].join("/")
            if (seen.has(key)) return
            seen.add(key)
            const message =
              context.settings.flickFormat === "json"
                ? JSON.stringify(diagnostic)
                : "[" + diagnostic.rule + "] " + diagnostic.message + " " + diagnostic.hint
            findings[diagnostic.severity].push({ node, message })
          }
          for (const { type, node: comment, value } of context.sourceCode.getDisableDirectives()
            .directives) {
            if (type === "enable") continue
            const names = value.split(/[,\s]+/).filter(Boolean)
            if (
              names.length &&
              !names.some((name) => name === "flick/error" || name === "flick/warning")
            )
              continue
            const diagnostic: Diagnostic = {
              file,
              line: comment.loc.start.line,
              column: comment.loc.start.column + 1,
              rule: "suppression",
              severity: "error",
              message: "Inline directive suppresses Flick.",
              hint: "Name only unrelated rules or add a scoped exception in flick.config.json.",
            }
            // Broad disables suppress even reports on the comment itself. Oxlint
            // preserves a plugin error per file, which the CLI decodes from JSON.
            if (context.settings.flickFormat === "json")
              throw new Error("FLICK_POLICY " + JSON.stringify(diagnostic))
            add(comment, diagnostic)
          }
          visitor = source(context, project, file, (node, issue) => {
            const diagnostic = applyPolicy(project, {
              ...issue,
              file,
              line: node.loc.start.line,
              column: node.loc.start.column + 1,
            })
            if (diagnostic) add(node, diagnostic)
          })
          analyses.set(program, visitor)
        },
        MemberExpression(node) {
          visitor?.member(node)
        },
        CallExpression(node) {
          visitor?.call(node)
        },
        JSXElement(node) {
          visitor?.jsx(node)
        },
        VariableDeclarator(node) {
          visitor?.destructure(node)
        },
        ArrowFunctionExpression(node) {
          visitor?.arrow(node)
        },
        ReturnStatement(node) {
          visitor?.returnStatement(node)
        },
        AssignmentExpression(node) {
          visitor?.assignment(node)
        },
        "Program:exit"(program) {
          const analysis = analyses.get(program)
          analysis?.finish()
          for (const finding of results.get(program)?.[severity] ?? []) context.report(finding)
          // Only the CLI requests this record. It shares the same parse and
          // file selection as diagnostics and never reaches an editor.
          const counts = analysis?.coverage
          if (severity === "warning" && context.settings.flickCoverage === true && counts)
            context.report({ node: program, message: "FLICK_COVERAGE " + JSON.stringify(counts) })
        },
      }
    },
  })
}

export default definePlugin({
  meta: { name: "flick" },
  rules: { error: channel("error"), warning: channel("warning") },
})
