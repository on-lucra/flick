import { lstatSync, readFileSync, realpathSync } from "node:fs"
import { join } from "node:path"
import { assertComponentNames } from "./registry.js"
import { matchesSource } from "./policy.js"
import { localFile } from "./files.js"
import { compileTheme, defaultTheme, type Theme } from "@flick/ui/theme"
import {
  copyRoles,
  ruleIds,
  type Budgets,
  type CopyPolicy,
  type Entry,
  type Exception,
  type Project,
} from "./types.js"

export const defaultSources = [
  "src/**/*.{js,jsx,mjs,cjs,ts,tsx,mts,cts,css}",
  "mocks/**/*.{ts,tsx,css}",
  "mocks/locales/**/*.json",
  "{locales,i18n,translations,messages,copy}/**/*.json",
  "src/{locales,i18n,translations,messages,copy}/**/*.json",
  "{messages,copy}.json",
  "README.md",
]
export const defaultPreviews = ["src/**/*.preview.ts", "mocks/**/*.preview.ts"]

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

function entry(value: unknown, i: number): Entry {
  const path = "components[" + i + "]"
  const obj = object(value, path, [
    "name",
    "purpose",
    "from",
    "example",
    "keywords",
    "props",
    "constraints",
    "related",
    "platforms",
    "preview",
    "replaces",
    "file",
  ])
  for (const key of ["name", "purpose", "from", "example"]) required(obj[key], path + "." + key)
  if (obj.replaces !== undefined) required(obj.replaces, path + ".replaces")
  if (obj.file !== undefined) sourcePath(required(obj.file, path + ".file"), path + ".file", true)
  if (obj.preview !== undefined) required(obj.preview, path + ".preview")
  if (obj.props !== undefined) required(obj.props, path + ".props")
  for (const key of ["keywords", "constraints", "related", "platforms"]) {
    if (key === "keywords" || obj[key] !== undefined) strings(obj[key], path + "." + key)
  }
  return obj as unknown as Entry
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

export function loadProject(directory: string): Project {
  const root = realpathSync(directory)
  const file = join(root, "flick.config.json")
  const stat = lstatSync(file, { throwIfNoEntry: false })
  if (!stat?.isFile())
    throw new Error("Missing local flick.config.json. Run flick init or set --root.")
  if (stat.size > 1024 * 1024) throw new Error("Keep flick.config.json under 1 MiB.")
  let value: unknown
  try {
    value = JSON.parse(readFileSync(file, "utf8").replace(/^\uFEFF/u, ""))
  } catch (error) {
    throw new Error(
      "Invalid flick.config.json. " +
        (error instanceof Error ? error.message : "Check JSON syntax."),
    )
  }
  const config = object(value, "config", [
    "$schema",
    "theme",
    "sources",
    "previews",
    "allowStyles",
    "components",
    "rules",
    "exceptions",
    "copy",
    "locale",
  ])
  if (config.$schema !== undefined) required(config.$schema, "$schema")
  const theme = config.theme === undefined ? { name: defaultTheme.name } : (config.theme as Theme)
  compileTheme(theme)
  const rules: Project["rules"] = {}
  if (config.rules !== undefined)
    for (const [key, level] of Object.entries(object(config.rules, "rules", ruleIds))) {
      if (level !== "error" && level !== "warning" && level !== "off")
        throw new Error("Use error, warning or off for rules." + key + ".")
      rules[key] = level
    }
  const components =
    config.components === undefined ? [] : list(config.components, "components").map(entry)
  if (components.length) assertComponentNames(components)
  const sources = patterns(config.sources, "sources", defaultSources)
  if (!sources.length) throw new Error("Set at least one source pattern.")
  const copy = config.copy === undefined ? {} : policy(config.copy)
  const locale = settings(config.locale, copy)
  const project: Project = {
    root,
    theme,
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
  for (const { name, file } of components) {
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
