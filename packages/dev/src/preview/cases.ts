import * as Case from "effect/ui/testing/Case"
import type { PreviewNavigation } from "../types.js"

export type Link = NonNullable<PreviewNavigation<Record<string, unknown>>[string]>

function validLink(value: unknown): value is Link {
  if (!record(value)) return false
  for (const text of [value.label, value.group]) {
    if (text !== undefined && (typeof text !== "string" || !text.trim())) return false
  }
  const { glyph, tone } = value
  if (
    tone !== undefined &&
    (typeof tone !== "string" || !/^(blue|pink|violet|orange|green|yellow)$/u.test(tone))
  )
    return false
  if (glyph === undefined) return true
  if (!record(glyph) || typeof glyph.path !== "string" || !glyph.path.trim()) return false
  if (glyph.detail !== undefined && typeof glyph.detail !== "string") return false
  const { shift } = glyph
  return (
    shift === undefined ||
    (Array.isArray(shift) && shift.length === 2 && shift.every(Number.isFinite))
  )
}

export interface Entry {
  item: Case.Case<Case.AnyComponent, never>
  source: string
  selector?: string
  link: Link
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

// BrowserCase provides the HTML host. Each case supplies its other services
// through its Layer. Missing services surface at the actual mount.
function isPreview(value: unknown): value is Entry["item"] {
  return (
    Case.isCase(value) &&
    typeof value.name === "string" &&
    value.name.trim().length > 0 &&
    !!value.component?.definition?.name
  )
}

async function read(source: string) {
  const url = "/" + source.split("/").map(encodeURIComponent).join("/")
  const {
    previews,
    ready = {},
    navigation = {},
  }: { previews?: unknown; ready?: unknown; navigation?: unknown } = await import(
    /* @vite-ignore */ url
  )
  if (!record(previews) || !Object.keys(previews).length || Case.isCase(previews))
    throw new Error("Export previews as a record of named Effect cases.")
  if (!record(ready)) throw new Error("Export ready as a record of CSS selectors.")
  if (!record(navigation)) throw new Error("Export navigation as a record of case labels.")
  return { previews, ready, navigation }
}

export async function discover(files: string[]) {
  const entries = new Map<string, Entry>()
  const owners = new Map<string, string>()
  const errors: string[] = []
  // Keep discovery deterministic even if imports finish out of order.
  const modules = await Promise.allSettled(files.map(read))
  modules.forEach((result, index) => {
    const source = files[index]
    if (!source) return
    const report = (message: string) => errors.push(source + " · " + message)
    if (result.status === "rejected") {
      report(result.reason instanceof Error ? result.reason.message : "Could not load this file.")
      return
    }
    const { previews, ready, navigation } = result.value
    for (const key of Object.keys(navigation)) {
      if (!Object.hasOwn(previews, key)) report("No case matches navigation." + key + ".")
    }
    for (const key of Object.keys(ready)) {
      if (!Object.hasOwn(previews, key)) report("No case matches ready." + key + ".")
    }
    for (const [key, item] of Object.entries(previews)) {
      if (!key.trim() || !isPreview(item)) {
        report("Expected a named Effect case at previews." + key + ".")
        continue
      }
      const owner = owners.get(item.name)
      if (owner) {
        entries.delete(item.name)
        report("Duplicate " + item.name + " in " + owner + ".")
        continue
      }
      owners.set(item.name, source)
      const link = Object.hasOwn(navigation, key) ? navigation[key] : {}
      if (!validLink(link)) {
        report("Check the label, group, glyph and tone in navigation." + key + ".")
        continue
      }
      const selector = Object.hasOwn(ready, key) ? ready[key] : undefined
      if (selector === undefined) {
        entries.set(item.name, { item, source, link })
        continue
      }
      if (typeof selector !== "string" || !selector.trim()) {
        report("Set ready." + key + " to a CSS selector.")
        continue
      }
      try {
        document.createDocumentFragment().querySelector(selector)
        entries.set(item.name, { item, source, selector, link })
      } catch {
        report("Invalid CSS selector at ready." + key + ".")
      }
    }
  })
  if (!entries.size && !errors.length) errors.push("Add a *.preview.ts file or run flick mock.")
  return { entries, errors }
}
