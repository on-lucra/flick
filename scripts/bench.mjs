import { execFileSync } from "node:child_process"
import { mkdirSync, statSync, writeFileSync } from "node:fs"
import { cpus, release } from "node:os"
import { resolve } from "node:path"
import { parseArgs } from "node:util"
import effect from "effect/package.json" with { type: "json" }
import oxlint from "oxlint/package.json" with { type: "json" }
import { select } from "./scope.mjs"

process.chdir(resolve(import.meta.dirname, ".."))
const { values } = parseArgs({
  options: {
    changed: { type: "boolean" },
    render: { type: "boolean" },
  },
})
const cli = "packages/dev/dist/cli.js"
const project = "examples/ledger"
const source = "src/app.ts"
const report = {
  system: {
    cpu: cpus()[0]?.model,
    arch: process.arch,
    platform: process.platform,
    release: release(),
  },
  versions: { node: process.version, oxlint: oxlint.version, effect: effect.version },
  source: { project, file: source, bytes: statSync(project + "/" + source).size },
  timings: {},
}

function run(...args) {
  const start = performance.now()
  const output = execFileSync(process.execPath, args, {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
  })
  return { output, ms: performance.now() - start }
}

function record(key, label, samples) {
  if (!samples.length) throw new Error("No observations for " + key)
  const sorted = [...samples].sort((a, b) => a - b)
  const mid = Math.floor(sorted.length / 2)
  const median = sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2
  const p95 = sorted[Math.ceil(sorted.length * 0.95) - 1]
  report.timings[key] = { median, p95, samples }
  console.log(
    label +
      " · " +
      sorted.length +
      " observations · median " +
      median.toFixed(1) +
      " ms · p95 " +
      p95.toFixed(1) +
      " ms",
  )
}

run("scripts/build.mjs", "--packages")
record(
  "coldGuard",
  "Guard with startup",
  Array.from({ length: 20 }, () => {
    const { output, ms } = run(cli, "check", source, "--root", project, "--strict", "--json")
    if (JSON.parse(output).files !== 1) throw new Error("Expected one governed source.")
    return ms
  }),
)

if (values.changed) {
  const scope = select("changed")
  if (scope.kind !== "affected" || !scope.apps.length)
    throw new Error("Edit an example source first. This measurement requires a real local diff.")
  report.changed = scope.files
  const check = () => run("scripts/quality.mjs", "--changed").ms
  report.firstChangedMs = check()
  record("changed", "Changed checks with warm caches", Array.from({ length: 10 }, check))
}

if (values.render) {
  const capture = (...ids) =>
    run(
      cli,
      "render",
      ...ids,
      "--root",
      project,
      "--output",
      ids.length ? ".flick/bench/one.png" : ".flick/bench/all",
      "--strict",
      "--json",
    )
  record(
    "coldRender",
    "Ledger/default with Vite and Chrome startup",
    Array.from({ length: 5 }, () => capture("Ledger/default").ms),
  )
  const batch = capture()
  const { results } = JSON.parse(batch.output)
  report.batch = { ms: batch.ms, ids: results.map((row) => row.id) }
  record(
    "batchItem",
    "PNG in one browser batch",
    results.map((row) => row.elapsedMs),
  )
}
mkdirSync(".flick", { recursive: true })
writeFileSync(".flick/bench.json", JSON.stringify(report, null, 2) + "\n")
