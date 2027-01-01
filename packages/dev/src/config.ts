import { lstatSync, readFileSync, realpathSync } from "node:fs"
import { createRequire } from "node:module"
import { join } from "node:path"
import { assertComponentNames, inspect } from "./registry.js"
import { validateDesignRules } from "./design-rules.js"
import { matchesSource } from "./policy.js"
import { localFile } from "./files.js"
import { compileTheme, type Theme } from "@flick/core/theme"
import {
  copyRoles,
  ruleIds,
  type Budgets,
  type CopyPolicy,
  type Design,
  type DesignPattern,
  type Entry,
  type Exception,
  type Project,
} from "./types.js"

export const defaultSources = [
  "src/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts,css}",
  "mocks/**/*.{js,jsx,ts,tsx,css}",
  "mocks/locales/**/*.json",
  "{locales,i18n,translations,messages,copy}/**/*.json",
  "src/{locales,i18n,translations,messages,copy}/**/*.json",
  "{messages,copy}.json",
  "README.md",
]
export const defaultPreviews = [
  "src/**/*.preview.{ts,tsx,js,jsx}",
  "mocks/**/*.preview.{ts,tsx,js,jsx}",
]

type Dictionary = Record<string, unknown>
function object(value: unknown, path: string, keys?: readonly string[]): Dictionary {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error(path + " must be an object.")
  const result = value as Dictionary
  if (keys)
    for (const key of Object.keys(result)) {
      if (!keys.includes(key)) throw new Error("Unknown key " + path + "." + key + ".")
    }
  return result
}

function required(value: unknown, path: string): string {
  if (typeof value !== "string" || !value.trim() || value.includes("\0"))
    throw new Error(path + " must be a nonempty string.")
  return value
}

function list(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new Error(path + " must be an array.")
  return value
}

function strings(value: unknown, path: string): string[] {
  return list(value, path).map((v, i) => required(v, path + "[" + i + "]"))
}

export function sourcePath(file: string, path: string, exact = false): string {
  if (
    /^[!/~]|[:\\\n\r]/u.test(file) ||
    file.split("/").some((part) => ["", ".", "..", ".git", "node_modules"].includes(part)) ||
    (exact && /[?*{}[\]]/u.test(file))
  ) {
    throw new Error(path + " must be a project-relative " + (exact ? "file." : "pattern."))
  }
  return file
}

function patterns(value: unknown, path: string, defaults: readonly string[]): readonly string[] {
  if (value === undefined) return defaults
  return strings(value, path).map((s, i) => sourcePath(s, path + "[" + i + "]"))
}

export function language(value: unknown, path: string): string {
  const lang = required(value, path).replaceAll("_", "-")
  try {
    const [tag] = Intl.getCanonicalLocales(lang)
    if (tag) return tag
  } catch {
    /* Use the configuration path in the error. */
  }
  throw new Error(path + " needs a language tag such as en or fr-CA.")
}

function budgets(value: unknown, path: string): Budgets {
  const values = object(value, path, copyRoles)
  for (const [key, v] of Object.entries(values)) {
    const limits = object(v, path + "." + key, ["words", "characters"])
    for (const [unit, amount] of Object.entries(limits)) {
      if (typeof amount !== "number" || !Number.isSafeInteger(amount) || amount < 1) {
        throw new Error(path + "." + key + "." + unit + " must be a positive integer.")
      }
    }
  }
  return values as Budgets
}

function policy(value: unknown): CopyPolicy {
  const raw = object(value, "copy", ["locale", "limits", "locales"])
  const result: CopyPolicy = {}
  if (raw.locale !== undefined) result.locale = language(raw.locale, "copy.locale")
  if (raw.limits !== undefined) result.limits = budgets(raw.limits, "copy.limits")
  if (raw.locales !== undefined) {
    const locales: Record<string, Budgets> = {}
    for (const [key, v] of Object.entries(object(raw.locales, "copy.locales"))) {
      const tag = language(key, "copy.locales." + key)
      if (Object.hasOwn(locales, tag)) throw new Error("Duplicate copy locale " + tag + ".")
      locales[tag] = budgets(v, "copy.locales." + tag)
    }
    result.locales = locales
  }
  return result
}

const metadata = [
  "name",
  "from",
  "purpose",
  "example",
  "keywords",
  "props",
  "constraints",
  "related",
  "platforms",
  "preview",
  "file",
]
const componentKeys = [...metadata, "role", "classes", "replaces", "alternatives"]

function entries(raw: Dictionary, prefix = ""): Entry[] {
  const result: Entry[] = []
  for (const key of ["components", "icons"] as const) {
    if (raw[key] === undefined) continue
    const path = prefix + key
    const icon = key === "icons"
    for (const [index, item] of list(raw[key], path).entries()) {
      const at = path + "[" + index + "]"
      const obj = object(item, at, icon ? metadata : componentKeys)
      const name = required(obj.name, at + ".name")
      const from = required(obj.from, at + ".from")
      for (const field of ["purpose", "example", "props", "preview", "role", "replaces"])
        if (obj[field] !== undefined) required(obj[field], at + "." + field)
      if (obj.file !== undefined) sourcePath(required(obj.file, at + ".file"), at + ".file", true)
      for (const field of [
        "keywords",
        "constraints",
        "related",
        "platforms",
        "classes",
        "alternatives",
      ])
        if (obj[field] !== undefined) strings(obj[field], at + "." + field)
      result.push({
        purpose: "",
        example: "",
        keywords: [],
        kind: icon ? "icon" : "component",
        ...obj,
        name,
        from,
      })
    }
  }
  return result
}

function json(file: string, label: string): unknown {
  const stat = lstatSync(file, { throwIfNoEntry: false })
  if (!stat?.isFile()) {
    if (label === "flick.config.json")
      throw new Error("Missing local flick.config.json. Run flick init or set --root.")
    throw new Error("Missing " + label + ".")
  }
  if (stat.size > 1024 * 1024) throw new Error("Keep " + label + " under 1 MiB.")
  try {
    return JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/u, ""))
  } catch (error) {
    throw new Error(
      "Invalid " + label + ". " + (error instanceof Error ? error.message : "Check JSON syntax."),
    )
  }
}

// Resolve export maps as data. Never load a package's entry point or execute its code.
function catalogFile(root: string, ref: string): string {
  const path = sourcePath(ref.replace(/^\.\//, ""), "catalog", true)
  if (!path.endsWith(".json")) throw new Error("catalog must point to a JSON file.")
  const local = localFile(root, path)
  if (ref.startsWith("./") || lstatSync(local, { throwIfNoEntry: false })) return local

  const name = /^((?:@[\w.-]+\/)?[\w-][\w.-]*)\//u.exec(ref)?.[1]
  const file = localFile(root, "package.json")
  if (!name || !lstatSync(file, { throwIfNoEntry: false })) return local
  const pkg = object(json(file, "package.json"), "package.json")
  const declared = [
    "dependencies",
    "devDependencies",
    "peerDependencies",
    "optionalDependencies",
  ].some((key) => pkg[key] !== undefined && Object.hasOwn(object(pkg[key], key), name))
  if (!declared) throw new Error("Use a local catalog or declare " + name + " in package.json.")
  const resolver = createRequire(file)
  const installed = resolver.resolve
    .paths(name)
    ?.map((dir) => join(dir, name))
    .find((dir) => lstatSync(dir, { throwIfNoEntry: false }))
  if (!installed) throw new Error("Install " + name + " to read its catalog.")
  let resolved: string
  try {
    resolved = resolver.resolve(ref)
  } catch {
    throw new Error("Cannot resolve catalog. Check the package export for " + ref + ".")
  }
  if (!resolved.endsWith(".json")) throw new Error("The catalog export must resolve to JSON.")
  return localFile(realpathSync(installed), resolved)
}

function exception(value: unknown, i: number): Exception {
  const path = "exceptions[" + i + "]"
  const obj = object(value, path, ["file", "rule", "reason", "key"])
  const rule = required(obj.rule, path + ".rule")
  if (!ruleIds.some((id) => id === rule)) throw new Error("Unknown " + path + ".rule " + rule + ".")
  const file = sourcePath(required(obj.file, path + ".file"), path + ".file", true)
  const reason = required(obj.reason, path + ".reason").trim()
  return {
    rule,
    file,
    reason,
    ...(obj.key !== undefined ? { key: required(obj.key, path + ".key") } : {}),
  }
}

export function currency(value: unknown): string {
  const raw = required(value, "locale.currency")
  const code = raw.toUpperCase()
  if (!/^[A-Za-z]{3}$/u.test(raw) || !Intl.supportedValuesOf("currency").includes(code))
    throw new Error("Use a supported currency code such as USD, EUR or JPY.")
  return code
}

function settings(value: unknown, copy: CopyPolicy): Project["locale"] {
  const locale =
    value === undefined ? {} : object(value, "locale", ["default", "supported", "currency"])
  const tag =
    locale.default === undefined
      ? (copy.locale ?? "en-US")
      : language(locale.default, "locale.default")
  if (copy.locale && copy.locale !== tag)
    throw new Error("copy.locale conflicts with locale.default. Set the default once in locale.")
  const supported =
    locale.supported === undefined
      ? [tag]
      : strings(locale.supported, "locale.supported").map((item, i) =>
          language(item, "locale.supported[" + i + "]"),
        )
  if (!supported.includes(tag)) throw new Error("Include " + tag + " in locale.supported.")
  if (new Set(supported).size !== supported.length)
    throw new Error("Remove duplicate languages from locale.supported.")
  return {
    default: tag,
    supported,
    currency: locale.currency === undefined ? "USD" : currency(locale.currency),
  }
}

function designSettings(raw: unknown, project: Project): Design {
  const data = object(raw, "design", ["guidance", "patterns", "checks"])
  function text(value: unknown, path: string) {
    const result = required(value, path)
    if (result !== result.trim() || /[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(result))
      throw new Error("Use plain text in " + path + ".")
    return result
  }
  function lines(value: unknown, path: string) {
    const result = list(value, path).map((item, i) => text(item, path + "[" + i + "]"))
    if (new Set(result).size !== result.length) throw new Error("Duplicate value in " + path + ".")
    return result
  }
  const result: Design = {}
  if (data.guidance !== undefined) result.guidance = lines(data.guidance, "design.guidance")
  if (data.checks !== undefined) result.checks = validateDesignRules(data.checks, "design.checks")
  const seen = new Set<string>()
  if (data.patterns !== undefined)
    result.patterns = list(data.patterns, "design.patterns").map((value, i) => {
      const path = "design.patterns[" + i + "]"
      const pattern = object(value, path, [
        "name",
        "file",
        "preview",
        "states",
        "keywords",
        "guidance",
        "checks",
        "components",
      ])
      const name = text(pattern.name, path + ".name")
      if (seen.has(name.toLowerCase())) throw new Error("Duplicate design pattern " + name + ".")
      seen.add(name.toLowerCase())
      const entry: DesignPattern = { name, preview: text(pattern.preview, path + ".preview") }
      if (pattern.file !== undefined)
        entry.file = sourcePath(text(pattern.file, path + ".file"), path + ".file", true)
      for (const key of ["states", "keywords", "guidance", "components"] as const) {
        if (pattern[key] !== undefined) entry[key] = lines(pattern[key], path + "." + key)
      }
      if (entry.states?.includes(entry.preview))
        throw new Error("Remove the main preview from " + path + ".states.")
      if (entry.components) {
        // Normalize role names to this project's chosen owners, never the hidden base.
        entry.components = [
          ...new Set(
            entry.components.map((ref) => {
              const part = inspect(project, ref)
              if (part.kind === "icon" || ref.includes("#"))
                throw new Error("Use a component name or role in " + path + ".components.")
              return part.name
            }),
          ),
        ]
      }
      if (pattern.checks !== undefined)
        entry.checks = validateDesignRules(pattern.checks, path + ".checks")
      return entry
    })
  return result
}

export function loadProject(directory: string): Project {
  const root = realpathSync(directory)
  const file = join(root, "flick.config.json")
  const config = object(json(file, "flick.config.json"), "config", [
    "$schema",
    "theme",
    "sources",
    "previews",
    "design",
    "allowStyles",
    "catalog",
    "components",
    "icons",
    "rules",
    "exceptions",
    "copy",
    "locale",
  ])
  if (config.$schema !== undefined) required(config.$schema, "$schema")
  const theme = config.theme as Theme | undefined
  if (theme !== undefined) compileTheme(theme)
  const rules: Project["rules"] = {}
  if (config.rules !== undefined)
    for (const [key, level] of Object.entries(object(config.rules, "rules", ruleIds))) {
      if (level !== "error" && level !== "warning" && level !== "off")
        throw new Error("Use error, warning or off for rules." + key + ".")
      rules[key] = level
    }
  const catalogPath =
    config.catalog === undefined
      ? undefined
      : catalogFile(root, required(config.catalog, "catalog"))
  const components = catalogPath
    ? entries(
        object(json(catalogPath, "catalog"), "catalog", ["$schema", "components", "icons"]),
        "catalog.",
      )
    : []
  components.push(...entries(config))
  assertComponentNames(components)
  const sources = patterns(config.sources, "sources", defaultSources)
  if (!sources.length) throw new Error("Set at least one source pattern.")
  const copy = config.copy === undefined ? {} : policy(config.copy)
  const locale = settings(config.locale, copy)
  const project: Project = {
    root,
    ...(theme !== undefined ? { theme } : {}),
    ...(catalogPath ? { catalogPath } : {}),
    sources,
    rules,
    components,
    previews: patterns(config.previews, "previews", defaultPreviews),
    allowStyles: patterns(config.allowStyles, "allowStyles", []),
    exceptions:
      config.exceptions === undefined ? [] : list(config.exceptions, "exceptions").map(exception),
    copy: { ...copy, locale: locale.default },
    locale,
  }
  if (config.design !== undefined) {
    project.design = designSettings(config.design, project)
    // Shared catalogs do not know which screens are available in a consumer.
    for (const pattern of project.design.patterns ?? []) {
      for (const name of pattern.components ?? []) {
        const entry = components.find((c) => c.kind !== "icon" && c.name === name)
        if (entry) entry.preview ??= pattern.preview
      }
    }
  }
  for (const { name, file } of [...components, ...(project.design?.patterns ?? [])]) {
    if (!file) continue
    const owner = localFile(root, file)
    if (
      !/\.[cm]?[jt]sx?$/iu.test(file) ||
      !matchesSource(project, file) ||
      !lstatSync(owner, { throwIfNoEntry: false })?.isFile()
    ) {
      throw new Error(name + " needs an existing, governed source file. Check " + file + ".")
    }
  }
  return project
}
