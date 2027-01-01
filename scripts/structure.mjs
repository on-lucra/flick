import { existsSync, globSync, readFileSync, realpathSync } from "node:fs"
import { dirname, relative, resolve } from "node:path"
import { apps } from "./scope.mjs"

const text = (path) => readFileSync(path, "utf8")
const json = (path) => JSON.parse(text(path))

function checkLinks() {
  const root = realpathSync(".")
  const docs = globSync([
    "README.md",
    "docs/**/*.md",
    "packages/*/README.md",
    "examples/*/README.md",
  ])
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

export function checkDevPeers(dev) {
  if (dev.peerDependencies?.effect !== "4.2.1")
    throw new Error("Review the Effect pin before changing peers.")
  for (const name of ["effect", "vite"]) {
    if (
      !dev.peerDependencies?.[name] ||
      dev.peerDependenciesMeta?.[name]?.optional !== true ||
      dev.dependencies?.[name] ||
      dev.optionalDependencies?.[name]
    )
      throw new Error(`Keep ${name} an optional peer of @flick/dev.`)
  }
}

function boundaries() {
  for (const path of ["pnpm-lock.yaml", "examples/native/pnpm-lock.yaml"]) {
    const unwanted =
      /(?:^|[\s'"/:@])(?:playwright(?:-core)?|puppeteer(?:-core)?|vitest|jest|jsdom|happy-dom)(?:['"@:/\s]|$)/imu.exec(
        text(path),
      )
    if (unwanted) throw new Error("Unexpected runner in " + path + " · " + unwanted[0].trim())
  }
  const core = json("packages/core/package.json")
  const dev = json("packages/dev/package.json")
  if (
    Object.keys({ ...core.dependencies, ...core.optionalDependencies, ...core.peerDependencies })
      .length
  )
    throw new Error("Keep @flick/core dependency-free.")
  checkDevPeers(dev)
  for (const manifest of [core, dev]) {
    if (!manifest.private || manifest.publishConfig?.registry !== "https://npm.pkg.github.com")
      throw new Error("Keep both packages private.")
    const dependencies = {
      ...manifest.dependencies,
      ...manifest.devDependencies,
      ...manifest.peerDependencies,
      ...manifest.optionalDependencies,
    }
    if (Object.hasOwn(dependencies, "@flick/example-ui"))
      throw new Error("Remove the example kit from " + manifest.name)
    for (const path of Object.values(manifest.exports).flatMap((value) =>
      typeof value === "string" ? [value] : Object.values(value),
    )) {
      const target = resolve("packages", manifest === core ? "core" : "dev", path)
      if (!existsSync(target)) throw new Error("Missing packaged export " + path + ".")
    }
  }
}

/** Read existing imports from the apps. No second parser in Flick's guard. */
async function coverage() {
  const { parseSync } = await import("vite")
  const { components, icons } = json("examples/ui/catalog.json")
  const names = Object.keys(await import("../examples/ui/dist/index.js"))
  const glyphs = Object.keys(await import("../examples/ui/dist/icons.js"))
  for (const [exported, catalog] of [
    [names, components],
    [glyphs, icons],
  ]) {
    const entries = catalog.map((item) => item.name)
    if (exported.sort().join() !== entries.sort().join())
      throw new Error("Example catalog and kit exports differ.")
  }
  const used = new Set()
  for (const file of globSync(apps.map((name) => "examples/" + name + "/src/**/*.{ts,tsx}"))) {
    const { module, errors } = parseSync(file, text(file))
    if (errors.length) throw new Error(file + " · " + errors[0].message)
    for (const statement of [...module.staticImports, ...module.staticExports]) {
      for (const entry of statement.entries) {
        const source = (entry.moduleRequest ?? statement.moduleRequest)?.value
        if (["@flick/example-ui", "@flick/example-ui/button"].includes(source) && !entry.isType)
          used.add(entry.importName.name)
      }
    }
  }
  const missing = names.filter((name) => name !== "Unsafe" && !used.has(name))
  if (missing.length)
    throw new Error("Add a real consuming example for " + missing.join(", ") + ".")
  console.log(
    names.length -
      1 +
      " example components and " +
      glyphs.length +
      " icons · catalog matches the example kit",
  )
}

export async function structure(docsOnly = false) {
  checkLinks()
  boundaries()
  if (!docsOnly) await coverage()
}
