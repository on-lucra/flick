import { catalogFor } from "./guard/catalog.js"
import type { Entry, Project } from "./types.js"

const componentName = /^[A-Z][a-zA-Z0-9]*$/u
const iconName = /^[a-zA-Z_$][a-zA-Z0-9_$]*$/u

/** Icons can share a name with a component from a different module. */
export function assertComponentNames(components: readonly Entry[]): void {
  const names = new Map(
    components.filter((entry) => entry.kind !== "icon").map((entry) => [entry.name, entry]),
  )
  const declared = new Set<string>()
  const imports = new Set<string>()
  const alternatives = new Set<string>()
  const used = new Map<string, string>()
  const replaced = new Set<string>()
  for (const entry of components) {
    const icon = entry.kind === "icon"
    if (!(icon ? iconName : componentName).test(entry.name))
      throw new Error(icon ? "Use a valid icon export name." : "Use a PascalCase component name.")
    if (entry.role && !componentName.test(entry.role))
      throw new Error(entry.name + ".role needs a PascalCase name.")
    if (
      entry.classes &&
      (new Set(entry.classes).size !== entry.classes.length ||
        entry.classes.some((token) => !/^[a-zA-Z_][\w-]*$/u.test(token)))
    )
      throw new Error(entry.name + ".classes needs unique class names without leading dots.")
    if (
      !entry.from.trim() ||
      entry.from !== entry.from.trim() ||
      /['"`\\]|^([A-Za-z][\w+.-]*:|\/)/u.test(entry.from)
    )
      throw new Error(entry.name + ".from needs a local import path or package name.")
    for (const alias of entry.alternatives ?? []) {
      const key = alias.toLowerCase()
      if (!componentName.test(alias) || alternatives.has(key) || used.has("component:" + key))
        throw new Error(
          "Expected a unique, unregistered component name in " + entry.name + ".alternatives.",
        )
      alternatives.add(key)
    }
    if (entry.replaces) {
      const base = names.get(entry.replaces)
      if (!entry.file || !base || base.kind === "icon" || base.replaces)
        throw new Error(
          entry.name + " needs a local file and a registered base component to replace.",
        )
      if (entry.role && entry.role !== (base.role ?? base.name))
        throw new Error(entry.name + " must keep the role of " + base.name + ".")
      if (replaced.has(base.name)) throw new Error("Choose one replacement for " + base.name + ".")
      replaced.add(base.name)
    }

    const group = icon ? "icon:" : "component:"
    const key = group + entry.name.toLowerCase()
    const specifier = entry.from + "#" + entry.name.toLowerCase()
    if (declared.has(key) || imports.has(specifier))
      throw new Error("Duplicate catalog export " + specifier + ".")
    declared.add(key)
    imports.add(specifier)
    const owner = entry.replaces ?? entry.name
    for (const key of [entry.name, entry.role]) {
      if (!key) continue
      const alias = group + key.toLowerCase()
      if (!icon && alternatives.has(key.toLowerCase()))
        throw new Error("Remove registered component " + key + " from alternatives.")
      if (used.has(alias) && used.get(alias) !== owner)
        throw new Error("Conflicting names or roles in the catalog. Check " + key + ".")
      used.set(alias, owner)
    }

    // Metadata is printed to terminals as plain text.
    for (const [field, value] of Object.entries(entry)) {
      for (const part of Array.isArray(value) ? value : [value]) {
        const text = field === "example" ? part.replace(/\r?\n|\t/gu, "") : part
        if (/[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(text))
          throw new Error(entry.name + "." + field + " contains unsafe control characters.")
      }
    }
  }
}

function entries(project: Project): readonly Entry[] {
  const { replacements, role } = catalogFor(project)
  if (!replacements.size) return project.components
  // Keep the original metadata available to qualified lookups. A wrapper's
  // props can differ, so never rewrite a hidden component's example as code.
  return project.components
    .filter((entry) => entry.kind === "icon" || !replacements.has(entry.name))
    .map((entry) => {
      if (entry.kind === "icon") return entry
      const related = entry.related?.map((name) => replacements.get(name)?.name ?? name)
      const stale = entry.example.match(/[\w$]+/gu)?.some((name) => replacements.has(name))
      return {
        ...entry,
        ...(entry.replaces ? { role: role(entry) } : {}),
        ...(stale ? { example: "" } : {}),
        ...(related
          ? { related: [...new Set(related)].filter((name) => name !== entry.name) }
          : {}),
      }
    })
}

function words(text: string): string[] {
  return (
    text
      .normalize("NFKC")
      .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2")
      .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
      .toLowerCase()
      .match(/[\p{L}\p{N}\p{M}]+/gu) ?? []
  )
}

// Match short conversational queries ("how do I filter a table?") to
// phrases in the catalog without letting common words dominate the results.
const fillers = new Set("a an the for in of to with how do i can my on and what use".split(" "))
export function terms(value: string) {
  return words(value)
    .filter((word) => !fillers.has(word))
    .map((word) =>
      word.length > 3 && !/(?:ss|us|is)$/u.test(word) ? word.replace(/s$/u, "") : word,
    )
}

function matches(entry: Entry, key: string) {
  return [entry.name, entry.role, entry.replaces].some((item) => item?.toLowerCase() === key)
}

function rank(entry: Entry, intent: readonly string[], name: string, role?: Entry) {
  if (matches(entry, name)) return { entry, score: 10000, complete: true }
  // Keep role vocabulary searchable even for a wrapper with different props.
  // The wrapper's import, example and constraints always come from its owner.
  const names = terms([entry.name, entry.role, entry.replaces].join(" "))
  const aliases = [
    ...entry.keywords,
    ...(entry.alternatives ?? []),
    ...(role?.keywords ?? []),
    ...(role?.alternatives ?? []),
  ].map(terms)
  if (entry.kind === "icon") aliases.push(["icon"], [...names, "icon"])
  const keywords = new Set(aliases.flat())
  const phrases = new Set(aliases.map((alias) => alias.join(" ")))
  const purpose = new Set(terms(role ? entry.purpose + " " + role.purpose : entry.purpose))
  const exact = phrases.has(intent.join(" "))
  let score = 0
  let hits = 0
  for (const token of intent) {
    if (names.includes(token)) score += 40
    else if (phrases.has(token)) score += 35
    else if (keywords.has(token)) score += 30
    else if (purpose.has(token)) score += 15
    else if (token.length >= 3 && names.some((part) => part.startsWith(token))) score += 10
    else continue
    hits++
  }
  return { entry, score: score + (exact ? 500 : 0), complete: hits === intent.length }
}

// The edit budget bounds the search to two levels, even for long queries.
function near(a: string, b: string, budget: number): boolean {
  if (a === b) return true
  if (budget === 0 || Math.abs(a.length - b.length) > budget) return false
  let i = 0
  while (a[i] === b[i]) i++
  return (
    near(a.slice(i + 1), b.slice(i), budget - 1) ||
    near(a.slice(i), b.slice(i + 1), budget - 1) ||
    near(a.slice(i + 1), b.slice(i + 1), budget - 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && near(a.slice(i + 2), b.slice(i + 2), budget - 1))
  )
}

function suggestions(all: readonly Entry[], name: string): readonly Entry[] {
  if (name.length < 3) return []
  const close = (budget: number) =>
    all.filter(
      (entry) =>
        near(name, entry.name.toLowerCase(), budget) ||
        (entry.replaces && near(name, entry.replaces.toLowerCase(), budget)) ||
        (entry.role && near(name, entry.role.toLowerCase(), budget)),
    )
  const closest = close(1)
  return closest.length || name.length < 5 ? closest : close(2)
}

function search(project: Project, all: readonly Entry[], query: string): readonly Entry[] {
  const { names } = catalogFor(project)
  const name = words(query).join("")
  const intent = terms(query)
  if (!intent.length) return all.filter((entry) => matches(entry, name))
  const results = all
    .map((entry) =>
      rank(entry, intent, name, entry.replaces ? names.get(entry.replaces) : undefined),
    )
    .filter((item) => item.score > 0)
  if (!results.length) return suggestions(all, name)
  // If every term matched, omit partial hits like the rest of an icon set.
  const complete = results.filter((item) => item.complete)
  return (complete.length ? complete : results)
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(!!b.entry.replaces) - Number(!!a.entry.replaces) ||
        a.entry.name.localeCompare(b.entry.name, "en"),
    )
    .map((item) => item.entry)
}

/** Search the project's preferred exports. An empty query lists them all. */
export function find(project: Project, query: string): readonly Entry[] {
  const all = entries(project)
  return query.trim() ? search(project, all, query) : all
}

/** Resolve a project name, role, or an explicit module#Export. */
export function inspect(project: Project, name: string): Entry {
  if (!project.components.length)
    throw new Error("Empty catalog. Add components or icons to flick.config.json.")
  const requested = name.trim().normalize("NFKC")
  const marker = requested.lastIndexOf("#")
  const from = marker >= 0 ? requested.slice(0, marker) : undefined
  const key = requested.slice(marker + 1).toLowerCase()
  const all =
    from === undefined
      ? entries(project)
      : project.components.filter((entry) => entry.from === from)
  const match =
    from === undefined
      ? (all.find((entry) => entry.kind !== "icon" && matches(entry, key)) ??
        all.find((entry) => entry.kind === "icon" && matches(entry, key)))
      : all.find((entry) => entry.name.toLowerCase() === key)
  if (match) return match
  const close = suggestions(all, key)
  const options = (close.length ? close : search(project, all, key))
    .slice(0, 3)
    .map((entry) => (from ? from + "#" + entry.name : entry.name))
  throw new Error(
    options.length
      ? "Unknown catalog entry. Did you mean " + options.join(", ") + "?"
      : "Unknown catalog entry. Run flick find to search this project.",
  )
}
