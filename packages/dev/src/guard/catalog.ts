import { posix } from "node:path"
import type { CopyRole, Entry, Project } from "../types.js"

function target(file: string) {
  return file.replace(/\.([mc]?)tsx?$/, ".$1js")
}

export function matches(entry: Entry, file: string, from: string) {
  if (!entry.file || !from.startsWith(".")) return from === entry.from
  const path = posix.join(posix.dirname(file), from)
  const output = target(entry.file)
  return (
    entry.file === path ||
    output === path ||
    (!posix.extname(path) &&
      (output.replace(/\.[cm]?jsx?$/, "") === path || output === path + "/index.js"))
  )
}

export const copyByRole = new Map<string, CopyRole>([
  ["Button", "action"],
  ["IconButton", "action"],
  ["Link", "navigation"],
  ["Tabs", "navigation"],
  ["Heading", "heading"],
  ["Identity", "heading"],
  ["Label", "label"],
  ["Badge", "badge"],
  ["Notice", "notice"],
  ["Hint", "hint"],
  ["Error", "error"],
])

function index(project: Project) {
  const names = new Map<string, Entry>()
  const icons = new Map<string, Entry>()
  for (const entry of project.components) {
    const exports = entry.kind === "icon" ? icons : names
    exports.set(entry.name, entry)
  }
  const replacements = new Map<string, Entry>()
  const owners = new Map<string, Entry>()
  const alternatives = new Map<string, string>()
  const classes = new Map<string, string[]>()
  const copyClasses = new Map<string, CopyRole>()
  const surfaces = new Set<string>()
  const controls = new Set<string>()
  const fields = new Set<string>()

  function role(entry: Entry) {
    const base = entry.replaces ? names.get(entry.replaces) : undefined
    return entry.role ?? base?.role ?? entry.replaces ?? entry.name
  }

  for (const entry of project.components) {
    if (entry.kind === "icon") continue
    const key = role(entry)
    for (const alias of entry.alternatives ?? []) alternatives.set(alias, key)
    if (entry.replaces) replacements.set(entry.replaces, entry)
    if (!owners.has(key) || entry.replaces) owners.set(key, entry)
    if (key === "Card") surfaces.add("card")
    if (!entry.classes?.length) continue
    const existing = classes.get(key) ?? []
    existing.push(...entry.classes)
    classes.set(key, existing)
    const copy = copyByRole.get(key)
    for (const part of entry.classes) {
      if (copy) copyClasses.set(part, copy)
      if (key === "Card") surfaces.add(part)
      if (/^(?:Button|IconButton|Icon)$/.test(key)) controls.add(part)
      if (/^(?:TextField|TextArea|SearchField|Select|RadioGroup|Tabs)$/.test(key)) fields.add(part)
    }
  }

  // A component can use the primitives it owns in its implementation file.
  // A replacement can also delegate to the original implementation.
  function suggest(file: string, key: string, factory?: string) {
    const owner = owners.get(key)
    if (!owner) return
    const base = owner.replaces ? names.get(owner.replaces) : undefined
    if (owner.file === file || base?.file === file) {
      if (!factory || owner.name === factory || base?.name === factory) return
      const local = owner.file === file ? owner : base
      if (local) return "Use " + local.name + " in this module."
    }
    let from = owner.from
    if (owner.file && from.startsWith(".")) {
      const path = posix.relative(posix.dirname(file), target(owner.file))
      from = path.startsWith(".") ? path : "./" + path
    }
    return "Use " + owner.name + " from " + from + "."
  }

  return {
    names,
    icons,
    owners,
    alternatives,
    replacements,
    classes,
    copyClasses,
    surfaces,
    controls,
    fields,
    role,
    suggest,
  }
}

const indexes = new WeakMap<Project, ReturnType<typeof index>>()

/** Index the configured exports once per project, including their semantic roles. */
export function catalogFor(project: Project) {
  let catalog = indexes.get(project)
  if (!catalog) {
    catalog = index(project)
    indexes.set(project, catalog)
  }
  return catalog
}
