import { spawnSync } from "node:child_process"
import { createHash } from "node:crypto"
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs"
import { createRequire } from "node:module"
import { tmpdir } from "node:os"
import { basename, dirname, join } from "node:path"
import { fileURLToPath, pathToFileURL } from "node:url"
import { parseArgs } from "node:util"
import { inspectBundle } from "./size/inspect.mjs"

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

function pack(name) {
  const directory = join(root, "packages", name)
  const manifest = json(join(directory, "package.json"))
  if (
    manifest.private !== true ||
    manifest.publishConfig?.registry !== "https://npm.pkg.github.com" ||
    manifest.peerDependencies.effect !== effect
  )
    throw new Error(`Check private distribution and the Effect peer for ${manifest.name}.`)
  const artifact = JSON.parse(
    run(directory, "pnpm", ["pack", "--pack-destination", output, "--json"]),
  )
  const paths = new Set(artifact.files.map(({ path }) => "./" + path))
  const exports = Object.values(manifest.exports).flatMap((entry) =>
    typeof entry === "string" ? entry : Object.values(entry),
  )
  // The optional font's binary and license are assets next to its exported CSS.
  if (name === "ui") exports.push("./dist/fonts/Allo.woff2", "./dist/fonts/OFL.txt")
  for (const path of [...exports, ...Object.values(manifest.bin ?? {})]) {
    if (!paths.has(path)) throw new Error(`Missing ${path} in ${manifest.name}. Run pnpm build.`)
  }
  const file = basename(artifact.filename)
  const data = readFileSync(join(output, file))
  console.log(`Packed .flick/packages/${file} · ${data.length} bytes`)
  return { file, bytes: data.length, sha256: createHash("sha256").update(data).digest("hex") }
}

function install(app, packages) {
  for (const { file } of Object.values(packages)) copyFileSync(join(output, file), join(app, file))
  const manifest = join(app, "package.json")
  save(manifest, {
    name: "dinner",
    private: true,
    type: "module",
    packageManager: workspace.packageManager,
    dependencies: { "@flick/ui": "file:./" + packages.ui.file, effect },
    devDependencies: {
      "@flick/dev": "file:./" + packages.dev.file,
      "@types/node": workspace.devDependencies["@types/node"],
      typescript: "5.9.3",
      vite: "8.3.7",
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
  if (local("effect/package.json").version !== effect)
    throw new Error("Expected Effect " + effect + " in the consuming app.")
  for (const name of ["@flick/ui", "@flick/dev"]) {
    const path = local.resolve(name + "/package.json")
    if (read(path).includes('"workspace:')) throw new Error(`Unresolved workspace link in ${name}.`)
    if (createRequire(path).resolve("effect/package.json") !== local.resolve("effect/package.json"))
      throw new Error(`${name} resolved a separate Effect runtime.`)
  }
  return local
}

function scaffold(app, flick) {
  run(app, flick, ["init", "--locale", "en", "--currency", "KWD"])
  const config = join(app, "flick.config.json")
  const starter = join(app, "mocks/Starter.preview.ts")
  const theme = join(app, "flick.theme.css")
  const locale = join(app, "flick.locale.ts")
  const catalogs = languages.map((tag) => join(app, "mocks/locales", tag + ".json"))
  const project = json(config)
  const schema = json(join(app, project.$schema))
  if (!schema.properties?.theme || !schema.properties?.locale)
    throw new Error("The starter is missing its theme or locale schema.")
  if (project.locale?.default !== "en" || project.locale.currency !== "KWD")
    throw new Error("The starter did not adopt the selected language and currency.")
  run(app, flick, ["theme", "--check"])
  const family = "Allo, Allo Fallback, ui-rounded, system-ui, sans-serif"
  project.theme = {
    name: "dinner",
    font: family,
    display: family,
    typography: { display: 34, displayWeight: 720 },
    controlShape: "pill",
    density: "compact",
    radius: 14,
  }
  project.locale.supported = languages
  project.components = [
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
  save(config, project)
  writeFileSync(starter, read(starter) + "\n// Local dinner preview.\n")
  run(app, flick, ["theme"])
  const files = [config, starter, theme, locale, ...catalogs]
  const edited = files.map(read)
  run(app, flick, ["init"])
  if (files.some((file, index) => read(file) !== edited[index]))
    throw new Error("Repeated flick init changed local edits.")
  run(app, flick, ["theme", "--check"])
  const preferred = JSON.parse(run(app, flick, ["inspect", "Inline", "--json"]))
  if (preferred.name !== "OrderActions" || preferred.from !== "./order.js")
    throw new Error("Expected the project action layout for Inline.")
}

function checkConsumer(app, flick) {
  const copy = (template, path) =>
    copyFileSync(join(root, "scripts/consumer", template), join(app, path))
  for (const directory of ["src", "locales"]) mkdirSync(join(app, directory), { recursive: true })
  copy("index.html", "index.html")
  copy("tsconfig.json", "tsconfig.json")
  copy("declarations.ts.txt", "declarations.ts")
  copy("main.ts.txt", "src/main.ts")
  copy("order.ts.txt", "src/order.ts")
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
    // Three app modules, a stylesheet, a starter and two sets of three translations.
    if (result.scope !== "full" || result.files !== 11 || !Array.isArray(result.diagnostics))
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

function verifyFont(app, local, files) {
  const directory = dirname(local.resolve("@flick/ui/allo.css"))
  const license = read(join(directory, "OFL.txt"))
  if (
    !license.includes("Josh Puckett") ||
    !license.includes("Inter Project Authors") ||
    !license.includes("SIL OPEN FONT LICENSE Version 1.1")
  )
    throw new Error("Keep both font copyright notices and the OFL in the UI archive.")

  const packaged = readFileSync(join(directory, "Allo.woff2"))
  const font = files.find(({ name }) => name.endsWith(".woff2"))
  if (
    !font ||
    packaged.toString("ascii", 0, 4) !== "wOF2" ||
    !packaged.equals(readFileSync(join(app, "dist", font.name)))
  )
    throw new Error("Expected the packed Allo WOFF2 in the app output.")

  const css = files
    .filter(({ name }) => name.endsWith(".css"))
    .map(({ name }) => read(join(app, "dist", name)))
    .join("\n")
  for (const part of [
    basename(font.name),
    "Allo Fallback",
    "Noto Sans Arabic",
    "size-adjust:",
    "ascent-override:",
    "descent-override:",
    "line-gap-override:",
  ]) {
    if (!css.includes(part)) throw new Error("Missing Allo font or fallback in built CSS · " + part)
  }
  return font.bytes
}

async function production(app, local) {
  const { build, version } = await import(pathToFileURL(local.resolve("vite")))
  const result = await build({ root: app, configFile: false, envDir: false, logLevel: "warn" })
  const bundle = inspectBundle(result, app)
  if (bundle.violations.length)
    throw new Error("Unexpected modules: " + bundle.violations.join(", "))
  for (const id of [
    "@flick/ui/dist/button.js",
    "@flick/ui/dist/icon.js",
    "@flick/ui/dist/icons.js",
    "@flick/ui/dist/fonts/allo.css",
    "@flick/ui/dist/styles.css",
    "@flick/ui/dist/locale.js",
    "@flick/ui/dist/money.js",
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
  const fontBytes = verifyFont(app, local, bundle.files)
  console.log(
    `Vite ${version} · ${bundle.js.bytes} JS bytes · ${bundle.css.bytes} CSS bytes · ${fontBytes} WOFF2 bytes`,
  )
  return { version, ...bundle }
}

const { values } = parseArgs({ options: { "pack-only": { type: "boolean" } } })
mkdirSync(output, { recursive: true })
rmSync(report, { force: true })
const packages = { ui: pack("ui"), dev: pack("dev") }
if (!values["pack-only"]) {
  const app = realpathSync(mkdtempSync(join(tmpdir(), "flick consumer-")))
  try {
    const local = install(app, packages)
    const flick = join(app, "node_modules/.bin/flick")
    const guard = checkConsumer(app, flick)
    const typescript = declarations(app)
    const vite = await production(app, local)
    const pnpm = run(root, "pnpm", ["--version"]).trim()
    save(report, { node: process.version, pnpm, effect, packages, guard, typescript, vite })
    console.log("Verified installed tarballs · .flick/packages/preflight.json")
  } finally {
    rmSync(app, { force: true, recursive: true })
  }
}
