import { lstatSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs"
import { dirname, join, matchesGlob, relative, sep } from "node:path"
import { loadProject, sourcePath } from "./config.js"
import { localFile, themeFile } from "./files.js"
import { matchesSource } from "./policy.js"
import type { Project } from "./types.js"

function starter(name: string, themePath: string) {
  return readFileSync(new URL("./templates/Starter.preview.ts.txt", import.meta.url), "utf8")
    .replace('"__NAME__"', () => JSON.stringify(name))
    .replace('"__THEME__"', () => JSON.stringify(themePath))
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
      : [sourcePath(dir, "--dir")]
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
  const target = dirname(file)
  const styles = localFile(project.root, "flick.theme.css")
  if (!lstatSync(styles, { throwIfNoEntry: false })?.isFile())
    throw new Error("Run flick theme before creating a mock.")
  const themePath = relative(target, styles).split(sep).join("/")
  mkdirSync(target, { recursive: true })
  writeFileSync(file, starter(name, themePath.startsWith(".") ? themePath : "./" + themePath), {
    flag: "wx",
  })
  return { file: path, id: name + "/default" }
}

export function initialize(directory: string) {
  const root = realpathSync(directory)
  const config = localFile(root, "flick.config.json")
  const created: string[] = []
  const existing = lstatSync(config, { throwIfNoEntry: false })
  if (!existing) {
    const defaults = {
      $schema: "./node_modules/@flick/dev/dist/schema.json",
      theme: { name: "project", radius: 8, density: "regular" },
      copy: { locale: "en" },
    }
    // Check destinations before writing anything into an existing project.
    localFile(root, "mocks/Starter.preview.ts")
    localFile(root, "flick.theme.css")
    writeFileSync(config, JSON.stringify(defaults, null, 2) + "\n", { flag: "wx" })
    created.push("flick.config.json")
  }
  const project = loadProject(root)
  const styles = localFile(root, "flick.theme.css")
  const styleStat = lstatSync(styles, { throwIfNoEntry: false })
  if (!styleStat) created.push(themeFile(project).file)
  else if (!styleStat.isFile()) throw new Error("Expected a file at flick.theme.css.")
  // Once configured, rerunning init never resurrects a discarded starter preview.
  if (!existing && !lstatSync(join(root, "mocks/Starter.preview.ts"), { throwIfNoEntry: false })) {
    created.push(createMock(project, "Starter").file)
  }
  return { created }
}
