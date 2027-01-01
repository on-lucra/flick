import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs"
import { dirname, matchesGlob, relative, sep } from "node:path"
import { currency, language, loadProject, sourcePath } from "./config.js"
import { declaresEffect, localFile } from "./files.js"
import { themeFile } from "./generate.js"
import { matchesSource } from "./policy.js"
import type { Project } from "./types.js"

const template = (name: string) =>
  readFileSync(new URL("./templates/" + name, import.meta.url), "utf8")
const defaults = "flick.locale.ts"

function specifier(file: string, target: string) {
  const path = relative(dirname(file), target).split(sep).join("/")
  return path.startsWith(".") ? path : "./" + path
}

export type Renderer = "dom" | "effect"
function view(project: Project, file: string, name: string, renderer: Renderer, from?: string) {
  if (from !== undefined) {
    const path = sourcePath(from.replace(/^\.\//u, ""), "--from", true)
    const source = localFile(project.root, path)
    if (
      !/\.[cm]?[jt]sx?$/iu.test(path) ||
      !lstatSync(source, { throwIfNoEntry: false })?.isFile()
    ) {
      throw new Error("Choose a local module exporting " + name + ".")
    }
    const target = specifier(file, source).replace(/\.([cm]?)tsx?$/iu, ".$1js")
    if (renderer === "dom")
      return [
        'import type { Preview } from "@flick/dev"',
        "import { " + name + " as mount } from " + JSON.stringify(target),
        "",
        "export const previews = {",
        '  default: { name: "' + name + '/default", mount },',
        "} satisfies Record<string, Preview>",
        "",
      ].join("\n")
    return [
      'import { Case } from "effect/ui/testing"',
      "import { " + name + " as Screen } from " + JSON.stringify(target),
      "",
      "export const previews = Case.make(Screen, { default: {} })",
      "",
    ].join("\n")
  }
  if (renderer === "dom")
    return [
      'import type { Preview } from "@flick/dev"',
      "",
      "export const previews = {",
      "  default: {",
      '    name: "' + name + '/default",',
      "    mount(root) {",
      '      const screen = document.createElement("main")',
      '      screen.dataset.flickMock = "true"',
      "      screen.textContent = " + JSON.stringify(name.replace(/([a-z])([A-Z])/g, "$1 $2")),
      "      root.append(screen)",
      "    },",
      "  },",
      "} satisfies Record<string, Preview>",
      "",
    ].join("\n")
  return template("Mock.preview.ts.txt")
    .replace('"__NAME__"', () => JSON.stringify(name))
    .replace('"__LABEL__"', () => JSON.stringify(name.replace(/([a-z])([A-Z])/g, "$1 $2")))
}

function destination(project: Project, name: string, dir?: string) {
  if (
    !/^[A-Za-z][A-Za-z0-9]{0,63}$/u.test(name) ||
    /^(?:aux|con|nul|prn|com\d|lpt\d)$/iu.test(name)
  ) {
    throw new Error("Use a mock name such as Profile with 1–64 letters and digits.")
  }
  const prefixes =
    dir === undefined
      ? [
          "mocks",
          "src/mocks",
          "src",
          ...project.previews.map((pattern) =>
            pattern
              .split("/")
              .slice(0, -1)
              .filter((part) => /^[\w -]+$/u.test(part))
              .join("/"),
          ),
        ]
      : [sourcePath(dir, "--dir", true)]
  for (const prefix of new Set(prefixes)) {
    const path = (prefix ? prefix + "/" : "") + name + ".preview.ts"
    if (
      !project.previews.some((pattern) => matchesGlob(path, pattern)) ||
      !matchesSource(project, path)
    )
      continue
    return { file: localFile(project.root, path), path }
  }
  throw new Error("Choose --dir inside both sources and previews in flick.config.json.")
}

export function createMock(
  project: Project,
  name: string,
  dir?: string,
  from?: string,
  renderer?: Renderer,
) {
  const { file, path } = destination(project, name, dir)
  if (lstatSync(file, { throwIfNoEntry: false }))
    throw new Error(path + " already exists. Choose a new name.")
  const selected = renderer ?? (declaresEffect(project) ? "effect" : "dom")
  const code = view(project, file, name, selected, from)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, code, { flag: "wx" })
  return { file: path, id: name + "/default", renderer: selected }
}

export function initialize(
  directory: string,
  options: { locale?: string; currency?: string } = {},
) {
  const root = realpathSync(directory)
  const config = localFile(root, "flick.config.json")
  const created: string[] = []
  const fresh = !lstatSync(config, { throwIfNoEntry: false })
  if (fresh) {
    const tag = language(options.locale ?? "en-US", "--locale")
    const selected = currency(options.currency ?? "USD")
    const initial = {
      $schema: "./node_modules/@flick/dev/dist/schema.json",
      locale: { default: tag, supported: [tag], currency: selected },
      components: [],
      icons: [],
    }
    if (lstatSync(localFile(root, defaults), { throwIfNoEntry: false }))
      throw new Error(defaults + " already exists. Move it or add flick.config.json manually.")
    writeFileSync(config, JSON.stringify(initial, null, 2) + "\n", { flag: "wx" })
    created.push("flick.config.json")
  }
  const project = loadProject(root)
  if (
    !fresh &&
    ((options.locale !== undefined &&
      language(options.locale, "--locale") !== project.locale.default) ||
      (options.currency !== undefined && currency(options.currency) !== project.locale.currency))
  ) {
    throw new Error("Already configured. Edit locale in flick.config.json, then run flick theme.")
  }
  created.push(...themeFile(project, false, false, true).written)
  return { created }
}
