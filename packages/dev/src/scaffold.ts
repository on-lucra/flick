import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs"
import { dirname, join, matchesGlob, relative, sep } from "node:path"
import { currency, language, loadProject, sourcePath } from "./config.js"
import { localFile } from "./files.js"
import { themeFile } from "./generate.js"
import { matchesSource } from "./policy.js"
import type { Project } from "./types.js"

const template = (name: string) =>
  readFileSync(new URL("./templates/" + name, import.meta.url), "utf8")
const catalogs = ["en", "fr", "ar"]
const styles = "flick.theme.css"
const defaults = "flick.locale.ts"

function specifier(file: string, target: string) {
  const path = relative(dirname(file), target).split(sep).join("/")
  return path.startsWith(".") ? path : "./" + path
}

// A scaffold should pass its project's guard on the first run, even when the
// project's preferred implementation lives next to the app, not the mock.
function imports(project: Project, file: string, names: string) {
  const builtins: string[] = []
  const local: string[] = []
  for (const role of names
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean)) {
    const entry = project.components.find((item) => item.replaces === role)
    if (!entry?.file) {
      builtins.push(role)
      continue
    }
    const from = entry.from.startsWith(".")
      ? specifier(file, join(project.root, entry.file)).replace(/\.([cm]?)tsx?$/iu, ".$1js")
      : entry.from
    const alias = entry.name === role ? role : entry.name + " as " + role
    local.push("import { " + alias + " } from " + JSON.stringify(from))
  }
  if (builtins.length) {
    const list =
      builtins.length > 5
        ? "\n  " + builtins.join(",\n  ") + ",\n"
        : " " + builtins.join(", ") + " "
    local.unshift("import {" + list + '} from "@flick/ui"')
  }
  return local.join("\n")
}

function view(project: Project, file: string, name: string, starter = false) {
  const path = (name: string) => JSON.stringify(specifier(file, join(project.root, name)))
  return template((starter ? "Starter" : "Mock") + ".preview.ts.txt")
    .replace('"__NAME__"', () => JSON.stringify(name))
    .replaceAll('"__LABEL__"', () => JSON.stringify(name.replace(/([a-z])([A-Z])/g, "$1 $2")))
    .replace('"__THEME__"', () => path(styles))
    .replace('"__LOCALE__"', () => path(defaults).replace(/\.ts"$/u, '.js"'))
    .replace(/^import \{([^}]+)\} from "@flick\/ui"$/mu, (_, names: string) =>
      imports(project, file, names),
    )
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

export function createMock(project: Project, name: string, dir?: string) {
  const { file, path } = destination(project, name, dir)
  if (lstatSync(file, { throwIfNoEntry: false }))
    throw new Error(path + " already exists. Choose a new name.")
  if (!lstatSync(localFile(project.root, styles), { throwIfNoEntry: false })?.isFile())
    throw new Error("Run flick theme before creating a mock.")
  const code = view(project, file, name)
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, code, { flag: "wx" })
  return { file: path, id: name + "/default" }
}

export function initialize(
  directory: string,
  options: { locale?: string; currency?: string } = {},
) {
  const root = realpathSync(directory)
  const config = localFile(root, "flick.config.json")
  const created: string[] = []
  const fresh = !lstatSync(config, { throwIfNoEntry: false })
  const starter = "mocks/Starter.preview.ts"
  const messages = catalogs.map((tag) => "mocks/locales/" + tag + ".json")
  const write = (path: string, content: string) => {
    const file = localFile(root, path)
    mkdirSync(dirname(file), { recursive: true })
    writeFileSync(file, content, { flag: "wx" })
    created.push(path)
  }
  if (fresh) {
    const tag = language(options.locale ?? "en-US", "--locale")
    const selected = currency(options.currency ?? "USD")
    const preferred = new Intl.Locale(tag).maximize()
    const supported = [
      tag,
      ...["en-US", "fr-FR", "ar-KW"].filter((item) => {
        const other = new Intl.Locale(item).maximize()
        return preferred.language !== other.language || preferred.script !== other.script
      }),
    ]
    const initial = {
      $schema: "./node_modules/@flick/dev/dist/schema.json",
      theme: {
        name: "project",
        font: "Allo, Allo Fallback, ui-rounded, system-ui, sans-serif",
        typography: { display: 30, bodyWeight: 440, labelWeight: 590, displayWeight: 720 },
        radius: 14,
        controlShape: "pill",
        density: "regular",
      },
      locale: { default: tag, supported, currency: selected },
    }
    for (const path of [styles, defaults, starter, ...messages]) {
      if (lstatSync(localFile(root, path), { throwIfNoEntry: false }))
        throw new Error(path + " already exists. Move it or add flick.config.json manually.")
    }
    write("flick.config.json", JSON.stringify(initial, null, 2) + "\n")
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
  // Repeat init preserves user edits and does not resurrect a deleted starter.
  if (fresh) {
    for (const path of messages) write(path, template(path.slice("mocks/".length)))
    write(starter, view(project, join(root, starter), "Starter", true))
  }
  return { created }
}
