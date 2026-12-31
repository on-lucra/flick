import { parseArgs } from "node:util"
import { resolve } from "node:path"
import { language, loadProject } from "./config.js"
import { filesFor, themeFile } from "./files.js"
import type { CaptureOptions, Diagnostic, Project } from "./types.js"

const help = `Flick · Effect UI 4.2.1

  check [paths]   Check UI and copy. Add --changed or --strict.
  theme           Generate flick.theme.css. Use --check for freshness.
  dev             Browse local previews. Set --port to choose a port.
  render [case]   Save one PNG or all previews. Set --output to choose a path.
  verify [case]   Inspect previews without writing images.

  --root <dir>    Project directory. Paths are relative to this directory.
  --json          Machine-readable output.
  --width 1200    Viewport width. Set height with --height 760.
  --mode light    light | dark | system
  --locale en     Language tag. Use --motion to allow animation.
  --timeout 15000 Readiness deadline in ms. Set --browser for Chrome.
  --force         Allow replacing an existing theme or image.

Use Node 24.10+ and Chrome for rendering. Exit 1 for findings, 2 for usage or tool errors.`

const argv = process.argv.slice(2)
let json = argv.includes("--json")
function print(value: unknown, text: string) {
  console.log(json ? JSON.stringify(value) : text)
}

function integer(
  name: string,
  raw: string | undefined,
  otherwise: number,
  min: number,
  max: number,
) {
  if (raw === undefined) return otherwise
  const n = Number(raw)
  if (!/^\d+$/u.test(raw) || !Number.isSafeInteger(n) || n < min || n > max)
    throw new Error("--" + name + " expects " + min + " to " + max + ".")
  return n
}

function report(diagnostics: Diagnostic[], strict: boolean) {
  if (diagnostics.some((diagnostic) => strict || diagnostic.severity === "error"))
    process.exitCode = 1
  return diagnostics.map(
    (d) =>
      d.file +
      ":" +
      d.line +
      ":" +
      d.column +
      "  " +
      d.severity +
      "  " +
      d.rule +
      "  " +
      d.message +
      " " +
      d.hint,
  )
}

function overrides(project: Project) {
  return [
    ...Object.entries(project.rules).map(([name, level]) => name + " = " + level),
    ...project.exceptions.map(
      (e) => e.file + (e.key ? "#" + e.key : "") + " · " + e.rule + " · " + e.reason,
    ),
  ]
}

const bool = { type: "boolean" } as const
const str = { type: "string" } as const
const flags = {
  check: ["changed", "strict"],
  theme: ["check", "force"],
  dev: ["port"],
  render: [
    "output",
    "width",
    "height",
    "mode",
    "locale",
    "motion",
    "timeout",
    "browser",
    "strict",
    "force",
  ],
  verify: ["width", "height", "mode", "locale", "motion", "timeout", "browser", "strict"],
} satisfies Record<string, string[]>

async function main() {
  const {
    positionals: [command, ...paths],
    values: v,
  } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      root: str,
      help: { type: "boolean", short: "h" },
      json: bool,
      changed: bool,
      strict: bool,
      check: bool,
      force: bool,
      output: str,
      width: str,
      height: str,
      mode: str,
      locale: str,
      motion: bool,
      timeout: str,
      browser: str,
      port: str,
    },
  })
  json = v.json ?? false
  if (!command || v.help || command === "help") return print({ help }, help)
  if (!Object.hasOwn(flags, command))
    throw new Error("Unknown command " + command + ". Run flick --help.")
  const allowed = flags[command as keyof typeof flags]
  for (const key of Object.keys(v)) {
    if (!["root", "json", "help"].includes(key) && !allowed.includes(key))
      throw new Error("Remove --" + key + " from flick " + command + ".")
  }
  if (command !== "check" && paths.length > (command === "render" || command === "verify" ? 1 : 0))
    throw new Error("Unexpected argument for flick " + command + ".")
  const root = resolve(v.root ?? ".")
  const project = loadProject(root)
  if (command === "theme") {
    const result = themeFile(project, v.check, v.force)
    return print(result, (result.changed ? "Wrote " : "Current ") + result.file)
  }
  const policy = overrides(project)
  if (command === "check") {
    const { files, scope } = await filesFor(project, paths, v.changed)
    const diagnostics = files.length ? await (await import("./guard.js")).check(project, files) : []
    const summary = files.length
      ? files.length +
        " file" +
        (files.length === 1 ? "" : "s") +
        " · " +
        diagnostics.length +
        " findings"
      : "No changed sources."
    const lines = report(diagnostics, !!v.strict)
    return print(
      { scope, files: files.length, policy, diagnostics },
      [...policy, ...lines, summary].join("\n"),
    )
  }
  const mode = v.mode ?? "light"
  if (mode !== "light" && mode !== "dark" && mode !== "system")
    throw new Error("Use --mode light, dark or system.")
  const id = paths[0]
  if (id !== undefined && !id.trim()) throw new Error("Choose a named case.")
  const output =
    v.output ?? (id ? ".flick/" + id.replace(/[^a-zA-Z0-9._-]+/gu, "-") + ".png" : ".flick/renders")
  const abort = new AbortController()
  const options: CaptureOptions = {
    width: integer("width", v.width, 1200, 160, 4096),
    height: integer("height", v.height, 760, 120, 4096),
    mode,
    locale: language(v.locale ?? project.copy.locale ?? "en", "--locale"),
    reducedMotion: !v.motion,
    timeout: integer("timeout", v.timeout, 15_000, 100, 120_000),
    signal: abort.signal,
    force: !!v.force,
    ...(v.browser ? { browser: v.browser } : {}),
    ...(id ? { id } : {}),
    ...(command === "render" ? { output } : {}),
  }
  const port = integer("port", v.port, 0, 1, 65535)
  const { serve } = await import("./preview.js")
  const server = await serve(project, { port })
  const stop = () => abort.abort()
  process.once("SIGINT", stop)
  process.once("SIGTERM", stop)
  try {
    if (command === "dev") {
      print({ url: server.url }, server.url)
      await new Promise<void>((done) =>
        abort.signal.addEventListener("abort", () => done(), { once: true }),
      )
      return
    }
    const { capture } = await import("./capture.js")
    const results = await capture(project, server, options)
    const lines = results.flatMap((result) => [
      result.id +
        " · " +
        result.width +
        "×" +
        result.height +
        " · " +
        result.elapsedMs +
        " ms" +
        (result.output ? " · " + result.output : ""),
      ...report(result.diagnostics, !!v.strict),
    ])
    print({ results, policy }, [...policy, ...lines].join("\n"))
  } finally {
    process.off("SIGINT", stop)
    process.off("SIGTERM", stop)
    await server.close()
  }
}

try {
  await main()
} catch (error) {
  const message = error instanceof Error ? error.message : "Flick failed."
  if (json) console.log(JSON.stringify({ error: message }))
  else console.error("Flick · " + message)
  process.exitCode = 2
}
