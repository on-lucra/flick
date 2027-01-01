import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { cpus, release } from "node:os"
import { join, resolve } from "node:path"
import effect from "effect/package.json" with { type: "json" }
import { build, normalizePath, version as vite } from "vite"
import { inspectBundle } from "./size/inspect.mjs"
import { apps as examples } from "./scope.mjs"

const selected = [...new Set(process.argv.slice(2))]
if (selected.some((name) => !examples.includes(name))) {
  throw new Error("Use node scripts/size.mjs [ledger] [fieldnotes] [hello] [plain]")
}
const root = resolve(import.meta.dirname, "..")
const output = join(root, ".flick", "size.json")
const limits = {
  addedJsGzipExclusive: 5 * 1024,
  cssGzipInclusive: 12 * 1024,
  moneyGzipInclusive: 1536,
  localeGzipInclusive: 3072,
  iconGzipInclusive: 1024,
  validationGzipInclusive: 3072,
  fontBytesInclusive: 100 * 1024,
}
const failures = []
process.env.NODE_ENV = "production"
rmSync(output, { force: true })

// Resolve an in-memory entry from a real consumer, through the public export map.
function buttonEntry(appRoot, specifier) {
  const entry = normalizePath(join(appRoot, "button-size.mjs"))
  const kit = specifier === "effect/ui/kit/Button"
  const action = kit
    ? 'Button(h, { props: { type: "button", disabled }, onPress }).children(label)'
    : "Button(h, { label, disabled, onPress })"
  const code = `
    import { Effect, Layer, Schema } from "effect"
    import { UiSchema } from "effect/ui"
    import { BrowserHost, Html } from "effect/ui/html"
    import { Button } from "${specifier}"
    ${kit ? "" : 'import "@flick/example-ui/styles.css"'}

    const Message = UiSchema.TaggedEnum({ Save: {} })
    const Page = Html.component({
      name: "Save",
      model: Schema.Struct({ saved: Schema.Boolean }),
      message: Message,
    }).make({
      init: () => ({ saved: false }),
      update: { Save: () => ({ saved: true }) },
      view: (h, { saved }) => {
        const label = saved ? "Saved" : "Save"
        const disabled = saved
        const onPress = Message.Save()
        return h.main.attr("data-flick", "").children(${action})
      },
    })
    Effect.runFork(Layer.launch(BrowserHost.mount(Page, {}, document.body)))
  `
  return {
    name: "flick-button-size",
    resolveId: (id) => (id === entry ? entry : null),
    load: (id) => (id === entry ? code : null),
    config: () => ({ build: { rolldownOptions: { input: entry } } }),
  }
}

async function measure(app, specifier) {
  const appRoot = join(root, "examples", app)
  const result = await build({
    root: appRoot,
    configFile: false,
    envDir: false,
    mode: "production",
    logLevel: "warn",
    build: { write: false, minify: true, cssMinify: true, reportCompressedSize: false },
    plugins: specifier ? [buttonEntry(appRoot, specifier)] : [],
  })
  const kit = app !== "plain"
  const bundle = inspectBundle(result, appRoot, { example: kit, requireRuntime: kit })
  const name = specifier ?? app
  for (const id of bundle.violations) failures.push(`${name} includes ${id}`)
  if (!kit) {
    if (!bundle.modules.includes("@flick/core/dist/validation.js"))
      failures.push("Plain example dropped validation.")
    if (bundle.modules.some((id) => /^(?:effect|@flick\/example-ui)\//.test(id)))
      failures.push("Plain example bundles a UI runtime.")
    return bundle
  }
  const required = ["effect/dist/ui/html/BrowserHost.js", "effect/dist/ui/kit/Button.js"]
  if (specifier === "effect/ui/kit/Button") {
    if (bundle.modules.some((id) => id.startsWith("@flick/"))) {
      failures.push("The kit baseline includes Flick")
    }
  } else {
    required.push("@flick/example-ui/dist/button.js", "@flick/example-ui/dist/styles.css")
    if (!bundle.css.bytes) failures.push(`${name} emitted no styles`)
  }
  for (const id of required) {
    if (!bundle.modules.includes(id)) failures.push(`${name} is missing ${id}`)
  }
  return bundle
}

// Measure each isolated import as a standalone ES module. A host supplies the
// HTML builder for a view. These entries can be consumed without bundling Effect.
async function standaloneEntry(app, name, code, exports) {
  const appRoot = join(root, "examples", app)
  const entry = normalizePath(join(appRoot, name + "-size.mjs"))
  const result = await build({
    root: appRoot,
    configFile: false,
    envDir: false,
    logLevel: "warn",
    build: {
      write: false,
      minify: true,
      reportCompressedSize: false,
      lib: { entry, formats: ["es"], fileName: name },
    },
    plugins: [
      {
        name: "flick-" + name + "-size",
        resolveId: (id) => (id === entry ? entry : null),
        load: (id) => (id === entry ? code : null),
      },
    ],
  })
  const bundle = inspectBundle(result, appRoot, {
    requireRuntime: false,
    example: name === "icon" || name === "money",
  })
  const retained = [result]
    .flat()
    .flatMap(({ output }) =>
      output.flatMap((file) => (file.type === "chunk" && file.isEntry ? file.exports : [])),
    )
  for (const symbol of exports)
    if (!retained.includes(symbol)) failures.push(name + " dropped " + symbol)
  for (const id of bundle.violations) failures.push(name + " includes " + id)
  if (bundle.modules.some((id) => id.startsWith("effect/")) || bundle.css.bytes)
    failures.push(name + " bundles an unnecessary runtime or stylesheet")
  if (bundle.js.gzip > limits[name + "GzipInclusive"])
    failures.push(name + " exceeds its gzip budget at " + bundle.js.gzip + " B")
  return bundle
}

const consumer = selected.find((name) => name !== "plain") ?? examples[0]
const kit = await measure(consumer, "effect/ui/kit/Button")
const main = await measure(consumer, "@flick/example-ui")
const subpath = await measure(consumer, "@flick/example-ui/button")
for (const [name, bundle] of Object.entries({ main, subpath })) {
  if (
    bundle.modules.some((id) =>
      /@flick\/(?:example-ui|core)\/dist\/(?:icon|icons|locale|money|currency)\.js|\/fonts\//u.test(
        id,
      ),
    ) ||
    bundle.files.some((file) => /\.woff2?$/u.test(file.name))
  )
    failures.push("The plain Button includes font, icon or locale assets.")
  bundle.addedJsGzip = bundle.js.gzip - kit.js.gzip
  if (bundle.addedJsGzip >= limits.addedJsGzipExclusive) {
    failures.push(`Button (${name}) adds ${bundle.addedJsGzip} B gzip. Keep it below 5 KiB.`)
  }
}
const styleGzip = Math.max(main.css.gzip, subpath.css.gzip)
if (styleGzip > limits.cssGzipInclusive) {
  failures.push(`Example kit CSS is ${styleGzip} B gzip. Limit to 12 KiB.`)
}
const narrowModules = new Set(subpath.modules)
for (const id of main.modules) {
  if (!narrowModules.has(id)) failures.push(`Named Button import also bundles ${id}`)
}
console.log(
  `Example button gzip JS · kit ${kit.js.gzip} B · main ${main.js.gzip} B (+${main.addedJsGzip}) · subpath ${subpath.js.gzip} B (+${subpath.addedJsGzip})`,
)
console.log(`Example kit CSS · ${main.css.bytes} B minified · ${main.css.gzip} B gzip`)

const money = await standaloneEntry(
  consumer,
  "money",
  'export { Money } from "@flick/example-ui"',
  ["Money"],
)
const locale = await standaloneEntry(consumer, "locale", 'export * from "@flick/core/locale"', [
  "createLocale",
  "direction",
  "formatMoney",
  "messages",
])
console.log("Standalone gzip JS · Money " + money.js.gzip + " B · locale " + locale.js.gzip + " B")
const icon = await standaloneEntry(
  consumer,
  "icon",
  'export { Icon } from "@flick/example-ui"; export { arrowRight } from "@flick/example-ui/icons"',
  ["Icon", "arrowRight"],
)
console.log("Icon and one arrow · " + icon.js.gzip + " B gzip")
const validation = await standaloneEntry(
  "plain",
  "validation",
  'export { attachValidation } from "@flick/core/validation"',
  ["attachValidation"],
)
console.log("Optional form validation · " + validation.js.gzip + " B gzip")
const apps = {}
for (const app of selected.length ? selected : examples) {
  const bundle = await measure(app)
  const fonts = bundle.files.filter((file) => /\.woff2?$/u.test(file.name))
  if (app === "plain") {
    if (fonts.length) failures.push("Plain example should use system fonts.")
  } else if (fonts.length !== 1 || fonts.some((file) => file.bytes > limits.fontBytesInclusive))
    failures.push(app + " should use one local font under 100 KiB.")
  apps[app] = bundle
  console.log(
    `${app} gzip · JS ${bundle.js.gzip} B · CSS ${bundle.css.gzip} B · ${bundle.modules.length} modules`,
  )
}

const report = {
  system: {
    cpu: cpus()[0]?.model,
    arch: process.arch,
    platform: process.platform,
    release: release(),
  },
  versions: { node: process.version, zlib: process.versions.zlib, vite, effect: effect.version },
  limits,
  button: { consumer, kit, main, subpath },
  money,
  locale,
  validation,
  icon,
  apps,
  failures,
}
mkdirSync(join(root, ".flick"), { recursive: true })
writeFileSync(output, JSON.stringify(report, null, 2) + "\n")
if (failures.length) {
  console.error(failures.join("\n"))
  process.exitCode = 1
} else {
  console.log("No development modules · .flick/size.json")
}
