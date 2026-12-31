import { existsSync, globSync, readFileSync, realpathSync } from "node:fs"
import { dirname, relative, resolve } from "node:path"
import { apps } from "./scope.mjs"

const text = (path) => readFileSync(path, "utf8")
const json = (path) => JSON.parse(text(path))

function checkLinks() {
  const root = realpathSync(".")
  const docs = globSync(["README.md", "docs/**/*.md", "packages/*/README.md"])
  const errors = []
  for (const file of docs) {
    const source = text(file).replace(/^\x60{3}.*?^\x60{3}[^\n]*/gmsu, "")
    const links = [...source.matchAll(/(!?)\[([^\]\n]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/gu)]
    for (const [tag, name] of source.matchAll(/<(img|source)\b[^>]*>/giu)) {
      const url = /\bsrc(?:set)?="([^"]+)"/iu.exec(tag)?.[1]
      const alt = name === "source" ? name : /\balt="([^"]+)"/iu.exec(tag)?.[1]
      if (url) links.push([tag, "!", alt ?? "", url])
      else errors.push(file + " · missing image path")
    }
    for (const [, image, label, url] of links) {
      if (image && !label.trim()) errors.push(file + " · write alt text for " + url)
      if (url.startsWith("https://") && !image) continue
      const [path] = decodeURIComponent(url).split(/[?#]/u)
      if (!path) continue
      const target = resolve(dirname(file), path)
      if (!existsSync(target) || relative(root, realpathSync(target)).startsWith(".."))
        errors.push(file + " · check " + url)
    }
  }
  if (errors.length) throw new Error(errors.join("\n"))
  console.log(docs.length + " documents · local links and images")
}

function boundaries() {
  for (const path of ["pnpm-lock.yaml", "examples/native/pnpm-lock.yaml"]) {
    const unwanted =
      /(?:^|[\s'"/:@])(?:playwright(?:-core)?|puppeteer(?:-core)?|vitest|jest|jsdom|happy-dom)(?:['"@:/\s]|$)/imu.exec(
        text(path),
      )
    if (unwanted) throw new Error("Unexpected runner in " + path + " · " + unwanted[0].trim())
  }
  const ui = json("packages/ui/package.json")
  const dev = json("packages/dev/package.json")
  if (
    Object.keys({ ...ui.dependencies, ...ui.optionalDependencies }).length ||
    Object.keys(ui.peerDependencies).join() !== "effect"
  )
    throw new Error("Keep the UI runtime dependent only on its Effect peer.")
  for (const manifest of [ui, dev]) {
    if (!manifest.private || manifest.publishConfig?.registry !== "https://npm.pkg.github.com")
      throw new Error("Keep both packages private.")
    if (manifest.peerDependencies.effect !== "4.2.1")
      throw new Error("Review the Effect pin before changing peers.")
    for (const path of Object.values(manifest.exports).flatMap((value) =>
      typeof value === "string" ? [value] : Object.values(value),
    )) {
      const target = resolve("packages", manifest === ui ? "ui" : "dev", path)
      if (!existsSync(target)) throw new Error("Missing packaged export " + path + ".")
    }
  }
}

/** Read existing imports from the apps. No second parser in Flick's guard. */
async function coverage() {
  const { parseSync } = await import("vite")
  const { catalog } = await import("../packages/dev/dist/registry.js")
  const names = Object.keys(await import("../packages/ui/dist/index.js"))
  const entries = catalog.map((item) => item.name)
  if (names.sort().join() !== entries.sort().join())
    throw new Error("Catalog and public UI exports differ.")
  const used = new Set()
  for (const file of globSync(apps.map((name) => "examples/" + name + "/src/**/*.{ts,tsx}"))) {
    const { module, errors } = parseSync(file, text(file))
    if (errors.length) throw new Error(file + " · " + errors[0].message)
    for (const statement of [...module.staticImports, ...module.staticExports]) {
      for (const entry of statement.entries) {
        const source = (entry.moduleRequest ?? statement.moduleRequest)?.value
        if (["@flick/ui", "@flick/ui/button"].includes(source) && !entry.isType)
          used.add(entry.importName.name)
      }
    }
  }
  const missing = names.filter((name) => name !== "Unsafe" && !used.has(name))
  if (missing.length)
    throw new Error("Add a real consuming example for " + missing.join(", ") + ".")
  console.log(names.length - 1 + " components · catalog matches public exports")
}

export async function structure(docsOnly = false) {
  checkLinks()
  boundaries()
  if (!docsOnly) await coverage()
}
