import type { Finding } from "./dom.js"
import type { Inspectors } from "./inspectors.js"

export interface CompositionContext {
  root: HTMLElement
  nodes: Element[]
  visible(node: Element): boolean
  box(node: Element): DOMRect
  style(node: Element): CSSStyleDeclaration
  role(node: Element): string
  classes(...roles: string[]): string
  ink(node: Element, axis: "x" | "y"): number | undefined
  contrast(node: Element, fill?: boolean | string): number | undefined
  report(node: Element, rule: string, message: string, hint: string): void
}

// One measurement cache per mounted state. Never hold on to elements after an
// edit or send field values, text snippets or a copy of the DOM to the matcher.
export function inspectComposition(
  root: HTMLElement,
  painted: Element[],
  classes: CompositionContext["classes"],
  selector: (node: Element) => string,
  ink: CompositionContext["ink"],
  tools: Inspectors,
  findings: Finding[],
  critique: boolean,
) {
  const boxes = new Map<Element, DOMRect>()
  const styles = new Map<Element, CSSStyleDeclaration>()
  const roles = new Map<Element, string>()
  function box(node: Element) {
    let rect = boxes.get(node)
    if (!rect) boxes.set(node, (rect = node.getBoundingClientRect()))
    return rect
  }
  function style(node: Element) {
    let value = styles.get(node)
    if (!value) styles.set(node, (value = getComputedStyle(node)))
    return value
  }

  const nodes = painted.filter((node) => {
    const rect = box(node)
    return rect.width > 1 && rect.height > 1
  })
  const visible = new Set(nodes)
  const semantics = [
    ["heading", "h1,h2,h3,h4,h5,h6,[role=heading]," + classes("Heading")],
    [
      "action",
      "button,[role=button],input:is([type=button],[type=submit],[type=reset])," +
        classes("Button", "IconButton"),
    ],
    ["link", "a[href],[role=link]"],
    [
      "field",
      "input,select,textarea,[role=textbox],[role=combobox],[role=searchbox],[contenteditable=true]",
    ],
    ["label", "label,legend,dt,th," + classes("Label")],
    ["icon", "svg,img,[role=img]," + classes("Icon", "Avatar")],
    ["badge", classes("Badge")],
    ["hint", "small,[role=note]," + classes("Hint")],
    ["description", "p,[role=doc-subtitle]"],
    ["strong", "strong,b"],
    ["value", "dd,data,time,output,meter,progress," + classes("Money", "Metric")],
    ["item", "li,tr,[role=listitem],[role=row]"],
    ["list", "ul,ol,tbody,[role=list],[role=rowgroup]"],
    ["section", "section,article,fieldset,[role=region]," + classes("Card")],
    ["form", "form,[role=form]"],
    ["navigation", "nav,[role=navigation],[role=tablist],[role=toolbar]"],
  ] as const
  function role(node: Element) {
    const cached = roles.get(node)
    if (cached) return cached
    const value =
      semantics.find(([, query]) => node.matches(query))?.[0] ??
      (node.childElementCount ? "group" : "text")
    roles.set(node, value)
    return value
  }
  const ctx: CompositionContext = {
    root,
    nodes,
    box,
    style,
    classes,
    ink,
    role,
    visible: (node) => visible.has(node),
    contrast: tools.contrastReader(style),
    report(node, rule, message, hint) {
      findings.push({ rule, selector: selector(node), severity: "warning", message, hint })
    },
  }
  tools.inspectGrouping(ctx)
  tools.inspectEmphasis(ctx)
  tools.inspectSurfaces(ctx)
  tools.inspectDrift(ctx)
  return {
    elements: nodes.length,
    patterns: tools.readPatterns(ctx, selector),
    critique: critique ? tools.readHierarchy(ctx, selector) : [],
  }
}
