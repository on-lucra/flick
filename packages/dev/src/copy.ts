import type { CopyBudget, CopyIssue, CopyPolicy, CopyRole } from "./types.js"

const budget = (words: number, characters: number) => Object.freeze({ words, characters })

export const copyDefaults: Readonly<Record<CopyRole, CopyBudget>> = Object.freeze({
  action: budget(3, 24),
  navigation: budget(3, 24),
  badge: budget(3, 18),
  label: budget(5, 40),
  placeholder: budget(5, 48),
  heading: budget(7, 56),
  tooltip: budget(10, 72),
  notice: budget(14, 100),
  hint: budget(16, 112),
  error: budget(16, 112),
  description: budget(16, 112),
  body: budget(32, 220),
})

interface Language {
  tag: string
  language: string
  base: string
  supported?: string
  words?: Intl.Segmenter
  graphemes?: Intl.Segmenter
}

// Reuse ICU dictionaries across files in the editor, bounded for multilingual catalogs.
const languages = new Map<string, Language>()

function languageFor(locale = "en"): Language {
  const cached = languages.get(locale)
  if (cached) return cached
  let tag = "en"
  try {
    tag = Intl.getCanonicalLocales(locale.replaceAll("_", "-"))[0] ?? "en"
  } catch {
    // A preview can supply an unknown language tag. Use deterministic English defaults.
  }
  const parsed =
    typeof Intl !== "undefined" && typeof Intl.Locale === "function"
      ? new Intl.Locale(tag)
      : undefined
  const result: Language = {
    tag,
    language: parsed?.language ?? tag.split("-")[0] ?? tag,
    base: parsed?.baseName ?? tag,
  }
  if (typeof Intl !== "undefined" && typeof Intl.Segmenter === "function") {
    result.supported = Intl.Segmenter.supportedLocalesOf(tag)[0] ?? "en"
  }
  if (languages.size >= 32) languages.clear()
  languages.set(locale, result)
  return result
}

const webAddress = /\b(?:https?:\/\/|www\.)[^\s<>]+/giu
const credential =
  /\b(?:bearer\s+\S+|(?:password|passcode|(?:access[ _-]?)?token|secret|api[ _-]?key)\s*[:=]|(?:gh[pousr]_|github_pat_|sk[-_]|xox[baprs]-|eyJ)[\w.-]{10,})/iu

/** A diagnostic sample only. Never pass user-entered values to the copy checker. */
export function excerpt(text: string): string {
  const clean = text.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim()
  if (credential.test(clean)) return "[redacted]"
  const safe = clean
    .replace(webAddress, "[link]")
    .replace(/(?<!\S)[^\s@]+@[^\s@]+\.[^\s@]+/gu, "[email]")
  if (safe.length <= 48) return safe
  // Leave room for 48 surrogate pairs and one extra to detect overflow.
  const sample = Array.from(safe.slice(0, 98))
  return sample.length > 48 ? sample.slice(0, 47).join("") + "…" : safe
}

// Count a named substitution as one token. Never swallow the prose in ICU plural branches.
const substitution =
  /\{\{\s*-?\s*[\p{L}\p{N}_.-]+\s*\}\}|[$%]?\{\s*[\p{L}\p{N}_.-]+(?:\s*,\s*(?:number|date|time)(?:\s*,\s*[\w.-]+)?)?\s*\}|%(?:\d+\$)?(?:\.\d+)?[sdfiu]\b/gu
const filler =
  /^(?:please (?:note|be aware) that|it(?:'s|’s| is) important to note that|we (?:would like|want) to (?:let you know|inform you) that|(?:here|on this page) you can|this (?:page|screen|section) (?:allows|enables) you to)\b/i

function measure(value: string, locale: Language) {
  // Most control labels need neither a dictionary lookup nor a grapheme scan.
  if (/^[a-z0-9 ]+$/i.test(value)) {
    return { words: value.split(" ").length, characters: value.length }
  }
  let words = 0
  if (locale.supported) {
    locale.words ??= new Intl.Segmenter(locale.supported, { granularity: "word" })
    for (const part of locale.words.segment(value)) if (part.isWordLike) words++
  } else {
    words = value.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}_'’]*/gu)?.length ?? 0
  }
  let characters = value.length
  if (/[^\p{ASCII}]/u.test(value)) {
    characters = 0
    if (locale.supported) {
      locale.graphemes ??= new Intl.Segmenter(locale.supported, { granularity: "grapheme" })
    }
    for (const _ of locale.graphemes?.segment(value) ?? value) characters++
  }
  return { words, characters }
}

/** Check visible copy without rewriting it or trimming a user's accessible name. */
export function inspectCopy(text: string, role: CopyRole, policy: CopyPolicy = {}): CopyIssue[] {
  const value = text
    .replace(webAddress, " ")
    .replace(/\p{Bidi_Control}/gu, "")
    .replace(/[\s\u200B]+/gu, " ")
    .trim()
    .replace(substitution, "X")
  if (!value) return []
  const locale = languageFor(policy.locale)
  const limit = {
    ...copyDefaults[role],
    ...policy.limits?.[role],
    ...policy.locales?.[locale.language]?.[role],
    ...(locale.base !== locale.tag ? policy.locales?.[locale.base]?.[role] : undefined),
    ...policy.locales?.[locale.tag]?.[role],
    ...(policy.locale && policy.locale !== locale.tag
      ? policy.locales?.[policy.locale]?.[role]
      : undefined),
  }
  const { words, characters } = measure(value, locale)
  const leadIn = locale.language === "en" && filler.test(value)
  if (!leadIn && words <= limit.words && characters <= limit.characters) return []
  const label = role.charAt(0).toUpperCase() + role.slice(1)
  const issues: CopyIssue[] = []
  const excess: string[] = []
  if (words > limit.words) excess.push(words + "/" + limit.words + " words")
  if (characters > limit.characters)
    excess.push(characters + "/" + limit.characters + " characters")
  if (excess.length) {
    issues.push({
      rule: "copy-length",
      role,
      words,
      characters,
      limit,
      message: label + " too long (" + excess.join(", ") + ").",
      hint:
        role === "action"
          ? "Use a verb and its object."
          : "Keep one idea. Preserve essential details.",
    })
  }
  if (leadIn) {
    issues.push({
      rule: "copy-filler",
      role,
      words,
      characters,
      limit,
      message: label + " starts with filler.",
      hint: "Lead with the action or result.",
    })
  }
  return issues
}
