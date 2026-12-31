import { execFile } from "node:child_process"
import { mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, relative, resolve, sep } from "node:path"
import { fileURLToPath } from "node:url"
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
  if (record.code === "flick(error)" || record.code === "flick(warning)") {
    if (!record.message.startsWith("{")) throw new Error(record.message)
    const issue: unknown = JSON.parse(record.message)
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
    const { output, failed } = await lint(project.root, config, files)
    const result: unknown = JSON.parse(output)
    if (
      !object(result) ||
      !Array.isArray(result.diagnostics) ||
      result.number_of_files !== files.length ||
      result.number_of_rules !== 2
    )
      throw new Error("Oxlint did not check all selected files with Flick.")
    const issues = result.diagnostics.map((item: unknown) => finding(project, item))
    if (failed && !issues.some((issue) => issue.severity === "error"))
      throw new Error("Oxlint exited without an error diagnostic.")
    return issues
  } finally {
    rmSync(temp, { recursive: true, force: true })
  }
}

export async function check(project: Project, files: readonly string[]): Promise<Diagnostic[]> {
  return code(
    project,
    files.filter((file) => /\.[cm]?[jt]sx?$/i.test(file)),
  )
}
