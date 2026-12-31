import { withChrome } from "./capture/chrome.js"
import { frame } from "./capture/frame.js"
import { destinations, save } from "./capture/output.js"
import type { CaptureOptions, CaptureResult, PreviewServer, Project } from "./types.js"

export async function capture(
  project: Project,
  server: PreviewServer,
  options: CaptureOptions,
): Promise<CaptureResult[]> {
  return withChrome(options, async (chrome) => {
    const ids =
      options.id === undefined
        ? (await frame(chrome, server, undefined, options)).cases
        : [options.id]
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.some((id) => typeof id !== "string" || !id.trim())
    )
      throw new Error("No named previews found.")
    const files = destinations(project.root, ids, options)
    const reports: CaptureResult[] = []
    for (const id of ids) {
      const start = performance.now()
      const { width, height, png } = await frame(chrome, server, id, options)
      const output = files.get(id)
      if (output && png) save(project.root, output, png, options)
      reports.push({
        id,
        width,
        height,
        mode: options.mode,
        ...(output ? { output } : {}),
        elapsedMs: Math.round(performance.now() - start),
        diagnostics: [],
      })
    }
    return reports
  })
}
