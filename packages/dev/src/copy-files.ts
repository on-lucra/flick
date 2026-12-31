import { excerpt, inspectCopy } from "./copy.js"
import type { CopyPolicy, CopyRole, Diagnostic, Project } from "./types.js"

type Inspect = (text: string, role: CopyRole, line: number, column: number, key?: string) => void

// A JSON glob may include package manifests, data files or tool configuration.
const catalog = /(?:^|\/)(?:locales|translations|i18n|messages|copy)(?:\/(.+)|\.json)$/iu
function catalogPolicy(file: string, policy: CopyPolicy): CopyPolicy | undefined {
  const match = catalog.exec(file)
  if (!match || /(?:^|\/)(?:package|tsconfig|[^/]+\.(?:config|schema))\.json$/iu.test(file)) return
  const parts = match[1]?.replace(/\.json$/iu, "").split("/") ?? []
  for (const part of [parts[0], parts.at(-1)]) {
    if (part && /^[a-z]{2,3}(?:[-_][a-z0-9]{2,8})*$/iu.test(part)) {
      return { ...policy, locale: part }
    }
  }
  return policy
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

/** Guard supplies in-scope POSIX paths and applies project exceptions to these findings. */
export function inspectFile(file: string, source: string, project: Project): Diagnostic[] {
  const json = /\.json$/iu.test(file)
  if (!json && (!/\.(?:md|markdown)$/iu.test(file) || /(?:^|\/)docs\/PLAN\.md$/iu.test(file)))
    return []
  const policy = json ? catalogPolicy(file, project.copy) : project.copy
  if (!policy) return []
  const issues: Diagnostic[] = []
  let lastHeading: string | undefined
  const inspect: Inspect = (text, role, line, column, key) => {
    if (!json) {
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
    }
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
  const normalized = source.replace(/^\uFEFF/u, "").replace(/\r\n?/gu, "\n")
  if (json) issues.push(...translations(file, normalized, inspect))
  else markdown(normalized, inspect)
  return issues
}
