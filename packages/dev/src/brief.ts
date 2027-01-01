import { find, inspect, terms } from "./registry.js"
import type { DesignPattern, Project } from "./types.js"

/** A local, deterministic starting point for the next screen. Never imports an app. */
export function brief(project: Project, query = "") {
  const intent = [...new Set(terms(query))]
  const score = (pattern: DesignPattern) => {
    const words = new Set(
      terms(
        [
          pattern.name,
          pattern.preview,
          ...(pattern.keywords ?? []),
          ...(pattern.components ?? []),
        ].join(" "),
      ),
    )
    const exact = [pattern.name, pattern.preview, ...(pattern.keywords ?? [])].some(
      (x) => x.toLowerCase() === query.trim().toLowerCase(),
    )
    return (exact ? 1000 : 0) + intent.filter((word) => words.has(word)).length
  }
  const all = project.design?.patterns ?? []
  const matches = all
    .map((pattern) => ({ pattern, score: score(pattern) }))
    .filter((hit) => !query.trim() || hit.score > 0)
    .sort((a, b) => b.score - a.score)
  const patterns = matches.slice(0, 3).map(({ pattern }) => pattern)
  const selected = patterns[0]
  const entries = selected?.components?.map((name) => inspect(project, name)) ?? []
  if (query.trim() && !entries.length)
    entries.push(
      ...find(project, query)
        .filter((c) => c.kind !== "icon")
        .slice(0, 5),
    )
  return {
    guidance: project.design?.guidance ?? [],
    checks: project.design?.checks ?? [],
    patterns,
    entries,
  }
}

export function formatBrief(input: ReturnType<typeof brief>) {
  const [first, ...other] = input.patterns
  const lines = [
    ...(first
      ? [
          [first.name, first.preview, first.file].filter(Boolean).join(" · "),
          ...(first.guidance ?? []),
        ]
      : ["No matching layout in this project."]),
    ...input.guidance,
  ]
  if (first?.states?.length) lines.push("States · " + first.states.join(", "))
  const checks = [...input.checks, ...(first?.checks ?? [])]
  for (const rule of checks) {
    const unit = rule.kind === "font-size" ? "rem" : "px"
    const bounds =
      rule.kind === "size" || rule.kind === "gap" || rule.kind === "font-size"
        ? " " +
          [
            rule.min === undefined ? "" : "≥" + rule.min + unit,
            rule.max === undefined ? "" : "≤" + rule.max + unit,
          ]
            .filter(Boolean)
            .join(" ")
        : ""
    lines.push(
      rule.hint ?? [rule.kind, rule.within, rule.selector].filter(Boolean).join(" · ") + bounds,
    )
  }
  const modules = new Map<string, string[]>()
  for (const entry of input.entries) {
    const names = modules.get(entry.from) ?? []
    names.push(entry.name)
    modules.set(entry.from, names)
  }
  for (const [from, names] of modules) lines.push(names.join(", ") + " from " + from)
  if (other.length)
    lines.push("Related · " + other.map((x) => x.name + " (" + x.preview + ")").join(", "))
  if (!first && !input.entries.length)
    lines.push("Add a layout under design.patterns in flick.config.json.")
  return [...new Set(lines)].join("\n")
}
