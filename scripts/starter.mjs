import { execFileSync } from "node:child_process"
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { join, resolve } from "node:path"

// Exercise the actual generated project against the local package links.
// Keep only its evidence. No application styles or handwritten preview fixture.
const dev = resolve(import.meta.dirname, "../packages/dev")
const cli = join(dev, "dist/cli.js")
const evidence = resolve(dev, "../../examples/starter/.flick/evidence")
mkdirSync(join(dev, ".flick"), { recursive: true })
const root = mkdtempSync(join(dev, ".flick/starter-"))
const run = (...args) =>
  execFileSync(process.execPath, [cli, ...args], { cwd: root, encoding: "utf8" })

function check(report) {
  const cases = new Map(report.results.map((result) => [result.id, result]))
  for (const [name, language, dir] of [
    ["default", "en-US", "ltr"],
    ["french", "fr-FR", "ltr"],
    ["arabic", "ar-KW", "rtl"],
    ["precision", "en-US", "ltr"],
  ]) {
    const result = cases.get("Starter/" + name)
    if (result?.locale !== language || result.dir !== dir)
      throw new Error("Unexpected language or direction for Starter/" + name)
    const amounts = result.money.map(({ currency, decimal }) => currency + " " + decimal)
    const expected =
      name === "precision"
        ? ["USD 90071992547409.93", "JPY 0", "KWD -0.015", "EUR 1240.52"]
        : name === "default"
          ? ["USD 4280.50"]
          : ["USD 4280.50", "USD 5100.00", "USD -819.50"]
    if (amounts.join() !== expected.join() || result.money.some((item) => !item.formatted.trim()))
      throw new Error("Review the rendered amounts in " + result.id + " · " + amounts.join(", "))
  }
}

try {
  run("init")
  run("theme", "--check")
  run("check", "--strict")
  for (const [mode, width, height, scale] of [
    ["light", 960, 680, 1],
    ["dark", 320, 1800, 2],
  ]) {
    const out = ".flick/evidence/" + mode
    mkdirSync(join(root, out), { recursive: true })
    const path = join(root, out, "report.json")
    try {
      const json = run(
        "render",
        "--mode",
        mode,
        "--width",
        String(width),
        "--height",
        String(height),
        "--text-scale",
        String(scale),
        "--output",
        out,
        "--strict",
        "--json",
      )
      writeFileSync(path, json)
      check(JSON.parse(json))
      console.log(
        "Starter · " +
          width +
          "×" +
          height +
          " " +
          mode +
          " · " +
          scale +
          "× text · exact amounts and directions",
      )
    } catch (error) {
      if (error.stdout) writeFileSync(path, error.stdout)
      if (existsSync(path)) console.error(readFileSync(path, "utf8"))
      throw error
    }
  }
} finally {
  const artifacts = join(root, ".flick/evidence")
  if (existsSync(artifacts)) cpSync(artifacts, evidence, { recursive: true })
  rmSync(root, { recursive: true, force: true })
}
