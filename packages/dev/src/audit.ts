import { excerpt, inspectCopy } from "./copy.js"
import { applyPolicy } from "./policy.js"
import type { inspectDom } from "./capture/dom.js"
import type { Diagnostic, Project } from "./types.js"

type Evidence = ReturnType<typeof inspectDom>
type Send = <T>(method: string, params?: object) => Promise<T>
interface DomNode {
  backendNodeId: number
  localName: string
  attributes?: string[]
  children?: DomNode[]
}
interface AccessibleNode {
  backendDOMNodeId?: number
  ignored: boolean
  name?: {
    value?: string
    sources?: {
      type: string
      superseded?: boolean
      value?: { value?: string }
      nativeSource?: string
    }[]
  }
  properties?: { name: string; value: { value: unknown } }[]
}

// The accessibility tree can omit, reorder or merge DOM nodes. Join by
// Chrome's internal node identity, never by role, text or AX tree position.
function elements(root: DomNode) {
  const result: DomNode[] = []
  function visit(node: DomNode, inside: boolean) {
    if (inside && node.localName) result.push(node)
    const isRoot = node.attributes?.some(
      (attr, i, list) => i % 2 === 0 && attr === "id" && list[i + 1] === "flick-root",
    )
    for (const child of node.children ?? []) visit(child, inside || !!isRoot)
  }
  visit(root, false)
  return result
}

async function names(evidence: Evidence, send: Send) {
  if (!evidence.controls.length) return
  const [{ root }, { nodes }] = await Promise.all([
    send<{ root: DomNode }>("DOM.getDocument", { depth: -1 }),
    send<{ nodes: AccessibleNode[] }>("Accessibility.getFullAXTree"),
  ])
  const byId = new Map(
    nodes.filter((node) => !node.ignored).map((node) => [node.backendDOMNodeId, node]),
  )
  const dom = elements(root)
  for (const control of evidence.controls) {
    const { selector, role, locale } = control
    const node = dom[control.index]
    if (!node || node.localName !== control.tag || dom.length !== evidence.count)
      throw new Error("View changed during inspection. Set a stable ready selector.")
    const accessible = byId.get(node.backendNodeId)
    const name = accessible?.name?.value?.trim()
    const source = accessible?.name?.sources?.find((item) => !item.superseded && item.value?.value)
    if (!name || source?.type === "placeholder") {
      evidence.findings.push({
        selector,
        rule: "missing-label",
        severity: "error",
        message: name ? "Only a placeholder names this field." : "Missing accessible name.",
        hint:
          control.tag === "img"
            ? "Describe the image or set alt to an empty string for decoration."
            : "Provide a label or a concise accessible name.",
      })
      continue
    }
    if (
      control.disabled &&
      !accessible?.properties?.some((p) => p.name === "disabled" && p.value.value === true)
    )
      evidence.findings.push({
        selector,
        rule: "disabled-state",
        severity: "error",
        message: "The browser exposes this disabled control as enabled.",
        hint: "Use the control’s native disabled state.",
      })
    // Visible labels are inspected at their own node. Also cover names supplied
    // through ARIA and names assembled from multiple fragments or image alt text.
    if (!source?.nativeSource?.startsWith("label")) {
      // Chrome includes inline amounts and dates in names computed from
      // contents. Explicit ARIA names always keep their full authored text.
      let text = name
      if (source?.type === "contents" && control.values.length) {
        const plain = (s: string) =>
          s
            .replace(/\p{Bidi_Control}/gu, "")
            .replace(/\s+/gu, " ")
            .trim()
        text = plain(name)
        for (const amount of control.values) text = text.replace(plain(amount), " ")
      }
      if (text.trim()) evidence.phrases.push({ selector, role, locale, text })
    }
  }
}

export async function audit(
  project: Project,
  id: string,
  evidence: Evidence,
  send: Send,
): Promise<Diagnostic[]> {
  const file = evidence.source
  if (!file) throw new Error("The preview did not identify its source file.")
  await names(evidence, send)
  const location = { file, line: 0, column: 0, key: id }
  const diagnostics: Diagnostic[] = []
  function add(diagnostic: Diagnostic) {
    const result = applyPolicy(project, diagnostic)
    if (result) diagnostics.push(result)
  }
  for (const finding of evidence.findings) add({ ...location, ...finding })
  const seen = new Set<string>()
  for (const { text, selector, role, locale } of evidence.phrases) {
    const key = JSON.stringify([selector, role, text.replace(/\s+/gu, " ").trim()])
    if (seen.has(key)) continue
    seen.add(key)
    for (const issue of inspectCopy(text, role, { ...project.copy, locale })) {
      add({
        ...location,
        selector,
        ...issue,
        severity: issue.rule === "copy-length" ? "error" : "warning",
        excerpt: excerpt(text),
      })
    }
  }
  return diagnostics
}
