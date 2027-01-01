import { withChrome } from "./capture/chrome.js"
import { frame } from "./capture/frame.js"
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
    for (const id of ids) {
      const start = performance.now()
      const { width, height, display, png, diagnostics, coverage } = await frame(
        chrome,
        project,
        server,
        id,
        options,
      )
      options.signal?.throwIfAborted()
      if (!coverage) throw new Error("No inspected preview found for " + id + ".")
      const output = files.get(id)
      if (output && png) save(project.root, output, png, options)
      reports.push({
        id,
        width,
        height,
        mode: options.mode,
        mobile: !!options.mobile,
        ...display,
        coverage,
        ...(options.textScale !== undefined ? { textScale: options.textScale } : {}),
        ...(output ? { output } : {}),
        elapsedMs: Math.round(performance.now() - start),
        diagnostics,
      })
    }
    return reports
  })
}
