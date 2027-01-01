import { spawn } from "node:child_process"
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs"
import { resolve } from "node:path"
import { parseArgs } from "node:util"
import { select } from "./scope.mjs"
import { structure } from "./structure.mjs"

process.chdir(resolve(import.meta.dirname, ".."))
const option = { type: "boolean" }
const { values } = parseArgs({
  options: { changed: option, hosted: option, render: option, guard: option },
})
const mode = values.changed
  ? "changed"
  : values.hosted && process.env.GITHUB_EVENT_NAME === "pull_request"
    ? "pr"
    : "all"
const scope = select(mode)
const cli = "packages/dev/dist/cli.js"
const bin = (name) => resolve("node_modules/.bin", name)

function run(command, args, save) {
  return new Promise((pass, fail) => {
    const child = spawn(command, args, { stdio: ["ignore", save ? "pipe" : "inherit", "inherit"] })
    let output = ""
    if (save)
      child.stdout.setEncoding("utf8").on("data", (chunk) => {
        output += chunk
      })
    child.on("error", fail)
    child.on("close", (code, signal) => {
      if (save) {
        writeFileSync(save, output)
        if (code !== 0) console.error(output)
      }
      if (code === 0) pass()
      else
        fail(
          new Error(
            [command === process.execPath ? "node" : command, ...args].join(" ") +
              " · " +
              (signal ?? "exit " + code),
          ),
        )
    })
  })
}
const node = (...args) => run(process.execPath, args)
const build = () => node("scripts/build.mjs", "--packages")
const roots = scope.apps.map((app) => "examples/" + app)
const guard = (dir) =>
  node(
    cli,
    "check",
    "--root",
    dir,
    "--strict",
    ...(values.changed && scope.kind !== "all" ? ["--changed"] : []),
  )

function lint() {
  const files = scope.files.filter(
    (path) =>
      /^(?:examples|scripts|packages)\//u.test(path) &&
      /\.(?:[cm]?[jt]sx?|css|json|html)$/iu.test(path),
  )
  if (!files.length && scope.kind !== "all") return []
  const inputs = scope.kind === "all" ? ["packages", "examples", "scripts"] : files
  return [
    run(bin("oxlint"), ["--deny-warnings", ...inputs]),
    run(bin("oxfmt"), ["--check", ...inputs]),
  ]
}

async function check() {
  if (values.guard) {
    await build()
    return Promise.all([".", ...roots, "examples/starter"].map(guard))
  }
  await Promise.all([build(), ...lint()])
  const jobs = [structure(scope.kind === "docs" || mode === "changed"), guard(".")]
  const projects = scope.kind === "all" ? [...roots, "examples/starter"] : roots
  for (const dir of projects) {
    jobs.push(
      node(cli, "theme", "--root", dir, "--check"),
      guard(dir),
      run(bin("tsc"), ["-p", dir, "--pretty", "false"]),
    )
  }
  if (roots.length && mode !== "changed") jobs.push(node("scripts/size.mjs", ...scope.apps))
  if (scope.native && (values.hosted || scope.kind === "affected"))
    jobs.push(run("pnpm", ["run", "check:native"]))
  await Promise.all(jobs)
  if (values.hosted && scope.kind === "all") await node("scripts/release.mjs")
}

// One real browser per batch. Store JSON alongside the screenshots for review.
async function render() {
  if (!roots.length) {
    console.log("No web views affected.")
    return
  }
  await build()
  if (scope.kind === "all") await node("scripts/starter.mjs")
  for (const app of scope.apps) {
    const root = "examples/" + app
    const name = app === "plain" ? "Studio" : app[0].toUpperCase() + app.slice(1)
    const extra = { ledger: "/confirm", fieldnotes: "/new", hello: "/optics", plain: "/invalid" }[
      app
    ]
    await node(cli, "theme", "--root", root, "--check")
    for (const [width, height, mode] of [
      [1200, 760, "light"],
      [390, 844, "dark"],
    ]) {
      const dest = ".flick/evidence/" + mode
      const cases = scope.kind === "all" ? [] : [name + "/default", name + extra]
      mkdirSync(root + "/" + dest, { recursive: true })
      await run(
        process.execPath,
        [
          cli,
          "render",
          ...cases,
          "--root",
          root,
          ...(width < 600 ? ["--mobile"] : []),
          "--mode",
          mode,
          "--width",
          String(width),
          "--height",
          String(height),
          "--output",
          dest,
          "--strict",
          "--json",
        ],
        root + "/" + dest + "/report.json",
      )
      console.log(name + " · " + width + "×" + height + " " + mode + " · " + dest)
    }
  }
}

const summary =
  scope.reason + " · " + [...scope.apps, ...(scope.native ? ["native"] : [])].join(", ")
console.log("Flick · " + summary)
try {
  if (scope.kind !== "none") await (values.render ? render() : check())
  if (values.hosted && process.env.GITHUB_STEP_SUMMARY) {
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      "### " + (values.render ? "Previews" : "Source") + " passed\n\n" + summary + "\n",
    )
  }
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
