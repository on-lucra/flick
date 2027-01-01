import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { basename, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { parseArgs } from "node:util"
import { inspectBundle } from "./size/inspect.mjs"
import { checkDevPeers } from "./structure.mjs"

const root = fileURLToPath(new URL("../", import.meta.url))
const output = join(root, ".flick/packages")
const report = join(output, "preflight.json")
const read = (file) => readFileSync(file, "utf8")
const json = (file) => JSON.parse(read(file))
const save = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + "\n")
const workspace = json(join(root, "package.json"))
const effect = "4.2.1"
const languages = ["en", "fr", "ar"]

function run(cwd, command, args, statuses = [0]) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: "utf8",
    env: { ...process.env, NODE_PATH: "" },
    maxBuffer: 16 * 1024 * 1024,
  })
  if (result.error) throw result.error
  if (result.stderr) process.stderr.write(result.stderr)
  if (!statuses.includes(result.status) || (result.status && !result.stdout.trim())) {
    throw new Error(
      `${basename(command)} ${args.join(" ")} exited ${result.status ?? result.signal}\n${result.stdout}`,
    )
  }
  return result.stdout
}

// Keep this check on the actual archive list. An incremental build can leave
// obsolete assets in dist even when no entry point imports them.
function verifyContents(name, directory, paths) {
  const core = /^\.\/dist\/(?:index|currency|locale|theme|validation)\.(?:js|d\.ts)$/u
  const tool = /^\.\/dist\/(?:(?:guard|capture|preview)\/)?[\w-]+\.(?:js|d\.ts)$/u
  const shell = new Set([
    "./bin/flick.mjs",
    "./dist/schema.json",
    "./dist/templates/Mock.preview.ts.txt",
    "./dist/templates/Dom.preview.ts.txt",
    "./dist/preview/shell.html",
    "./dist/preview/shell.css",
    "./dist/preview/wordmark.svg",
    "./dist/preview/relative.svg",
  ])
  for (const path of paths) {
    if (path === "./README.md" || path === "./package.json" || path === "./LICENSE") continue
    const allowed =
      name === "core"
        ? core.test(path)
        : shell.has(path) ||
          (tool.test(path) && !/\/(?:icons?|components?|starter|examples?)\./iu.test(path))
    if (!allowed) throw new Error("Unexpected file in @flick/" + name + " · " + path)
    const content = read(join(directory, path))
    if (/@flick\/(?:example-ui|ui)\b|@font-face|\bAllo\b|\.woff2?\b/iu.test(content))
      throw new Error("Example dependency in @flick/" + name + " · " + path)
  }
}

function pack(name) {
  const directory = join(root, "packages", name)
  const manifest = json(join(directory, "package.json"))
  if (
    manifest.private !== true ||
    manifest.publishConfig?.registry !== "https://npm.pkg.github.com"
  )
    throw new Error("Check private distribution for " + manifest.name + ".")
  const dependencies = {
    ...manifest.dependencies,
    ...manifest.optionalDependencies,
    ...manifest.peerDependencies,
  }
  if (name === "core" && Object.keys(dependencies).length)
    throw new Error("Keep @flick/core dependency-free.")
  if (name === "dev") checkDevPeers(manifest)
  if (dependencies["@flick/example-ui"] || dependencies["@flick/ui"])
    throw new Error("Remove the example UI dependency from " + manifest.name + ".")
  const artifact = JSON.parse(
    run(directory, "pnpm", ["pack", "--pack-destination", output, "--json"]),
  )
  const paths = new Set(artifact.files.map(({ path }) => "./" + path))
  const exports = Object.values(manifest.exports).flatMap((entry) =>
    typeof entry === "string" ? entry : Object.values(entry),
  )
  verifyContents(name, directory, paths)
  for (const path of [...exports, ...Object.values(manifest.bin ?? {})]) {
    if (!paths.has(path)) throw new Error(`Missing ${path} in ${manifest.name}. Run pnpm build.`)
  }
  const file = basename(artifact.filename)
  const data = readFileSync(join(output, file))
  console.log(`Packed .flick/packages/${file} · ${data.length} bytes`)
  return { file, bytes: data.length, sha256: createHash("sha256").update(data).digest("hex") }
}

function install(app, packages, renderer) {
  const dinner = renderer === "effect"
  mkdirSync(app)
  for (const { file } of Object.values(packages)) copyFileSync(join(output, file), join(app, file))
  const manifest = join(app, "package.json")
  save(manifest, {
    name: dinner ? "dinner" : "portable",
    private: true,
    type: "module",
    packageManager: workspace.packageManager,
    dependencies: { "@flick/core": "file:./" + packages.core.file, ...(dinner && { effect }) },
    devDependencies: {
      "@flick/dev": "file:./" + packages.dev.file,
      typescript: "5.9.3",
      ...(dinner && { "@types/node": workspace.devDependencies["@types/node"], vite: "8.3.7" }),
    },
  })
  // This disposable project has no existing lockfile or workspace links.
  run(app, "pnpm", [
    "install",
    "--ignore-workspace",
    "--ignore-scripts",
    "--config.auto-install-peers=false",
    "--strict-peer-dependencies",
    "--no-frozen-lockfile",
    "--prefer-offline",
  ])
  const local = createRequire(manifest)
  if (dinner && local("effect/package.json").version !== effect)
    throw new Error("Expected Effect " + effect + " in the consuming app.")
  for (const name of ["@flick/core", "@flick/dev"]) {
    const path = local.resolve(name + "/package.json")
    // pnpm can include the workspace license without listing it in pack --json.
    const license = read(join(app, "node_modules", name, "LICENSE"))
    if (json(path).license !== "MIT" || license !== read(join(root, "LICENSE")))
      throw new Error(`Expected the workspace MIT license in ${name}.`)
    if (read(path).includes('"workspace:')) throw new Error(`Unresolved workspace link in ${name}.`)
    if (
      dinner &&
      name === "@flick/dev" &&
      createRequire(path).resolve("effect/package.json") !== local.resolve("effect/package.json")
    )
      throw new Error(`${name} resolved a separate Effect runtime.`)
  }
  return local
}

function copyInto(app) {
  return (template, path) => copyFileSync(join(root, "scripts/consumer", template), join(app, path))
}

function portableConsumer(app, packages) {
  const local = install(app, packages, "portable")
  const dev = createRequire(local.resolve("@flick/dev/package.json"))
  for (const name of ["effect", "vite"]) {
    for (const resolveFrom of [local, dev]) {
      try {
        resolveFrom.resolve(name)
      } catch (error) {
        if (error.code === "MODULE_NOT_FOUND") continue
        throw error
      }
      throw new Error("Unexpected " + name + " in the standalone installation.")
    }
  }
  // Import the public Node and editor entry points, not only the CLI's lazy branches.
  run(app, process.execPath, [
    "--input-type=module",
    "-e",
    'import "@flick/dev"; import "@flick/dev/plugin"',
  ])
  const flick = join(app, "node_modules/.bin/flick")
  run(app, flick, ["init"])
  run(app, flick, ["mock", "Empty"])
  const config = join(app, "flick.config.json")
  const project = json(config)
  project.components = [
    {
      name: "Action",
      role: "Button",
      file: "src/action.ts",
      from: "./action.js",
      alternatives: ["SubmitAction"],
    },
  ]
  save(config, project)
  const copy = copyInto(app)
  mkdirSync(join(app, "src"))
  copy("declarations.ts.txt", "declarations.ts")
  copy("portable/action.ts.txt", "src/action.ts")
  const found = JSON.parse(run(app, flick, ["find", "button", "--json"]))
  const entry = JSON.parse(run(app, flick, ["inspect", "Button", "--json"]))
  if (
    found.entries[0]?.name !== "Action" ||
    entry.name !== "Action" ||
    entry.from !== "./action.js"
  )
    throw new Error("Expected a local Action for Button.")
  function check(stage, status) {
    copy(`portable/${stage}.tsx.txt`, "src/editor.preview.tsx")
    return JSON.parse(run(app, flick, ["check", "--json", "--strict"], [status]))
  }
  const rejected = check("rejected", 1)
  for (const rule of ["raw-control", "copy-length", "duplicate-component"]) {
    if (!rejected.diagnostics.some((d) => d.file === "src/editor.preview.tsx" && d.rule === rule))
      throw new Error(`Missing ${rule} in portable TSX. Received ${JSON.stringify(rejected)}`)
  }
  const corrected = check("corrected", 0)
  if (corrected.files !== 3 || corrected.diagnostics.length)
    throw new Error("Expected a clean standalone check of the corrected sources.")

  const ts = json(join(root, "scripts/consumer/tsconfig.json"))
  ts.compilerOptions.types = []
  ts.compilerOptions.jsx = "react"
  ts.include.push("src/**/*.tsx")
  save(join(app, "tsconfig.json"), ts)
  for (const dir of [root, app])
    run(app, join(dir, "node_modules/.bin/tsc"), [
      "--project",
      "tsconfig.json",
      "--pretty",
      "false",
    ])
  console.log(
    `Standalone CLI, plugin, preview types and JSX · ${rejected.diagnostics.length} issues caught · no Effect or Vite`,
  )
  return { rejected, corrected }
}

function scaffold(app, flick) {
  const existing = new Set(readdirSync(app))
  run(app, flick, ["init", "--locale", "en", "--currency", "KWD"])
  const created = readdirSync(app)
    .filter((file) => !existing.has(file))
    .sort()
  if (created.join() !== "flick.config.json,flick.locale.ts")
    throw new Error("Unexpected files from flick init · " + created.join(", "))
  const config = join(app, "flick.config.json")
  const blank = join(app, "mocks/Empty.preview.ts")
  const preview = join(app, "mocks/Dinner.preview.ts")
  const theme = join(app, "flick.theme.css")
  const locale = join(app, "flick.locale.ts")
  const project = json(config)
  const schema = json(join(app, project.$schema))
  for (const key of ["theme", "locale", "components", "icons", "catalog"])
    if (!schema.properties?.[key]) throw new Error("Missing schema for " + key + ".")
  if (project.locale?.default !== "en" || project.locale.currency !== "KWD")
    throw new Error("Expected the selected language and currency.")
  if (
    project.theme ||
    project.catalog ||
    project.components?.length ||
    project.icons?.length ||
    JSON.parse(run(app, flick, ["find", "--json"])).entries.length
  )
    throw new Error("New projects must start with an empty catalog and no theme.")
  run(app, flick, ["theme", "--check"])
  run(app, flick, ["mock", "Empty"])
  run(app, flick, ["mock", "Dinner", "--from", "src/dinner.ts"])
  if (!read(preview).includes("../src/dinner.js"))
    throw new Error("The Dinner preview should import the project's screen.")
  project.theme = {
    name: "dinner",
    font: "Georgia, serif",
    typography: { title: 22, display: 34, displayWeight: 700 },
    light: { text: "#2b2420", canvas: "#fffaf4" },
    density: "regular",
  }
  project.locale.supported = languages
  const ui = { file: "src/ui.ts", from: "./ui.js" }
  project.components = [
    { ...ui, name: "Card" },
    { ...ui, name: "Inline" },
    { ...ui, name: "Action", role: "Button" },
    { ...ui, name: "TextField", classes: ["dinner-input"] },
    { ...ui, name: "MealIcon", role: "Icon", classes: ["dinner-mark"] },
    {
      name: "OrderActions",
      replaces: "Inline",
      file: "src/order.ts",
      from: "./order.js",
      purpose: "Arrange dinner actions.",
      keywords: ["order", "actions"],
      example: "OrderActions(h, add, reset)",
    },
  ]
  project.icons = [{ name: "plus", from: "./icons.js", file: "src/icons.ts" }]
  save(config, project)
  writeFileSync(preview, read(preview) + "\n// Local dinner preview.\n")
  run(app, flick, ["theme"])
  const files = [config, blank, preview, theme, locale]
  const edited = files.map(read)
  run(app, flick, ["init"])
  if (files.some((file, index) => read(file) !== edited[index]))
    throw new Error("Repeated flick init changed local edits.")
  run(app, flick, ["theme", "--check"])
  for (const [query, name, from, kind] of [
    ["Inline", "OrderActions", "./order.js", "component"],
    ["Button", "Action", "./ui.js", "component"],
    ["plus", "plus", "./icons.js", "icon"],
  ]) {
    const entry = JSON.parse(run(app, flick, ["inspect", query, "--json"]))
    if (entry.name !== name || entry.from !== from || entry.kind !== kind)
      throw new Error("Expected " + name + " from " + from + " for " + query + ".")
  }
}

function checkConsumer(app, flick) {
  const copy = copyInto(app)
  for (const directory of ["src", "locales"]) mkdirSync(join(app, directory), { recursive: true })
  copy("index.html", "index.html")
  copy("tsconfig.json", "tsconfig.json")
  copy("declarations.ts.txt", "declarations.ts")
  copy("main.ts.txt", "src/main.ts")
  copy("dinner.ts.txt", "src/dinner.ts")
  copy("order.ts.txt", "src/order.ts")
  copy("ui.ts.txt", "src/ui.ts")
  copy("icons.ts.txt", "src/icons.ts")
  copy("ar.json.txt", "locales/ar.json")
  scaffold(app, flick)
  function check(stage, status) {
    copy(stage + "/controls.ts.txt", "src/controls.ts")
    copy(stage + "/dinner.css.txt", "src/dinner.css")
    copy(stage + "/en.json.txt", "locales/en.json")
    copy(stage + "/fr.json.txt", "locales/fr.json")
    const args = ["check", "--json"]
    if (!status) args.push("--strict")
    const result = JSON.parse(run(app, flick, args, [status]))
    // Six app modules, a stylesheet, two mocks and three translation files.
    if (result.scope !== "full" || result.files !== 12 || !Array.isArray(result.diagnostics))
      throw new Error("Expected a full consumer check. Received " + JSON.stringify(result))
    return result
  }
  const rejected = check("rejected", 1)
  for (const [file, rule, key] of [
    ["src/controls.ts", "raw-control"],
    ["src/controls.ts", "copy-length"],
    ["src/controls.ts", "raw-surface"],
    ["src/controls.ts", "duplicate-component"],
    ["src/controls.ts", "noncanonical-import"],
    ["src/controls.ts", "raw-icon"],
    ["src/dinner.css", "raw-typography"],
    ["src/dinner.css", "optical-offset"],
    ["src/dinner.css", "field-consistency"],
    ["locales/en.json", "copy-length", "action"],
    ["locales/fr.json", "copy-placeholder", "heading"],
  ]) {
    if (
      !rejected.diagnostics.some(
        (d) =>
          d.file === file && d.rule === rule && d.severity === "error" && (!key || d.key === key),
      )
    )
      throw new Error(`Missing ${rule} in ${file}. Received ${JSON.stringify(rejected)}`)
  }
  const corrected = check("corrected", 0)
  if (corrected.diagnostics.length)
    throw new Error("Expected a clean check of the same consumer files.")
  console.log(
    `Guard caught ${rejected.diagnostics.length} issues · ${corrected.files} files clean after correction`,
  )
  return { rejected, corrected }
}

function declarations(app) {
  const args = ["--project", "tsconfig.json", "--pretty", "false"]
  const current = join(root, "node_modules/.bin/tsc")
  const previous = join(app, "node_modules/.bin/tsc")
  run(app, current, args)
  run(app, previous, [...args, "--skipLibCheck"])

  // Effect 4.2.1 itself triggers variance and depth diagnostics on TS 5.9.
  // With library checks enabled, require byte-for-byte parity with Effect alone.
  const strict = run(app, previous, args, [0, 2])
  const upstream = []
  if (strict) {
    writeFileSync(join(app, "effect-only.ts"), 'import "effect/ui/html"\n')
    save(join(app, "tsconfig.effect.json"), {
      extends: "./tsconfig.json",
      include: ["effect-only.ts"],
    })
    const baseline = run(app, previous, ["-p", "tsconfig.effect.json", "--pretty", "false"], [2])
    if (strict !== baseline) throw new Error("Additional TypeScript 5.9 diagnostics.\n" + strict)
    for (const line of baseline.split("\n").filter((line) => line.includes("error TS"))) {
      const diagnostic = line.match(
        /effect\/dist\/ui\/Component\.d\.ts\(\d+,\d+\): error TS(?:2589|2636):/,
      )
      if (!diagnostic) throw new Error("Unexpected Effect compiler diagnostic.\n" + baseline)
      upstream.push(diagnostic[0])
    }
    if (!upstream.length) throw new Error(baseline)
  }
  const versions = [current, previous].map((tsc) =>
    run(app, tsc, ["--version"])
      .trim()
      .replace(/^Version /, ""),
  )
  console.log(
    `TypeScript ${versions.join(" and ")} · ${upstream.length} upstream diagnostics on 5.9 with library checks`,
  )
  return { versions, upstream }
}

async function production(app, local) {
  const { build, version } = await import(pathToFileURL(local.resolve("vite")))
  const result = await build({ root: app, configFile: false, envDir: false, logLevel: "warn" })
  const bundle = inspectBundle(result, app)
  if (bundle.violations.length)
    throw new Error("Unexpected modules: " + bundle.violations.join(", "))
  for (const id of [
    "@flick/core/dist/locale.js",
    "@flick/core/dist/currency.js",
    "src/dinner.ts",
    "src/ui.ts",
    "src/icons.ts",
    "flick.theme.css",
    "flick.locale.ts",
    "src/dinner.css",
    ...languages.map((tag) => "locales/" + tag + ".json"),
  ]) {
    if (!bundle.modules.includes(id)) throw new Error("Missing production module " + id)
  }
  if (!bundle.css.bytes) throw new Error("Empty production CSS.")
  for (const file of bundle.files) {
    if (statSync(join(app, "dist", file.name)).size !== file.bytes)
      throw new Error("Unexpected production output size for " + file.name)
  }
  const css = bundle.files
    .filter(({ name }) => name.endsWith(".css"))
    .map(({ name }) => read(join(app, "dist", name)))
    .join("\n")
  if (!css.includes("Georgia") || !css.includes(".dinner-ticket"))
    throw new Error("Missing project-owned typography or component styles.")
  for (const [, token] of read(join(app, "src/dinner.css")).matchAll(/var\((--fl-[\w-]+)\)/gu))
    if (!css.includes(token + ":")) throw new Error("Missing project token " + token + ".")
  if (
    /@font-face|\bAllo\b|\.woff2?\b/iu.test(css) ||
    bundle.files.some(({ name }) => /\.(?:woff2?|ttf|otf|eot)$/iu.test(name))
  )
    throw new Error("Unexpected font in the consuming app.")
  console.log(
    `Vite ${version} · ${bundle.js.bytes} JS bytes · ${bundle.css.bytes} CSS bytes · no bundled fonts`,
  )
  return { version, ...bundle }
}

const { values } = parseArgs({ options: { "pack-only": { type: "boolean" } } })
mkdirSync(output, { recursive: true })
rmSync(report, { force: true })
// The CI artifact glob includes every tarball in this generated directory.
for (const file of readdirSync(output, { withFileTypes: true })) {
  if (file.isFile() && /^flick-ui-\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?\.tgz$/iu.test(file.name))
    rmSync(join(output, file.name))
}
const packages = { core: pack("core"), dev: pack("dev") }
if (!values["pack-only"]) {
  const temp = realpathSync(mkdtempSync(join(tmpdir(), "flick consumer-")))
  try {
    const portable = portableConsumer(join(temp, "portable"), packages)
    const app = join(temp, "dinner")
    const local = install(app, packages, "effect")
    const flick = join(app, "node_modules/.bin/flick")
    const guard = checkConsumer(app, flick)
    const typescript = declarations(app)
    const vite = await production(app, local)
    const pnpm = run(root, "pnpm", ["--version"]).trim()
    save(report, {
      node: process.version,
      pnpm,
      effect,
      packages,
      portable,
      guard,
      typescript,
      vite,
    })
    console.log("Verified installed tarballs · .flick/packages/preflight.json")
  } finally {
    rmSync(temp, { force: true, recursive: true })
  }
}
