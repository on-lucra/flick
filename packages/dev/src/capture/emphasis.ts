import type { CompositionContext } from "./composition.js"

// This function is also sent to Chrome as source. Keep its helpers local.
export function inspectEmphasis(ctx: CompositionContext) {
  const { box, style, role, contrast, report } = ctx
  const tasks =
    "form,[role=form],dialog,[role=dialog],[role=alertdialog],footer," + ctx.classes("ActionBar")
  const choices =
    "nav,[role=navigation],[role=tablist],[role=toolbar],[role=menu],[role=menubar],[role=listbox],[role=radiogroup],[inert],[aria-disabled=true],[aria-busy=true]"
  const data =
    "data,output,meter,progress,time,[role=meter],[role=progressbar]," +
    ctx.classes("Metric", "Money")

  // Restrict the comparison to nearby supporting prose. An amount, timer
  // or other datum may intentionally be the strongest type on the page.
  function hierarchy(title: Element) {
    const copy = title.nextElementSibling
    if (!copy || !ctx.visible(copy) || !title.textContent?.trim()) return
    const kind = role(copy)
    if (
      kind !== "hint" &&
      kind !== "description" &&
      !(copy.id && title.getAttribute("aria-describedby")?.split(/\s+/).includes(copy.id))
    )
      return
    const a = box(title)
    const b = box(copy)
    const head = style(title)
    const body = style(copy)
    const size = parseFloat(head.fontSize)
    const other = parseFloat(body.fontSize)
    if (
      other < size ||
      Math.max(a.left - b.right, b.left - a.right, a.top - b.bottom, b.top - a.bottom) > 1.5 * other
    )
      return
    const weight = parseFloat(body.fontWeight) - parseFloat(head.fontWeight)
    const base = contrast(title)
    const ink = contrast(copy)
    if (!base || !ink) return
    const bigger = other >= size * (weight < -100 ? 1.5 : 1.25) && ink >= base * 0.8
    const stronger = weight >= 150 && (ink >= base * 1.4 || (other >= size * 1.1 && ink >= base))
    if (!bigger && !stronger) return
    if (copy.closest(data) || copy.querySelector(data + ",button,input,select,textarea")) return
    const text = copy.textContent ?? ""
    if ((text.match(/\p{L}/gu)?.length ?? 0) <= (text.match(/\p{N}/gu)?.length ?? 0)) return
    report(
      copy,
      "inverted-hierarchy",
      bigger ? "Body text is larger than the title" : "Body text outweighs the title",
      bigger
        ? "Compare the " + body.fontSize + " text with the " + head.fontSize + " title."
        : "Reduce its weight or contrast.",
    )
  }

  // Only compare peer actions in the same decision. A toolbar, a switch,
  // identical actions on separate records and a plain native button are
  // poor evidence that a task has two competing primary actions.
  const peers = new Map<Element, Element | null>()
  function action(node: Element) {
    const parent = node.parentElement
    if (
      !parent ||
      !node.matches("button,input:is([type=submit],[type=reset],[type=button]),[role=button]") ||
      node.matches(
        ":disabled,[aria-pressed],[aria-expanded],[aria-haspopup],[role]:not([role=button])",
      ) ||
      !node.closest(tasks) ||
      node.closest(choices)
    )
      return
    const previous = peers.get(parent)
    if (previous === null) return
    const rect = box(node)
    if (rect.height < 24 || rect.width < rect.height * 1.2) return
    if (!(node instanceof HTMLInputElement) && !/\p{L}/u.test(node.textContent ?? "")) return
    const fill = contrast(node, true)
    if (!fill || fill < 2 || (contrast(node) ?? 0) < 3) return
    peers.set(parent, node)
    if (!previous) return
    const other = box(previous)
    const height = Math.min(rect.height, other.height)
    const gapX = Math.max(rect.left - other.right, other.left - rect.right)
    const gapY = Math.max(rect.top - other.bottom, other.top - rect.bottom)
    const sameRow = gapY <= -0.8 * height && gapX >= 3 && gapX <= height * 2
    const sameColumn =
      gapX <= -0.8 * Math.min(rect.width, other.width) && gapY >= 3 && gapY <= height
    if ((!sameRow && !sameColumn) || Math.max(rect.height, other.height) > height * 1.25) return
    const prior = contrast(previous, true)
    if (!prior || Math.max(prior, fill) > Math.min(prior, fill) * 1.5) return
    const size = parseFloat(style(node).fontSize)
    const first = parseFloat(style(previous).fontSize)
    if (Math.max(size, first) > Math.min(size, first) * 1.2) return
    peers.set(parent, null)
    report(
      node.matches(":is(button,input)[type=submit]") ? previous : node,
      "competing-actions",
      "Two actions compete",
      "Use a quieter fill for one button.",
    )
  }

  for (const node of ctx.nodes) {
    const kind = role(node)
    if (kind === "heading") hierarchy(node)
    if (kind === "action") action(node)
  }
}
