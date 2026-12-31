import type { CaptureResult, CopyRole, Diagnostic } from "../types.js"

export type Finding = Pick<Diagnostic, "rule" | "severity" | "message" | "hint"> & {
  selector: string
}
export type Phrase = { selector: string; role: CopyRole; text: string; locale: string }
export type Control = Omit<Phrase, "text"> & {
  index: number
  tag: string
  disabled: boolean
  values: string[]
}

// This function crosses the private pipe as source. Keep it self-contained.
// Nothing is injected into the rendered markup, including selector markers.
export function inspectDom(root: HTMLElement) {
  const findings: Finding[] = []
  const money: NonNullable<CaptureResult["money"]>[number][] = []
  const controls: Control[] = []
  const phrases: Phrase[] = []
  const ids = new Map<string, number>()
  for (const node of document.querySelectorAll("[id]"))
    ids.set(node.id, (ids.get(node.id) ?? 0) + 1)
  const nodes = Array.from(root.querySelectorAll("*"))
  const names = new Map<Element, string>()
  function selector(node: Element): string {
    const known = names.get(node)
    if (known) return known
    if (node === root) return "#flick-root"
    if (node.id && ids.get(node.id) === 1) return "#" + CSS.escape(node.id)
    const parent = node.parentElement
    if (!parent) return node.localName
    const cls = Array.from(node.classList).find((c) => /^[a-z_][a-z0-9_-]{0,39}$/i.test(c))
    const step = node.localName + (cls ? "." + CSS.escape(cls) : "")
    const index = Array.prototype.indexOf.call(parent.children, node) + 1
    const path =
      selector(parent) +
      " > " +
      step +
      (parent.childElementCount > 1 ? ":nth-child(" + index + ")" : "")
    names.set(node, path)
    return path
  }
  function report(
    node: Element,
    rule: string,
    message: string,
    hint: string,
    severity: Finding["severity"] = "error",
  ) {
    findings.push({ selector: selector(node), rule, message, hint, severity })
  }
  const visible = (node: Element) =>
    node.checkVisibility({ visibilityProperty: true, opacityProperty: true })
  const locale = (node: Element) =>
    node.closest("[lang]")?.getAttribute("lang") || document.documentElement.lang
  const screen =
    nodes.find((node) => node.hasAttribute("data-flick") && visible(node)) ??
    document.documentElement
  const data = 'data[value]:not([value=""]),time'
  function recordAmount(node: Element) {
    // The value is currency + an exact decimal. Never parse localized text
    // or round a large amount through a JavaScript number.
    const match =
      node instanceof HTMLDataElement &&
      /^([A-Z]{3}) (-?(?:0|[1-9]\d*)(?:\.(\d+))?)$/.exec(node.value)
    const formatted = node.textContent
    if (!match || !match[1] || !match[2] || !formatted?.trim()) {
      report(
        node,
        "invalid-structure",
        "Missing currency or exact decimal.",
        "Render the amount with Money.",
      )
      return
    }
    money.push({
      currency: match[1],
      decimal: match[2],
      digits: match[3]?.length ?? 0,
      formatted,
    })
  }
  const action =
    "button,input:is([type=submit],[type=reset],[type=button],[type=image]),[role=button],[role=menuitem],summary"
  const link = "a[href],[role=link],[role=tab],.fl-breadcrumbs [aria-current]"
  const heading =
    "h1,h2,h3,h4,h5,h6,[role=heading],.fl-settings > legend,.fl-identity-name > strong"
  const target =
    action +
    ",a[href],input:not([type=hidden]),select,textarea,[role=tab],[role=link],[role=checkbox],[role=radio],[role=switch],[role=combobox],[role=textbox],[role=slider]"
  const named =
    target +
    ',[role=radiogroup],[role=tablist],[role=tabpanel],[role=dialog],[role=alertdialog],dialog,[role=region],[role=progressbar],progress,[role=img]:not([aria-hidden=true]),img:not([alt=""],[aria-hidden=true],[role=presentation],[role=none])'
  const label =
    "label,legend,th,.fl-label,.fl-select-value,.fl-text--label,.fl-metric > dt,.fl-facts > div > dt,.fl-loading > [role=status]"
  const sentence = [
    action,
    link,
    heading,
    label,
    ".fl-badge,.fl-hint,.fl-metric-detail,span.fl-error,.fl-dialog-description,.fl-identity-name > small,.fl-action-status",
  ].join(",")
  const refs = [
    "aria-labelledby",
    "aria-describedby",
    "aria-errormessage",
    "aria-controls",
    "aria-owns",
    "aria-activedescendant",
    "aria-details",
    "list",
    "form",
    "headers",
  ]
  const modal = root.querySelector(":modal")
  const fragments = new Map<Element, string[]>()

  function copyRole(node: Element): CopyRole {
    if (node.matches(link)) return "navigation"
    if (node.matches(action)) return "action"
    if (node.matches(heading + ",dialog,[role=dialog],[role=alertdialog],.fl-card-header"))
      return "heading"
    if (node.matches("img,[role=img],.fl-dialog-description")) return "description"
    if (node.matches(".fl-badge")) return "badge"
    if (node.matches(label)) return "label"
    if (node.matches(".fl-hint,.fl-metric-detail,small")) return "hint"
    if (node.matches("span.fl-error")) return "error"
    if (node.matches(".fl-state--empty p")) return "body"
    if (node.matches(".fl-state--error p,.fl-description")) return "description"
    if (node.closest(".fl-action-status,.fl-notice,[role=status],[role=alert]")) return "notice"
    return "body"
  }
  function phrase(node: Element, role: CopyRole, text: string | null) {
    if (text?.trim())
      phrases.push({ selector: selector(node), role, text: text.trim(), locale: locale(node) })
  }
  function collectText(node: Element, words: string) {
    // Exclude the datum itself. A parent, sibling, title or accessible label
    // can still contain copy, even when the same control displays an amount.
    if (node.matches(data)) return
    if (node.matches(".fl-progress > [aria-hidden=true]") && /^\d{1,3}%$/.test(words.trim())) return
    if (node.matches(".fl-label > [aria-hidden=true]") && words.trim() === "*") return
    if (
      node.closest(
        "script,style,template,textarea,select,code,pre,[contenteditable]:not([contenteditable=false]),.fl-table-label",
      )
    )
      return
    let owner = node.closest(sentence)
    if (!owner) {
      if (node.matches(".fl-avatar")) return
      owner = node
      // Keep inline emphasis with its sentence. Never join adjacent flex or grid cells.
      while (
        owner.parentElement &&
        owner.parentElement !== root &&
        getComputedStyle(owner).display === "inline" &&
        !/(flex|grid)/.test(getComputedStyle(owner.parentElement).display)
      )
        owner = owner.parentElement
    }
    const group = fragments.get(owner) ?? []
    group.push(words)
    fragments.set(owner, group)
  }

  function associations(node: Element) {
    if (
      node instanceof HTMLLabelElement &&
      node.hasAttribute("for") &&
      (!node.control || !root.contains(node.control))
    )
      report(
        node,
        "broken-reference",
        "Label has no matching control.",
        "Match for to a form control’s id.",
      )
    for (const attr of refs) {
      const value = node.getAttribute(attr)
      if (value === null) continue
      if (
        !value.trim() ||
        value
          .trim()
          .split(/\s+/)
          .some((id) => !root.contains(document.getElementById(id)))
      )
        report(
          node,
          "broken-reference",
          attr + " points to a missing element.",
          "Reference an id in this case.",
        )
    }
  }

  function clipped(node: Element) {
    if (
      node.matches("input,textarea,select,svg,img,canvas,[aria-hidden=true]") ||
      node.clientWidth <= 1 ||
      node.clientHeight <= 1
    )
      return
    const wide = node.scrollWidth - node.clientWidth
    const tall = node.scrollHeight - node.clientHeight
    if (wide <= 1 && tall <= 1) return
    const css = getComputedStyle(node)
    const hidden = (value: string) => value === "hidden" || value === "clip"
    const x = wide > 1 && hidden(css.overflowX) && css.textOverflow !== "ellipsis"
    const y = tall > 1 && hidden(css.overflowY) && !(parseInt(css.webkitLineClamp, 10) > 0)
    if (!x && !y) return
    const rect = node.getBoundingClientRect()
    const left = rect.left + node.clientLeft,
      top = rect.top + node.clientTop
    const outside = (r: DOMRect) =>
      r.width > 0 &&
      r.height > 0 &&
      ((x && (r.left < left - 1 || r.right > left + node.clientWidth + 1)) ||
        (y && (r.top < top - 1 || r.bottom > top + node.clientHeight + 1)))
    // Decoration can extend past a rounded card. Require evidence of cut-off
    // text or a control, and let nested scroll/ellipsis regions own their clips.
    const range = document.createRange()
    const walker = document.createTreeWalker(node, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode(child) {
        if (child instanceof Element) {
          if (!visible(child) || child.matches("[aria-hidden=true]"))
            return NodeFilter.FILTER_REJECT
          if (child.matches(target)) return NodeFilter.FILTER_ACCEPT
          const style = getComputedStyle(child)
          if ((x && style.overflowX !== "visible") || (y && style.overflowY !== "visible"))
            return NodeFilter.FILTER_REJECT
          return NodeFilter.FILTER_SKIP
        }
        return child.textContent?.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP
      },
    })
    for (let child = walker.nextNode(); child; child = walker.nextNode()) {
      range.selectNodeContents(child)
      if (
        child instanceof Element
          ? outside(child.getBoundingClientRect())
          : Array.from(range.getClientRects()).some(outside)
      ) {
        report(
          node,
          "clipping",
          "Content is clipped by " + (x ? wide : tall) + " px.",
          "Allow wrapping, grow the container or add scoped scrolling.",
        )
        return
      }
    }
  }

  function control(node: Element, index: number) {
    const aria = node.getAttribute("aria-disabled")?.toLowerCase()
    const native = node.matches(":disabled")
    if (
      (aria !== undefined && aria !== "true" && aria !== "false") ||
      (native && aria === "false") ||
      (node.hasAttribute("disabled") && !native && aria !== "true")
    )
      report(
        node,
        "disabled-state",
        "Invalid or conflicting disabled state.",
        "Use native disabled where available. Keep aria-disabled consistent.",
      )
    const disabled = native || aria === "true"
    const role = copyRole(node)
    controls.push({
      index,
      tag: node.localName,
      selector: selector(node),
      disabled,
      values: Array.from(node.querySelectorAll(data))
        .filter(
          (item) =>
            visible(item) && Array.from(item.children).every((child) => child.localName === "wbr"),
        )
        .map((item) => item.textContent?.trim() ?? "")
        .filter(Boolean),
      role: role === "body" ? "label" : role,
      locale: locale(node),
    })
    if (
      disabled ||
      !node.matches(target) ||
      node.matches("p a,li a") ||
      node.closest("[aria-disabled=true]")
    )
      return
    const size = node.getBoundingClientRect()
    if (size.width >= 23.5 && size.height >= 23.5) return
    if (
      node instanceof HTMLInputElement &&
      Array.from(node.labels ?? []).some((label) => {
        const rect = label.getBoundingClientRect()
        return rect.width >= 23.5 && rect.height >= 23.5
      })
    )
      return
    report(
      node,
      "small-target",
      Math.round(size.width) + "×" + Math.round(size.height) + " px target.",
      "Allow 24×24 px or more for a standalone control.",
      "warning",
    )
  }

  const page = document.documentElement
  if (page.scrollWidth > page.clientWidth + 1) {
    let culprit: Element = root
    let edge = 1
    for (const node of nodes) {
      const rect = node.getBoundingClientRect()
      const reach = Math.max(rect.right - page.clientWidth, -rect.left)
      if (reach <= edge || !visible(node) || getComputedStyle(node).position === "fixed") continue
      let parent = node.parentElement
      while (parent && parent !== root && getComputedStyle(parent).overflowX === "visible")
        parent = parent.parentElement
      if (parent !== root) continue
      culprit = node
      edge = reach
    }
    report(
      culprit,
      "overflow",
      "Page exceeds the viewport by " + (page.scrollWidth - page.clientWidth) + " px.",
      "Wrap long content or isolate wide data in ScrollArea.",
    )
  }
  const duplicates = new Set<string>()
  for (const [index, node] of nodes.entries()) {
    if (node.id && (ids.get(node.id) ?? 0) > 1 && !duplicates.has(node.id)) {
      report(node, "duplicate-id", "Repeated id.", "Give each element a unique id in this view.")
      duplicates.add(node.id)
    }
    associations(node)
    if (!visible(node)) continue
    if (node.matches(".fl-money")) recordAmount(node)
    clipped(node)
    if (node.matches(named) && !node.closest("[inert]") && (!modal || modal.contains(node)))
      control(node, index)
    phrase(node, "tooltip", node.getAttribute("title"))
    phrase(node, "placeholder", node.getAttribute("placeholder"))
    if (!node.matches(named)) phrase(node, "label", node.getAttribute("aria-label"))
  }
  // A parent can contain text on both sides of an inline element. Keep DOM
  // order for the copy excerpt as well as the accessible name.
  const text = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  for (let item = text.nextNode(); item; item = text.nextNode()) {
    const owner = item.parentElement
    if (owner && item.textContent?.trim() && visible(owner)) collectText(owner, item.textContent)
  }
  for (const [owner, words] of fragments) {
    const text = words.join(" ").replace(/\s+/g, " ").trim()
    const role = copyRole(owner)
    phrase(owner, role, text)
    const next = owner.nextElementSibling
    if (
      role === "heading" &&
      next instanceof HTMLElement &&
      next.matches("p") &&
      visible(next) &&
      next.innerText.trim() === text
    )
      report(
        next,
        "redundant-copy",
        "The paragraph repeats its heading.",
        "Keep the heading or add a useful detail.",
        "warning",
      )
  }
  const display = {
    locale: locale(screen),
    dir: getComputedStyle(screen).direction,
    ...(money.length ? { money } : {}),
  }
  return { findings, controls, phrases, count: nodes.length, source: window.__flickSource, display }
}
