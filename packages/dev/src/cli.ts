import { parseArgs } from "node:util"
import { resolve } from "node:path"
import { language, loadProject } from "./config.js"
import { filesFor } from "./files.js"
import { themeFile } from "./generate.js"
import type { CaptureOptions, Diagnostic, Project } from "./types.js"

const help = `Flick · Effect UI 4.2.1

  init            Create project settings and locale defaults.
  find <intent>   Find a project component or icon.
  inspect <name>  Show the import, props and example.
  mock <name>     Add a case. Use --from src/Profile.ts for an existing screen.
  check [paths]   Check UI and copy. Add --changed or --strict.
  theme           Generate locale defaults and optional tokens. Check with --check.
  dev             Browse local previews. Set --port to choose a port.
  render [cases]  Save PNGs to .flick or --output. Omit cases for all.
  verify [cases]  Inspect previews without writing images.

  --root <dir>    Project directory. Paths are relative to this directory.
  --json          Machine-readable output.
  --width 1200    Viewport width. Set height with --height 760.
  --mode light    light | dark | system
  --locale fr-CA  Language during init or capture. Set --currency CAD at init.
  --text-scale 2  Enlarge text on capture (1–3). Use --motion for animation.
  --timeout 15000 Readiness deadline in ms. Set --browser for Chrome.
  --force         Allow replacing generated settings or an image.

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
      (d.selector ? " · " + d.selector : ":" + d.line + ":" + d.column) +
      (d.key ? " · " + d.key : "") +
      "  " +
      d.severity +
      "  " +
      d.rule +
      "  " +
      d.message +
      (d.excerpt ? " “" + d.excerpt + "”" : "") +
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
  init: ["locale", "currency"],
  find: [],
  inspect: [],
  mock: ["dir", "from"],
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
    "text-scale",
    "timeout",
    "browser",
    "strict",
    "force",
  ],
  verify: [
    "text-scale",
    "width",
    "height",
    "mode",
    "locale",
    "motion",
    "timeout",
    "browser",
    "strict",
  ],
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
      dir: str,
      from: str,
      output: str,
      width: str,
      height: str,
      mode: str,
      locale: str,
      currency: str,
      "text-scale": str,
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
  const allowed: readonly string[] = flags[command as keyof typeof flags]
  for (const key of Object.keys(v)) {
    if (!["root", "json", "help"].includes(key) && !allowed.includes(key))
      throw new Error("Remove --" + key + " from flick " + command + ".")
  }
  const [name] = paths
  if (["init", "dev", "theme"].includes(command) && paths.length)
    throw new Error("Unexpected argument for flick " + command + ".")
  if ((command === "inspect" || command === "mock") && (!name || paths.length !== 1))
    throw new Error("Use flick " + command + " <name>.")
  const root = resolve(v.root ?? ".")
  if (command === "init") {
    const { initialize } = await import("./scaffold.js")
    const result = initialize(root, {
      ...(v.locale !== undefined ? { locale: v.locale } : {}),
      ...(v.currency !== undefined ? { currency: v.currency } : {}),
    })
    return print(
      result,
      result.created.length ? "Created " + result.created.join(", ") : "Already configured.",
    )
  }
  const project = loadProject(root)
  if (command === "mock" && name) {
    const { createMock } = await import("./scaffold.js")
    const result = createMock(project, name, v.dir, v.from)
    return print(result, result.id + " · " + result.file)
  }
  if (command === "find" || command === "inspect") {
    const registry = await import("./registry.js")
    if (command === "inspect" && name) {
      const entry = registry.inspect(project, name)
      const lines = [
        entry.purpose ? entry.name + " · " + entry.purpose : entry.name,
        entry.replaces && "Project choice for " + entry.replaces + " · " + entry.file,
        "import { " + entry.name + ' } from "' + entry.from + '"',
        entry.props,
        entry.example,
        ...(entry.constraints ?? []),
        entry.preview && "Preview · " + entry.preview,
        entry.platforms?.length && "Platforms · " + entry.platforms.join(", "),
        entry.related?.length && "Related · " + entry.related.join(", "),
      ]
      return print(entry, lines.filter(Boolean).join("\n"))
    }
    const query = paths.join(" ").trim()
    const entries = registry.find(project, query)
    return print(
      { entries },
      (query ? entries.slice(0, 6) : entries)
        .map((item) => item.name + " · " + (item.purpose || item.from))
        .join("\n") ||
        (project.components.length
          ? "No matches."
          : "Add components or icons to flick.config.json."),
    )
  }
  if (command === "theme") {
    const result = themeFile(project, v.check, v.force)
    return print(result, (result.changed ? "Wrote " : "Current ") + result.files.join(", "))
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
  const id = paths.length === 1 ? paths[0] : undefined
  if (paths.some((path) => !path.trim()) || new Set(paths).size !== paths.length)
    throw new Error("Choose distinct, named cases.")
  const output =
    v.output ?? (id ? ".flick/" + id.replace(/[^a-zA-Z0-9._-]+/gu, "-") + ".png" : ".flick/renders")
  const abort = new AbortController()
  const textScale = Number(v["text-scale"] ?? 1)
  if (!Number.isFinite(textScale) || textScale < 1 || textScale > 3)
    throw new Error("--text-scale expects a number between 1 and 3.")
  const options: CaptureOptions = {
    textScale,
    width: integer("width", v.width, 1200, 160, 4096),
    height: integer("height", v.height, 760, 120, 4096),
    mode,
    locale: language(v.locale ?? project.locale.default, "--locale"),
    reducedMotion: !v.motion,
    timeout: integer("timeout", v.timeout, 15_000, 100, 120_000),
    signal: abort.signal,
    force: !!v.force,
    ...(v.browser ? { browser: v.browser } : {}),
    ...(id ? { id } : paths.length ? { ids: paths } : {}),
    ...(command === "render" ? { output } : {}),
  }
  const port = integer("port", v.port, 0, 1, 65535)
  const { serve } = await import("./preview.js")
  const serverOptions = { port, hmr: command === "dev" }
  const server = await serve(project, serverOptions)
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
