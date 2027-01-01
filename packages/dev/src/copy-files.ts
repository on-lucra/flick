import { lstatSync, readFileSync, readdirSync, type Dirent } from "node:fs"
import { relative, sep } from "node:path"
import { excerpt, inspectCopy } from "./copy.js"
import { localFile } from "./files.js"
import { matchesSource } from "./policy.js"
import type { CopyPolicy, CopyRole, Diagnostic, Project } from "./types.js"

type Inspect = (text: string, role: CopyRole, line: number, column: number, key?: string) => void

// A JSON glob may include package manifests, data files or tool configuration.
const catalog = /(?:^|\/)(?:locales|translations|i18n|messages|copy)(?:\/.+\.json|\.json)$/iu
export function isCatalog(file: string) {
  return (
    catalog.test(file) &&
    !/(?:^|\/)(?:package|tsconfig|[^/]+\.(?:config|schema))\.json$/iu.test(file)
  )
}

function languageTag(value: string, supported: readonly string[]): string | undefined {
  if (!/^[a-z]{2,3}(?:[-_][a-z0-9]{1,8})*$/iu.test(value)) return
  try {
    const tag = Intl.getCanonicalLocales(value.replaceAll("_", "-"))[0]
    if (tag && (supported.includes(tag) || Intl.NumberFormat.supportedLocalesOf(tag).length))
      return tag
  } catch {
    return
  }
}

// Match both locales/fr-CA.json and locales/fr-CA/billing.json. Keep each namespace separate.
function localized(file: string, project: Project) {
  const parts = file.split("/")
  const root = parts.findIndex((part) =>
    /^(?:locales|translations|i18n|messages|copy)$/iu.test(part),
  )
  if (root === -1) return
  for (const i of [root + 1, parts.length - 1]) {
    const tag = languageTag(parts[i]?.replace(/\.json$/iu, "") ?? "", project.locale.supported)
    if (tag) {
      const directory = parts.slice(0, i).join("/")
      const suffix = i === parts.length - 1 ? ".json" : "/" + parts.slice(i + 1).join("/")
      return { directory, suffix, tag }
    }
  }
}

// Prefer the innermost specific role. A button label still has the action budget.
const roles: [RegExp, CopyRole][] = [
  [/^(?:actions?|buttons?|ctas?|submit|cancel|confirm)$/, "action"],
  [/^(?:nav|navigation|tabs?|breadcrumbs?|links?)$/, "navigation"],
  [/^badges?$/, "badge"],
  [/^placeholders?$/, "placeholder"],
  [/^(?:headings?|titles?)$/, "heading"],
  [/^tooltips?$/, "tooltip"],
  [/^(?:notices?|alerts?|toasts?)$/, "notice"],
  [/^(?:hints?|help|captions?)$/, "hint"],
  [/^errors?$/, "error"],
  [/^descriptions?$/, "description"],
  [/^(?:body|paragraphs?)$/, "body"],
]

function roleFor(key: string): CopyRole {
  const tokens = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z]+/)
  for (const token of tokens.reverse()) {
    const entry = roles.find(([pattern]) => pattern.test(token))
    if (entry) return entry[1]
  }
  return tokens.includes("label") || tokens.includes("labels") ? "label" : "body"
}

function translations(file: string, source: string, inspect: Inspect): Diagnostic[] {
  try {
    JSON.parse(source)
  } catch (error) {
    const location = error instanceof Error && /line (\d+) column (\d+)/.exec(error.message)
    return [
      {
        file,
        line: location ? Number(location[1]) : 1,
        column: location ? Number(location[2]) : 1,
        severity: "error",
        rule: "syntax",
        message: "Invalid translation catalog.",
        hint: "Check JSON syntax.",
      },
    ]
  }
  // Native JSON handles validity. Track only key paths and source positions in document order.
  // Undefined marks an object awaiting a key. A number marks the current array index.
  const path: (string | number | undefined)[] = []
  let line = 1
  let newline = -1
  for (const token of source.matchAll(/"(?:[^"\\]|\\.)*"|[{}[\],\n]/gu)) {
    const raw = token[0]
    const current = path.at(-1)
    switch (raw) {
      case "\n":
        line++
        newline = token.index
        break
      case "{":
        path.push(undefined)
        break
      case "[":
        path.push(0)
        break
      case "}":
      case "]":
        path.pop()
        break
      case ",":
        path[path.length - 1] = typeof current === "number" ? current + 1 : undefined
        break
      default: {
        const value: string = raw.includes("\\") ? JSON.parse(raw) : raw.slice(1, -1)
        if (path.length && current === undefined) {
          path[path.length - 1] = value
          break
        }
        const key = path.map((part) => String(part).replace(/[.\\]/g, "\\$&")).join(".")
        inspect(value, roleFor(key), line, token.index - newline, key)
      }
    }
  }
  return []
}

function prose(text: string): string {
  return text
    .replace(/(\x60+)[^\x60]*?\1/gu, " ")
    .replace(/!\[[^\]]*\](?:\([^)]*\)|\[[^\]]*\])?/gu, "")
    .replace(/\[([^\]]*)\](?:\([^)]*\)|\[[^\]]*\])/gu, "$1")
    .replace(/<\/?[a-z][^<>]*>/giu, " ")
    .replace(/[*_~]/gu, "")
    .replace(/\s+/gu, " ")
    .trim()
}

function markdown(source: string, inspect: Inspect) {
  const lines = source
    .replace(/<!--[\s\S]*?-->|<(pre|script|style|code)\b[^>]*>[\s\S]*?<\/\1>/giu, (block) =>
      block.replace(/[^\n]/gu, " "),
    )
    .split("\n")
  let fence = ""
  let start = 0
  let column = 1
  let paragraph: string[] = []
  function flush(role: CopyRole = "body") {
    if (!paragraph.length) return
    const text = prose(paragraph.join(" "))
    if (text) inspect(text, role, start, column)
    paragraph = []
  }

  const metadataEnd =
    lines[0] === "---" && /^[\w.-]+\s*:/.test(lines[1] ?? "")
      ? lines.findIndex((line, i) => i > 0 && /^(?:---|\.\.\.)\s*$/.test(line))
      : -1
  for (const [i, raw] of lines.entries()) {
    if (i <= metadataEnd) continue
    const line = raw.replace(/^(?: {0,3}> ?)+/u, "")
    const marker = /^ {0,3}(\x60{3,}|~{3,})/u.exec(line)?.[1]
    if (fence) {
      if (marker?.startsWith(fence) && line.trim() === marker) fence = ""
      continue
    }
    if (marker) {
      flush()
      fence = marker
      continue
    }
    if (!line.trim() || /^ {0,3}\[[^\]]+\]:\s/u.test(line)) {
      flush()
      continue
    }
    if (!paragraph.length && /^(?: {4}|\t)/u.test(line)) continue
    if (/^ {0,3}(?:=+|-+)\s*$/u.test(line)) {
      flush("heading")
      continue
    }
    const heading = /^ {0,3}(?:#{1,6}\s+|<h[1-6]\b[^>]*>)/iu.exec(line)
    const bullet = /^\s*(?:[-*+]|\d+[.)])\s+(?:\[[xX ]\]\s+)?/u.exec(line)
    if (heading || bullet) flush()
    const content = line.slice(heading?.[0].length ?? bullet?.[0].length ?? 0).trim()
    if (!paragraph.length) {
      start = i + 1
      column = raw.indexOf(content) + 1
    }
    paragraph.push(heading ? content.replace(/\s+#+$/u, "") : content)
    if (heading || line.trimStart().startsWith("|")) flush(heading ? "heading" : "body")
  }
  flush()
}

function reportCopy(file: string, policy: CopyPolicy, issues: Diagnostic[]): Inspect {
  return (text, role, line, column, key) => {
    for (const issue of inspectCopy(text, role, policy)) {
      issues.push({
        ...issue,
        file,
        line,
        column,
        severity: issue.rule === "copy-length" ? "error" : "warning",
        excerpt: excerpt(text),
        ...(key ? { key } : {}),
      })
    }
  }
}

function normalize(source: string) {
  return source.replace(/^\uFEFF/u, "").replace(/\r\n?/gu, "\n")
}

/** Guard supplies in-scope POSIX paths and applies project exceptions to these findings. */
export function inspectFile(file: string, source: string, project: Project): Diagnostic[] {
  const issues: Diagnostic[] = []
  if (isCatalog(file)) {
    const tag = localized(file, project)?.tag
    const policy = tag ? { ...project.copy, locale: tag } : project.copy
    issues.push(...translations(file, normalize(source), reportCopy(file, policy, issues)))
  } else if (/\.(?:md|markdown)$/iu.test(file) && !/(?:^|\/)docs\/PLAN\.md$/iu.test(file)) {
    const inspect = reportCopy(file, project.copy, issues)
    let lastHeading: string | undefined
    markdown(normalize(source), (text, role, line, column) => {
      if (lastHeading === text) {
        issues.push({
          file,
          line,
          column,
          role,
          severity: "warning",
          rule: "redundant-copy",
          message: "Text repeats the heading.",
          hint: "Give the next detail or remove the repetition.",
          excerpt: excerpt(text),
        })
      }
      lastHeading = role === "heading" ? text : undefined
      inspect(text, role, line, column)
    })
  }
  return issues
}

interface Family {
  directory: string
  suffix: string
  selected: Map<string, string>
}

// Only compare immediate language siblings. A changed default can affect every such file.
function siblings(project: Project, family: Family, defaults: string[], entries: Dirent[]) {
  const { directory, suffix, selected } = family
  const files = new Map(selected)
  const checkAll = Array.from(selected.values()).some((tag) => defaults.includes(tag))
  for (const entry of entries) {
    if (
      suffix === ".json" ? !entry.isFile() || !entry.name.endsWith(".json") : !entry.isDirectory()
    )
      continue
    const stem = suffix === ".json" ? entry.name.slice(0, -5) : entry.name
    const file = directory + "/" + stem + suffix
    if (selected.has(file)) continue
    const tag = languageTag(stem, project.locale.supported)
    if (!tag || (!checkAll && !defaults.includes(tag)) || !matchesSource(project, file)) continue
    const path = localFile(project.root, file)
    if (lstatSync(path, { throwIfNoEntry: false })?.isFile()) files.set(file, tag)
  }
  return files
}

const noNames: ReadonlySet<string> = new Set()
function names(text: string): ReadonlySet<string> | undefined {
  if (!text.includes("{")) return noNames
  // ICU alternatives carry prose inside braces. Only compare Flick's simple message syntax.
  if (/\{\s*[\p{L}\p{N}_.-]+\s*,\s*(?:plural|select|selectordinal)\s*,/u.test(text)) return
  const set = new Set<string>()
  for (const match of text.matchAll(/(?<!\{)\{\s*([\p{L}\p{N}_.-]+)\s*\}(?!\})/gu)) {
    if (match[1]) set.add(match[1])
  }
  return set
}

function mismatch(expected: ReadonlySet<string>, actual: ReadonlySet<string>) {
  if (expected === actual) return ""
  const absent = Array.from(expected).filter((name) => !actual.has(name))
  const extra = Array.from(actual).filter((name) => !expected.has(name))
  const parts = []
  if (absent.length) parts.push("Missing {" + absent.join("}, {") + "}.")
  if (extra.length) parts.push("Unexpected {" + extra.join("}, {") + "}.")
  return excerpt(parts.join(" "))
}

/** Read each selected catalog once, including only the related files needed for parity. */
export function inspectCatalogs(project: Project, files: readonly string[]): Diagnostic[] {
  const issues: Diagnostic[] = []
  const families = new Map<string, Family>()
  for (const path of files) {
    const file = relative(project.root, path).split(sep).join("/")
    if (!isCatalog(file) || !matchesSource(project, file)) continue
    const location = localized(file, project)
    if (!location || project.rules["copy-placeholder"] === "off") {
      const source = readFileSync(localFile(project.root, file), "utf8")
      for (const issue of inspectFile(file, source, project)) issues.push(issue)
      continue
    }
    const { directory, suffix, tag } = location
    const id = directory + "\0" + suffix
    const family = families.get(id) ?? { directory, suffix, selected: new Map<string, string>() }
    family.selected.set(file, tag)
    families.set(id, family)
  }

  const locale = new Intl.Locale(project.locale.default)
  const defaults = Array.from(new Set([locale.toString(), locale.baseName, locale.language]))
  const folders = new Map<string, Dirent[]>()
  for (const family of families.values()) {
    const entries =
      folders.get(family.directory) ??
      readdirSync(localFile(project.root, family.directory), { withFileTypes: true })
    folders.set(family.directory, entries)
    const members = siblings(project, family, defaults, entries)
    const candidates = Array.from(members)
    const base =
      members.size > 1
        ? defaults.map((tag) => candidates.find(([, lang]) => lang === tag)?.[0]).find(Boolean)
        : undefined
    const expected = new Map<string, ReadonlySet<string>>()
    function read(file: string, tag: string) {
      const selected = family.selected.has(file)
      const policy = { ...project.copy, locale: tag }
      const inspect = reportCopy(file, policy, issues)
      const source = normalize(readFileSync(localFile(project.root, file), "utf8"))
      const errors = translations(file, source, (text, role, line, column, key) => {
        if (selected) inspect(text, role, line, column, key)
        if (!base || !key) return
        const actual = names(text)
        if (!actual) return
        if (file === base) {
          expected.set(key, actual)
          return
        }
        const original = expected.get(key)
        if (!original) return
        const message = mismatch(original, actual)
        if (message)
          issues.push({
            file,
            key,
            role,
            line,
            column,
            message,
            rule: "copy-placeholder",
            severity: "error",
            hint: "Match the names in " + excerpt(base) + ".",
            excerpt: excerpt(text),
          })
      })
      issues.push(...errors)
    }
    if (base) read(base, members.get(base) ?? project.locale.default)
    for (const [file, tag] of members) {
      if (file !== base && (family.selected.has(file) || (base && family.selected.has(base))))
        read(file, tag)
    }
  }
  return issues
}
