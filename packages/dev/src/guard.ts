import { execFile } from "node:child_process"
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, relative, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
import { applyPolicy } from "./policy.js"
import type { Diagnostic, Project } from "./types.js"

const bin = fileURLToPath(new URL("./bin/oxlint", import.meta.resolve("oxlint/package.json")))
const plugin = fileURLToPath(new URL("./plugin.js", import.meta.url))

function lint(
  root: string,
  config: string,
  files: string[],
): Promise<{ output: string; failed: boolean }> {
  const args = [
    bin,
    "--config",
    config,
    "--disable-nested-config",
    "--no-ignore",
    "--format=json",
    ...files,
  ]
  return new Promise((resolve, reject) => {
    execFile(
      process.execPath,
      args,
      { cwd: root, maxBuffer: 32 * 1024 * 1024 },
      (error, output, stderr) => {
        // Exit code 1 normally means Oxlint found a violation.
        if ((error && error.code !== 1) || !output.trim().startsWith("{")) {
          const reason = (stderr || output || error?.message || "No report.").trim().split("\n")[0]
          reject(new Error("Oxlint failed. " + reason))
        } else resolve({ output, failed: Boolean(error) })
      },
    )
  })
}

function object(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null
}

function finding(project: Project, record: unknown): Diagnostic {
  if (
    !object(record) ||
    typeof record.message !== "string" ||
    typeof record.filename !== "string"
  ) {
    throw new Error("Invalid Oxlint diagnostic.")
  }
  const file = relative(project.root, resolve(project.root, record.filename)).split(sep).join("/")
  const pluginError = record.message.startsWith("Error running JS plugin.")
  const policy = pluginError
    ? /\nError: FLICK_POLICY ([^\n]+)/.exec(record.message)?.[1]
    : undefined
  if (pluginError && !policy)
    throw new Error("Flick could not analyze " + file + ". Check the Oxlint plugin.")
  if (policy || record.code === "flick(error)" || record.code === "flick(warning)") {
    const message = policy ?? record.message
    if (!message.startsWith("{")) throw new Error(message)
    const issue: unknown = JSON.parse(message)
    if (
      !object(issue) ||
      typeof issue.rule !== "string" ||
      typeof issue.file !== "string" ||
      typeof issue.message !== "string" ||
      typeof issue.hint !== "string" ||
      typeof issue.line !== "number" ||
      typeof issue.column !== "number" ||
      (issue.severity !== "error" && issue.severity !== "warning")
    ) {
      throw new Error("Invalid Flick diagnostic.")
    }
    return { ...issue, file } as Diagnostic
  }
  const span = Array.isArray(record.labels) ? record.labels[0]?.span : undefined
  return {
    file,
    rule: "syntax",
    severity: "error",
    line: typeof span?.line === "number" ? span.line : 1,
    column: typeof span?.column === "number" ? span.column : 1,
    message: record.message,
    hint: "Fix the source before running Flick again.",
  }
}

async function code(project: Project, files: string[]): Promise<Diagnostic[]> {
  if (!files.length) return []
  const temp = mkdtempSync(join(tmpdir(), "flick-"))
  try {
    // A private configuration keeps the selected source list independent of a
    // consumer's other rules, nested configurations and ignore files.
    const config = join(temp, ".oxlintrc.json")
    writeFileSync(
      config,
      JSON.stringify({
        plugins: [],
        categories: { correctness: "off" },
        jsPlugins: [{ name: "flick", specifier: plugin }],
        rules: { "flick/error": "error", "flick/warning": "warn" },
        settings: { flickFormat: "json" },
      }),
    )
    const findings: Diagnostic[] = []
    for (const batch of batches(files)) {
      const { output, failed } = await lint(project.root, config, batch)
      const result: unknown = JSON.parse(output)
      if (
        !object(result) ||
        !Array.isArray(result.diagnostics) ||
        result.number_of_files !== batch.length ||
        result.number_of_rules !== 2
      ) {
        throw new Error("Oxlint did not check all selected files with Flick.")
      }
      const issues = result.diagnostics.map((item: unknown) => finding(project, item))
      if (failed && !issues.some((issue) => issue.severity === "error"))
        throw new Error("Oxlint exited without an error diagnostic.")
      for (const issue of issues) findings.push(issue)
    }
    return findings
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}

// Leave room for Node, the config and environment under platform argv limits.
function* batches(files: string[]) {
  const max = process.platform === "win32" ? 24_000 : 96_000
  let size = 0
  let batch: string[] = []
  for (const file of files) {
    const length = Buffer.byteLength(file) + 4
    if (batch.length && size + length > max) {
      yield batch
      batch = []
      size = 0
    }
    size += length
    batch.push(file)
  }
  if (batch.length) yield batch
}

async function documents(project: Project, files: readonly string[]): Promise<Diagnostic[]> {
  const issues: Diagnostic[] = []
  const css = files.some((file) => /\.css$/i.test(file))
    ? (await import("./guard/css.js")).inspectCSS
    : undefined
  const copy = files.some((file) => /\.(?:json|md|markdown)$/i.test(file))
    ? await import("./copy-files.js")
    : undefined
  const catalogs = files.filter((file) => /\.json$/i.test(file))
  if (copy && catalogs.length) {
    for (const issue of copy.inspectCatalogs(project, catalogs)) {
      const result = applyPolicy(project, issue)
      if (result) issues.push(result)
    }
  }
  for (const path of files) {
    const inspect = /\.css$/i.test(path)
      ? css
      : /\.(?:md|markdown)$/i.test(path)
        ? copy?.inspectFile
        : undefined
    if (!inspect) continue
    const file = relative(project.root, path).split(sep).join("/")
    for (const issue of inspect(file, readFileSync(path, "utf8"), project)) {
      const result = applyPolicy(project, issue)
      if (result) issues.push(result)
    }
  }
  return issues
}

export async function check(project: Project, files: readonly string[]): Promise<Diagnostic[]> {
  const [source, other] = await Promise.all([
    code(
      project,
      files.filter((file) => /\.[cm]?[jt]sx?$/i.test(file)),
    ),
    documents(project, files),
  ])
  return source
    .concat(other)
    .sort(
      (a, b) =>
        a.file.localeCompare(b.file) ||
        a.line - b.line ||
        a.column - b.column ||
        a.rule.localeCompare(b.rule),
    )
}
