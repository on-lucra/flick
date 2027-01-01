import type { Preview, PreviewContext } from "../adapter.js"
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

export interface Session {
  name: string
  run(root: HTMLElement, context: PreviewContext, ready: () => Promise<void>): Promise<void>
}

export interface Entry {
  item: Session
  source: string
  selector?: string
  link: Link
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value)
}

function isPreview(value: unknown): value is Preview {
  return record(value) && typeof value.name === "string" && typeof value.mount === "function"
}

function session(item: Preview): Session {
  return {
    name: item.name,
    async run(root, context, ready) {
      const { signal } = context
      const cleanup = await item.mount(root, context)
      if (cleanup !== undefined && typeof cleanup !== "function")
        throw new Error(item.name + " must return a cleanup function or nothing.")
      try {
        if (signal.aborted) return
        const closed = new Promise<void>((resolve) =>
          signal.addEventListener("abort", () => resolve(), { once: true }),
        )
        // Do not keep the next screen waiting for fonts or images on a stale view.
        await Promise.race([ready(), closed])
        await closed
      } finally {
        await cleanup?.()
      }
    },
  }
}

async function read(source: string, effect: string | undefined) {
  const url = "/" + source.split("/").map(encodeURIComponent).join("/")
  const {
    previews,
    ready = {},
    navigation = {},
  }: { previews?: unknown; ready?: unknown; navigation?: unknown } = await import(
    /* @vite-ignore */ url
  )
  if (!record(previews) || !Object.keys(previews).length || typeof previews.name === "string")
    throw new Error("Export previews as a record of named cases.")
  if (!record(ready)) throw new Error("Export ready as a record of CSS selectors.")
  if (!record(navigation)) throw new Error("Export navigation as a record of case labels.")
  // Only load the bridge for files that supply cases instead of their own
  // mount. Keep a failed adapter import local to that file during discovery.
  const cases = Object.values(previews).some(
    (value) => record(value) && "component" in value && !isPreview(value),
  )
  const bridge: typeof import("./adapter-effect.js") | undefined =
    effect && cases ? await import(/* @vite-ignore */ effect) : undefined
  return { previews, ready, navigation, bridge }
}

export async function discover(files: string[], effect?: string) {
  const entries = new Map<string, Entry>()
  const owners = new Map<string, string>()
  const errors: string[] = []
  // Keep discovery deterministic even if imports finish out of order.
  const modules = await Promise.allSettled(files.map((file) => read(file, effect)))
  modules.forEach((result, index) => {
    const source = files[index]
    if (!source) return
    const report = (message: string) => errors.push(source + " · " + message)
    if (result.status === "rejected") {
      report(result.reason instanceof Error ? result.reason.message : "Could not load this file.")
      return
    }
    const { previews, ready, navigation, bridge } = result.value
    for (const key of Object.keys(navigation)) {
      if (!Object.hasOwn(previews, key)) report("No case matches navigation." + key + ".")
    }
    for (const key of Object.keys(ready)) {
      if (!Object.hasOwn(previews, key)) report("No case matches ready." + key + ".")
    }
    for (const [key, value] of Object.entries(previews)) {
      const item = isPreview(value) ? session(value) : bridge?.adapt(value)
      if (!key.trim() || !item || typeof item.name !== "string" || !item.name.trim()) {
        report("Give previews." + key + " a name and mount function or export an Effect UI case.")
        continue
      }
      if (item.name !== item.name.trim() || /[\p{Cc}\p{Bidi_Control}]/u.test(item.name)) {
        report("Use a single, printable name at previews." + key + ".")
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
