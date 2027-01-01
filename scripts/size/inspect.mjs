import { realpathSync } from "node:fs"
import { createRequire } from "node:module"
import { dirname, isAbsolute, join, relative } from "node:path"
import { gzipSync } from "node:zlib"

// Vite injects these into production chunks. Its CLI and dev client stay out.
const helpers = new Set([
  "\0vite/modulepreload-polyfill.js",
  "\0vite/preload-helper.js",
  "\0rolldown/runtime.js",
])
const effectTools =
  /\/(?:cli|devtools|testing)\/|\/(?:devOn|hotOn|testCommits|testFocus|caseRun|HtmlServerVite|MarkdownVite)\.js$/
const localTools =
  /(?:^|[\W_])(?:dev|devtools|guard|cli|workbench|previews?|fixtures?|mocks?|cases?|tests?|testing|native)(?:$|[\W_])/i

// Resolve through the consumer. This works for both workspace links and tarballs
// and rejects a second copy of Effect elsewhere in the dependency tree.
function identify(appRoot, violations, example, requireRuntime) {
  const root = realpathSync(appRoot)
  const require = createRequire(join(root, "package.json"))
  const dist = (name) =>
    dirname(require.resolve(`${name}/package.json`)).replaceAll("\\", "/") + "/dist/"
  const effect = requireRuntime || example ? dist("effect") : undefined
  const core = dist("@flick/core")
  const ui = example ? dist("@flick/example-ui") : undefined
  const fonts = example ? join(root, "../fonts/").replaceAll("\\", "/") : undefined
  return (id) => {
    if (helpers.has(id)) return id.slice(1)
    const file = id.replaceAll("\\", "/")
    if (!isAbsolute(file)) {
      violations.add(file)
      return file
    }
    if (effect && file.startsWith(effect)) {
      const name = "effect/dist/" + file.slice(effect.length)
      if (effectTools.test(name.split("?")[0])) violations.add(name)
      return name
    }
    const name = file.startsWith(core)
      ? "@flick/core/dist/" + file.slice(core.length)
      : ui && file.startsWith(ui)
        ? "@flick/example-ui/dist/" + file.slice(ui.length)
        : fonts && file.startsWith(fonts)
          ? "examples/fonts/" + file.slice(fonts.length)
          : relative(root, file).replaceAll("\\", "/")
    const words = name.replace(/([a-z])([A-Z])/g, "$1-$2")
    if (
      name.startsWith("../") ||
      name.includes("node_modules/") ||
      name.split("?")[0] === "@flick/core/dist/theme.js" ||
      localTools.test(words)
    ) {
      violations.add(name)
    }
    return name
  }
}

/** Sum each response separately and inspect the modules retained after tree shaking. */
export function inspectBundle(result, appRoot, { requireRuntime = true, example = false } = {}) {
  const output = [result].flat().flatMap((bundle) => bundle.output)
  const emitted = new Set(output.map((file) => file.fileName))
  const violations = new Set()
  const identifyModule = identify(appRoot, violations, example, requireRuntime)
  const modules = new Set()
  const js = { bytes: 0, gzip: 0 }
  const css = { bytes: 0, gzip: 0 }
  const files = output.map((file) => {
    const chunk = file.type === "chunk"
    if (chunk) {
      for (const id of Object.keys(file.modules)) modules.add(identifyModule(id))
      for (const specifier of [...file.imports, ...file.dynamicImports]) {
        if (!emitted.has(specifier)) violations.add(specifier)
      }
    }
    const data = chunk ? file.code : file.source
    const bytes = Buffer.byteLength(data)
    const gzip = gzipSync(data).length
    const total = chunk ? js : file.fileName.endsWith(".css") ? css : undefined
    if (total) {
      total.bytes += bytes
      total.gzip += gzip
    }
    return { name: file.fileName, bytes, gzip }
  })
  if (!js.bytes) violations.add("Empty JavaScript bundle")
  if (requireRuntime && ![...modules].some((id) => id.startsWith("effect/dist/")))
    violations.add("Missing bundled Effect runtime")
  return { js, css, files, modules: [...modules].sort(), violations: [...violations].sort() }
}
