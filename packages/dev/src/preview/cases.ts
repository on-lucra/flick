import * as Case from "effect/ui/testing/Case"

export interface Entry {
  item: Case.Case<Case.AnyComponent, never>
  source: string
  selector?: string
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
  const { previews, ready = {} }: { previews?: unknown; ready?: unknown } = await import(
    /* @vite-ignore */ url
  )
  if (!record(previews) || !Object.keys(previews).length || Case.isCase(previews))
    throw new Error("Export previews as a record of named Effect cases.")
  if (!record(ready)) throw new Error("Export ready as a record of CSS selectors.")
  return { previews, ready }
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
    const { previews, ready } = result.value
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
      const selector = Object.hasOwn(ready, key) ? ready[key] : undefined
      if (selector === undefined) {
        entries.set(item.name, { item, source })
        continue
      }
      if (typeof selector !== "string" || !selector.trim()) {
        report("Set ready." + key + " to a CSS selector.")
        continue
      }
      try {
        document.createDocumentFragment().querySelector(selector)
        entries.set(item.name, { item, source, selector })
      } catch {
        report("Invalid CSS selector at ready." + key + ".")
      }
    }
  })
  if (!entries.size && !errors.length) errors.push("Add a *.preview.ts file or run flick mock.")
  return { entries, errors }
}
