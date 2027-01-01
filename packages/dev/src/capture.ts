import { withChrome } from "./capture/chrome.js"
import { frame } from "./capture/frame.js"
import type { Pattern } from "./capture/patterns.js"
import { comparePatterns } from "./capture/repetition.js"
import { governed } from "./report.js"
import { destinations, save } from "./capture/output.js"
import type { CaptureOptions, CaptureResult, PreviewServer, Project } from "./types.js"

export async function capture(
  project: Project,
  server: PreviewServer,
  options: CaptureOptions,
): Promise<CaptureResult[]> {
  if (options.id !== undefined && options.ids !== undefined)
    throw new Error("Choose one case or a list of cases.")
  function batch(ids: readonly string[] | undefined) {
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.some((id) => typeof id !== "string" || !id.trim())
    )
      throw new Error("No named previews found.")
    if (new Set(ids).size !== ids.length) throw new Error("List each preview only once.")
    return { ids, files: destinations(project.root, ids, options) }
  }
  const request = options.id === undefined ? options.ids : [options.id]
  const selected = request && batch(request)
  return withChrome(options, async (chrome) => {
    const { ids, files } =
      selected ?? batch((await frame(chrome, project, server, undefined, options)).cases)
    const reports: CaptureResult[] = []
    const screens = new Map<Pattern, string>()
    const owners = new Map<Pattern, CaptureResult>()
    for (const id of ids) {
      const start = performance.now()
      const { width, height, display, png, diagnostics, coverage, patterns, critique } =
        await frame(chrome, project, server, id, options)
      options.signal?.throwIfAborted()
      if (!coverage) throw new Error("No inspected preview found for " + id + ".")
      const output = files.get(id)
      if (output && png) save(project.root, output, png, options)
      const report: CaptureResult = {
        id,
        width,
        height,
        mode: options.mode,
        mobile: !!options.mobile,
        ...display,
        ...(options.critique ? { critique } : {}),
        coverage,
        ...(options.textScale !== undefined ? { textScale: options.textScale } : {}),
        ...(output ? { output } : {}),
        elapsedMs: Math.round(performance.now() - start),
        diagnostics,
      }
      reports.push(report)
      if (ids.length > 1) {
        // Separate states of a single preview must not outvote other screens.
        const screen = coverage.source + "#" + id.split("/")[0]
        for (const row of patterns) {
          if (row.tokens.length < 3) continue
          screens.set(row, screen)
          owners.set(row, report)
        }
      }
    }
    if (new Set(screens.values()).size >= 4) {
      comparePatterns(
        [...screens.keys()],
        (row, finding) => {
          const report = owners.get(row)
          if (
            !report ||
            report.diagnostics.some(
              (d) => d.rule === finding.rule && d.selector === finding.selector,
            )
          )
            return
          const diagnostic = governed(project, {
            file: report.coverage.source,
            key: report.id,
            line: 0,
            column: 0,
            ...finding,
          })
          if (diagnostic) report.diagnostics.push(diagnostic)
        },
        screens,
      )
    }
    return reports
  })
}
