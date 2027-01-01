import type { CompositionContext } from "./composition.js"

// Native and ARIA links tell us which control belongs to a label. Check that
// spacing supports the same reading, even when the label wraps its control.
export function inspectGrouping(ctx: CompositionContext) {
  const { nodes, root, box, style, visible, report } = ctx
  const fieldSelector =
    "input:not([type=hidden],[type=submit],[type=reset],[type=button],[type=image]),select,textarea,[role=textbox],[role=combobox],[role=searchbox],[role=spinbutton],[role=switch],[role=checkbox],[role=radio],[contenteditable=true]"
  const choices =
    "input[type=checkbox],input[type=radio],[role=checkbox],[role=radio],[role=switch]"
  const scope =
    "form,[role=form],fieldset,[role=group],[role=radiogroup],section,article,dialog,[role=dialog],td,th"
  const doc = root.ownerDocument
  const labels = new Map<Element, Element | null>()
  const owners = new Map<Element, Element | null>()
  function link(field: Element, label: Element) {
    // Don't guess whether a shared heading or one of several labels is primary.
    labels.set(field, labels.has(field) && labels.get(field) !== label ? null : label)
    owners.set(label, owners.has(label) && owners.get(label) !== field ? null : field)
  }

  type Field = { node: Element; rect: DOMRect; scope: Element; choice: boolean }
  const fields: Field[] = []
  for (const node of nodes) {
    if (node instanceof HTMLLabelElement) {
      const control = node.control
      if (control) link(control, node)
    }
    if (!node.matches(fieldSelector) || node.closest("[inert],[aria-hidden=true]")) continue
    const rect = box(node)
    if (rect.width < 4 || rect.height < 4) continue
    // A wrapping label using display:contents has no box in the painted list.
    const wrapper = node.closest("label")
    if (
      wrapper &&
      !visible(wrapper) &&
      style(wrapper).display === "contents" &&
      wrapper.control === node
    )
      link(node, wrapper)
    const id = node.getAttribute("aria-labelledby")?.trim()
    if (id && !/\s/.test(id)) {
      const label = doc.getElementById(id)
      if (label && label !== node && root.contains(label) && visible(label)) link(node, label)
    }
    fields.push({ node, rect, scope: node.closest(scope) ?? root, choice: node.matches(choices) })
  }
  if (fields.length < 2 || !labels.size) return

  // A stretched grid label, or one enclosing an input, can occupy far more
  // space than the words. Measure the first visible run, never the field value.
  const range = doc.createRange()
  function caption(label: Element) {
    const runs = doc.createTreeWalker(label, NodeFilter.SHOW_TEXT)
    for (let run = runs.nextNode(); run; run = runs.nextNode()) {
      const parent = run.parentElement
      if (!parent || parent.closest(fieldSelector + ",[aria-hidden=true],svg,[inert]")) continue
      if (!run.textContent?.trim() || (!visible(parent) && style(parent).display !== "contents"))
        continue
      range.selectNodeContents(run)
      const rect = range.getBoundingClientRect()
      if (rect.width > 1 && rect.height > 1) return { rect, em: parseFloat(style(parent).fontSize) }
    }
  }

  const linked = fields.flatMap((field) => {
    const label = labels.get(field.node)
    if (!label || owners.get(label) !== field.node) return []
    const text = caption(label)
    return text ? [{ field, label, ...text }] : []
  })
  if (!linked.length) return

  for (const [start, end, cross, far] of [
    ["top", "bottom", "left", "right"],
    ["left", "right", "top", "bottom"],
  ] as const) {
    function aligned(a: DOMRect, b: DOMRect) {
      const overlap = Math.min(a[far], b[far]) - Math.max(a[cross], b[cross])
      return overlap >= 0.6 * Math.min(a[far] - a[cross], b[far] - b[cross])
    }
    const gap = (a: DOMRect, b: DOMRect) => Math.max(a[start] - b[end], b[start] - a[end])
    const edges = fields.flatMap((field) => [
      { at: field.rect[start], field },
      { at: field.rect[end], field },
    ])
    edges.sort((a, b) => a.at - b.at)
    for (const { field, label, rect, em } of linked) {
      if (!aligned(field.rect, rect)) continue
      const own = gap(field.rect, rect)
      // Require both a clear ratio and a meaningful separation. Two distant
      // controls either side of a label give too little evidence.
      const radius = Math.min(own / 2, own - Math.max(6, em * 0.5), em * 0.75)
      if (radius < 0) continue
      let lo = 0
      let hi = edges.length
      while (lo < hi) {
        const mid = (lo + hi) >>> 1
        const edge = edges[mid]
        if (edge && edge.at < rect[start] - radius) lo = mid + 1
        else hi = mid
      }
      // Bound work for large grids where many fields share the same edge.
      let nearest = Infinity
      for (let i = lo; i < lo + 48; i++) {
        const edge = edges[i]
        if (!edge || edge.at > rect[end] + radius) break
        const other = edge.field
        if (other === field || other.scope !== field.scope || other.choice !== field.choice)
          continue
        if (!aligned(other.rect, rect) || !aligned(other.rect, field.rect)) continue
        const distance = gap(other.rect, rect)
        if (distance >= -1) nearest = Math.min(nearest, Math.max(0, distance))
      }
      if (nearest <= radius) {
        report(
          visible(label) ? label : field.node,
          "label-proximity",
          "Label is closer to another field",
          `Reduce the ${Math.round(own)}px gap. The other field is ${Math.round(nearest)}px away.`,
        )
      }
    }
  }
}
