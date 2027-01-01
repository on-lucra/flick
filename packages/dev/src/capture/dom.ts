import type { Inspectors } from "./inspectors.js"
import type { DesignRule } from "../design-rules.js"
import type { CaptureResult, CopyRole, Diagnostic } from "../types.js"

export type Finding = Pick<Diagnostic, "rule" | "severity" | "message" | "hint"> & {
  selector: string
}
export type Phrase = { selector: string; role: CopyRole; text: string; locale: string }
export type Hooks = readonly (readonly [string, readonly string[]])[]
export type Control = Omit<Phrase, "text"> & {
  index: number
  tag: string
  disabled: boolean
  values: string[]
}

// This function crosses the private pipe as source. Keep it self-contained.
// Nothing is injected into the rendered markup, including selector markers.
export function inspectDom(
  root: HTMLElement,
  hooks: Hooks,
  tools: Inspectors,
  checks: readonly DesignRule[],
  ignored: readonly { file: string; rule: string }[],
  critique: boolean,
) {
  const skipped = new Set<string>()
  let fieldCount = 0
  let declared = 0
  let optional = 0
  const parts = new Map(hooks)
  function classes(...roles: string[]) {
    const names = roles.flatMap((role) => parts.get(role) ?? [])
    return names.length
      ? ":is(" + names.map((name) => "." + CSS.escape(name)).join(",") + ")"
      : ":not(*)"
  }
  const findings: Finding[] = []
  const money: NonNullable<CaptureResult["money"]>[number][] = []
  const controls: Control[] = []
  const phrases: Phrase[] = []
  const ids = new Map<string, number>()
  for (const node of document.querySelectorAll("[id]"))
    ids.set(node.id, (ids.get(node.id) ?? 0) + 1)
  const nodes = Array.from(root.querySelectorAll("*"))
  const names = new Map<Element, string>()
  const positions = new Map<Element, number>()
  function selector(node: Element): string {
    const known = names.get(node)
    if (known) return known
    if (node === root) return "#flick-root"
    if (node.id && ids.get(node.id) === 1) return "#" + CSS.escape(node.id)
    const parent = node.parentElement
    if (!parent) return node.localName
    const cls = Array.from(node.classList).find((c) => /^[a-z_][a-z0-9_-]{0,39}$/i.test(c))
    const step = CSS.escape(node.localName) + (cls ? "." + CSS.escape(cls) : "")
    // Index a list once, even if every row contributes a pattern.
    if (parent.childElementCount > 1 && !positions.has(node)) {
      let index = 0
      for (const child of parent.children) positions.set(child, ++index)
    }
    const index = positions.get(node)
    const path = selector(parent) + " > " + step + (index ? ":nth-child(" + index + ")" : "")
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
  // Keep the boundary explicit. An iframe, canvas or portal cannot be
  // audited by walking this root's light DOM.
  for (const sibling of document.body.children) {
    if (
      sibling !== root &&
      sibling.id !== "flick-error" &&
      !sibling.matches("script,style,link") &&
      !sibling.hasAttribute("data-flick-marker") &&
      visible(sibling)
    ) {
      skipped.add("Content outside the preview root.")
      break
    }
  }
  function checkInput(node: Element) {
    if (!(node instanceof HTMLElement)) return
    const native =
      node instanceof HTMLInputElement ||
      node instanceof HTMLTextAreaElement ||
      node instanceof HTMLSelectElement
    if (
      !native &&
      (!node.matches(
        "[role=textbox],[role=combobox],[contenteditable]:not([contenteditable=false])",
      ) ||
        node.querySelector("input:not([type=hidden]),textarea,select,[role=textbox]"))
    )
      return
    if (
      node.closest("[inert],[aria-hidden=true],[aria-disabled=true]") ||
      (modal && !modal.contains(node))
    )
      return
    if (
      node.matches(
        ":disabled,[readonly],[aria-readonly=true],[aria-disabled=true],[role=searchbox],input[type=hidden],input[type=search],input[type=submit],input[type=reset],input[type=button],input[type=image]",
      )
    )
      return
    const group = native ? node.form : null
    const type = native
      ? node instanceof HTMLSelectElement
        ? "select"
        : node.type
      : node.matches("[role=combobox]") && !node.isContentEditable
        ? "select"
        : "text"
    const input = node instanceof HTMLInputElement
    const required = native && node.required
    const ariaRequired = node.getAttribute("aria-required") === "true"
    const managed = group?.dataset.flickValidation === "blur"
    const constraints =
      (input || node instanceof HTMLTextAreaElement) && (node.maxLength >= 0 || node.minLength > 0)
    const labels =
      node
        .getAttribute("aria-labelledby")
        ?.split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent)
        .join(" ") ||
      (native ? Array.from(node.labels ?? [], (l) => l.textContent ?? "").join(" ") : "")
    const validation = node.dataset.flickValidation
    const issue = tools.validationIssue({
      type,
      id: node.id,
      name: node.getAttribute("name") ?? undefined,
      label: node.getAttribute("aria-label") || labels,
      inputMode: node.inputMode,
      placeholder: node.getAttribute("placeholder") ?? undefined,
      autoComplete: node.getAttribute("autocomplete") ?? undefined,
      pattern: input ? node.pattern : undefined,
      validation,
      noValidate: !native || !!group?.noValidate,
      managed,
      required,
      ariaRequired,
      constrained: constraints,
    })
    fieldCount++
    if (issue) report(node, issue.rule, issue.message, issue.hint, issue.severity)
    else if (
      !required &&
      (validation === "optional" || (!validation && /^(?:select|radio|checkbox|file)$/.test(type)))
    )
      optional++
    else declared++
  }
  const data = 'data[value]:not([value=""]),time'
  const currencyValue = /^([A-Z]{3}) (-?(?:0|[1-9]\d*)(?:\.(\d+))?)$/
  const moneyClass = classes("Money")
  function recordAmount(node: HTMLDataElement) {
    // The value is currency + an exact decimal. Never parse localized text
    // or round a large amount through a JavaScript number.
    const match = currencyValue.exec(node.value)
    if (!match && !node.matches(moneyClass + ",[data-flick-money]")) return
    const formatted = node.textContent
    if (!match || !match[1] || !match[2] || !formatted?.trim()) {
      report(
        node,
        "invalid-structure",
        "Missing currency or exact decimal.",
        "Use a data value with the currency code and exact amount.",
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
  const link = "a[href],[role=link],[role=tab],:is(nav,[role=navigation]) [aria-current]"
  const title = "h1,h2,h3,h4,h5,h6,[role=heading]," + classes("Heading")
  const heading = [
    title,
    classes("SettingsGroup") + " > legend",
    classes("Identity") + " > strong",
  ].join(",")
  const target =
    action +
    ",a[href],input:not([type=hidden]),select,textarea,[role=tab],[role=link],[role=checkbox],[role=radio],[role=switch],[role=combobox],[role=textbox],[role=searchbox],[role=slider],[contenteditable]:not([contenteditable=false])"
  const named =
    target +
    ',[role=radiogroup],[role=tablist],[role=tabpanel],[role=dialog],[role=alertdialog],dialog,[role=region],[role=progressbar],progress,[role=img]:not([aria-hidden=true]),img:not([alt=""],[aria-hidden=true],[role=presentation],[role=none])'
  const label = [
    "label,legend,th,dt",
    classes("Label"),
    classes("Select") + "[aria-hidden=true]",
    classes("DataView") + " > [role=status]",
  ].join(",")
  const badge = classes("Badge")
  const avatar = classes("Avatar")
  const hint = classes("Metric") + " > dd + dd,small"
  const description = classes("ConfirmDialog") + ":is(p)," + classes("ErrorState") + " p"
  const empty = classes("EmptyState") + " p"
  const repeatedLabel = classes("DataTable") + "[aria-hidden=true]"
  const sentence = [action, link, heading, label, badge, hint, description, "[role=tooltip]"].join(
    ",",
  )
  const help = new Map<Element, CopyRole>()
  for (const field of root.querySelectorAll(
    "input,textarea,select,[role=textbox],[role=combobox]",
  )) {
    for (const attribute of ["aria-describedby", "aria-errormessage"]) {
      for (const id of field.getAttribute(attribute)?.split(/\s+/) ?? []) {
        const text = document.getElementById(id)
        if (text && root.contains(text))
          help.set(
            text,
            attribute === "aria-errormessage" || text.matches("[role=alert]") ? "error" : "hint",
          )
      }
    }
  }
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
    if (node.matches(heading + ",dialog,[role=dialog],[role=alertdialog]")) return "heading"
    if (node.matches("img,[role=img]," + description)) return "description"
    if (node.matches("[role=tooltip]")) return "tooltip"
    if (node.matches(badge)) return "badge"
    if (node.matches(label)) return "label"
    const related = help.get(node)
    if (related) return related
    if (node.matches(hint)) return "hint"
    if (node.matches(empty)) return "body"
    if (node.closest("[role=status],[role=alert]")) return "notice"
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
    if (node.matches("label:has(progress) > [aria-hidden=true]") && /^\d{1,3}%$/.test(words.trim()))
      return
    if (node.matches("[aria-hidden=true]") && node.closest(label) && words.trim() === "*") return
    if (
      node.closest(
        "script,style,template,textarea,select,code,pre,[contenteditable]:not([contenteditable=false])," +
          repeatedLabel,
      )
    )
      return
    let owner = help.has(node) ? node : node.closest(sentence)
    if (!owner) {
      if (node.matches(avatar)) return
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
  const rem = parseFloat(getComputedStyle(page).fontSize)
  const contrast = matchMedia("(forced-colors: active), (prefers-contrast: more)").matches
  const dark = matchMedia("(prefers-color-scheme: dark)").matches

  // Custom properties retain their units. Let Chrome reduce min/max/clamp
  // after resolving rem at the captured text scale. Skip unknown dimensions.
  function length(css: CSSStyleDeclaration, name: string) {
    const value = css.getPropertyValue("--fl-" + name)
    if (!value) return NaN
    try {
      const px = value.replace(/(\d*\.?\d+)rem\b/gi, (_, n) => Number(n) * rem + "px")
      return CSSNumericValue.parse(px).to("px").value
    } catch {
      return NaN
    }
  }

  function readScope(node: Element) {
    const css = getComputedStyle(node)
    // A detached declaration normalizes the compiler's hex colors to rgb().
    // Resolve light-dark() here, at the nearest mode or theme boundary.
    const parser = document.createElement("span").style
    parser.color = css.getPropertyValue("--fl-inset")
    const pair = /^light-dark\((rgb\([^)]+\)),\s*(rgb\([^)]+\))\)$/.exec(parser.color)
    const scheme = css.colorScheme
    const useDark = scheme.includes("dark") && (!scheme.includes("light") || dark)
    const color = pair ? pair[useDark ? 2 : 1] : parser.color
    return {
      fields: 0,
      task: false,
      body: length(css, "type-body") || parseFloat(css.fontSize),
      border: length(css, "field-border-width"),
      radius: length(css, "radius-field"),
      pad: length(css, "field-pad"),
      block: length(css, "space-xs"),
      gap: length(css, "space-sm"),
      inset: color?.startsWith("rgb(") ? color : undefined,
    }
  }
  const scopes = new Map<Element, ReturnType<typeof readScope>>()
  function scope(node: Element) {
    // Navigation, footer forms and dialogs do not turn a nearby display
    // heading into a task heading. Use the local body size for unthemed views.
    const region = node.closest(
      "[data-flick],[data-flick-theme],[data-flick-mode],main,[role=main],nav,[role=navigation],aside,[role=complementary],footer,[role=contentinfo],dialog,[role=dialog],[role=alertdialog]",
    )
    const owner = region && region !== page ? region : root
    const known = scopes.get(owner)
    if (known) return known
    const current = readScope(owner)
    scopes.set(owner, current)
    return current
  }

  const fieldClasses = classes("TextField", "TextArea", "SearchField", "Select")
  const overlayClass = classes("Select")
  const iconSelector = ":scope > :is(svg,[role=img]," + classes("Icon") + ")"
  const sides = ["top", "right", "bottom", "left"]
  function edges(css: CSSStyleDeclaration) {
    return sides.map((side) => {
      const key = "border-" + side
      const color = css.getPropertyValue(key + "-color")
      if (/^rgba\(.*, 0\)$/.test(color) || color === css.backgroundColor) return 0
      return parseFloat(css.getPropertyValue(key + "-width"))
    })
  }

  type Appearance = {
    node: Element
    known: boolean
    fill: string
    border: string
    "corner radius": string
    padding: string
  }
  const groups = new Map<Element, Map<string, Appearance[]>>()
  function collectField(node: Element, kind: string, css: CSSStyleDeclaration, known = false) {
    const owner =
      node.closest(
        "form,[role=form],fieldset,[data-flick-theme],[data-flick-mode],dialog,[role=dialog],main,[role=main],section,article,[data-flick]",
      ) ?? root
    let group = groups.get(owner)
    if (!group) groups.set(owner, (group = new Map()))
    let list = group.get(kind)
    if (!list) group.set(kind, (list = []))
    const border = edges(css).map((width, i) => {
      if (!width) return ""
      const edge = "border-" + sides[i]
      const style = css.getPropertyValue(edge + "-style")
      const color = css.getPropertyValue(edge + "-color")
      // Chrome's plain text input uses an inset edge where a plain
      // textarea uses a solid line. Normalize the native pair only.
      const native =
        css.appearance === "auto" && css.borderRadius === "0px" && style === "inset" && width === 2
      return (native ? "1 solid" : width + " " + style) + " " + color
    })
    // Prefixes and clear buttons can occupy one side. Compare the plain
    // gutter; block padding and line count legitimately differ in textareas.
    const start = parseFloat(css.paddingInlineStart)
    const end = parseFloat(css.paddingInlineEnd)
    list.push({
      node,
      known,
      fill: css.backgroundColor,
      border: border.join(","),
      "corner radius": css.borderRadius,
      padding: String(Math.round(Math.min(start, end))),
    })
  }

  function compareFields(list: Appearance[]) {
    if (list.length < 2) return
    // An unregistered field next to a token-checked control should match
    // that control, even if the unregistered one appeared first.
    const known = list.filter((item) => item.known)
    if (known.length === list.length) return
    const reference = known.length ? known : list
    const differences = new Map<Element, string[]>()
    for (const key of ["fill", "border", "corner radius", "padding"] as const) {
      const counts = new Map<string, number>()
      for (const item of reference) counts.set(item[key], (counts.get(item[key]) ?? 0) + 1)
      if (!known.length && counts.size === 1) continue
      const [expected, count] = [...counts].reduce((best, pair) =>
        pair[1] > best[1] ? pair : best,
      )
      // Two peers can be compared directly. A larger set needs a majority
      // before we can identify a specific outlier, even when it renders first.
      if (reference.length > 2 && count <= reference.length / 2) continue
      for (const item of list) {
        if (
          item.known ||
          item[key] === expected ||
          (key === "padding" && Math.abs(Number(item[key]) - Number(expected)) <= rem / 16)
        )
          continue
        const issues = differences.get(item.node) ?? []
        issues.push(key)
        differences.set(item.node, issues)
      }
    }
    for (const [node, issues] of differences) {
      report(
        node,
        "field-consistency",
        "Fields differ in " + issues.join(", ") + ".",
        "Use consistent field styles within this group.",
        "warning",
      )
    }
  }

  function field(node: Element) {
    if (
      (node instanceof HTMLInputElement &&
        !/^(text|search|email|tel|url|password)$/.test(node.type)) ||
      node.matches(":disabled,:focus-within,:invalid,:autofill,[readonly],[aria-readonly=true]") ||
      node.closest("[aria-disabled=true],[aria-invalid=true],[data-disabled]")
    )
      return
    const select = node instanceof HTMLSelectElement
    const search = node.matches("input[type=search],[role=searchbox]")
    const kind = search ? "search" : select ? "select" : "text"
    const css = getComputedStyle(node)
    if (select && css.appearance !== "none") return
    const theme = scope(node)
    // A catalogued field may additionally opt in to a local token contract.
    // Other designs use only the measured styles of their own peers.
    if (
      !node.matches(fieldClasses) ||
      !Number.isFinite(theme.pad) ||
      !Number.isFinite(theme.radius)
    ) {
      collectField(node, kind, css)
      return
    }
    const icon = (search || select) && node.parentElement?.querySelector(iconSelector)
    const extra = icon ? parseFloat(getComputedStyle(icon).inlineSize) + theme.gap : 0
    const overlay = select && node.nextElementSibling
    const parts = [node]
    if (overlay && overlay.matches(overlayClass) && visible(overlay)) parts.push(overlay)
    for (const part of parts) {
      const css = getComputedStyle(part)
      const issues: string[] = []
      if (theme.inset && (css.backgroundColor !== theme.inset || css.backgroundImage !== "none"))
        issues.push("fill")
      if (
        Number.isFinite(theme.border) &&
        edges(css).some((width) => Math.abs(width - theme.border) > 0.5)
      )
        issues.push("border")
      const differs = (value: string, expected: number, tolerance = rem / 16) =>
        Math.abs(parseFloat(value) - expected) > tolerance
      const corners = [
        css.borderTopLeftRadius,
        css.borderTopRightRadius,
        css.borderBottomLeftRadius,
        css.borderBottomRightRadius,
      ]
      if (corners.some((corner) => corner.split(" ").some((v) => differs(v, theme.radius))))
        issues.push("corner radius")
      // The search glyph uses body type while its text may grow on touch screens.
      const block = part instanceof HTMLTextAreaElement ? length(css, "editor-pad") : theme.block
      if (
        differs(
          css.paddingInlineStart,
          theme.pad + (search ? extra : 0),
          search ? rem / 4 : undefined,
        ) ||
        differs(css.paddingInlineEnd, theme.pad + (select ? extra : 0)) ||
        differs(css.paddingBlockStart, block) ||
        differs(css.paddingBlockEnd, block)
      )
        issues.push("padding")
      if (!issues.length) {
        if (part === node) collectField(node, kind, css, true)
        continue
      }
      report(
        part,
        "field-consistency",
        "Field differs from its theme in " + issues.join(", ") + ".",
        "Use the field styles defined by this theme.",
        "warning",
      )
    }
  }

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
      "Wrap long content or let the wide region scroll.",
    )
  }
  const task = "form,[role=form],table,[role=table],[role=grid]," + classes("Facts")
  const inputs =
    "input:not([type=hidden],[type=button],[type=image],[type=submit],[type=reset]),textarea,select,[role=textbox],[role=searchbox]"
  const duplicates = new Set<string>()
  const painted: Element[] = []
  for (const [index, node] of nodes.entries()) {
    if (node.id && (ids.get(node.id) ?? 0) > 1 && !duplicates.has(node.id)) {
      report(node, "duplicate-id", "Repeated id.", "Give each element a unique id in this view.")
      duplicates.add(node.id)
    }
    associations(node)
    if (!visible(node)) continue
    if (
      (node instanceof HTMLElement || node instanceof SVGSVGElement) &&
      (!modal || modal.contains(node)) &&
      !node.closest("[inert]")
    )
      painted.push(node)
    if (node.shadowRoot) skipped.add("Shadow DOM contents.")
    if (node.matches("iframe,canvas,object,embed")) skipped.add("Embedded or drawn content.")
    if (node.hasAttribute("data-flick-mock"))
      skipped.add("Placeholder mock. Connect a real screen.")
    checkInput(node)
    if (
      !contrast &&
      node.matches(task + "," + inputs) &&
      !node.closest("[inert],[aria-hidden=true]") &&
      (!modal || modal.contains(node))
    ) {
      if (node.matches(task)) scope(node).task = true
      else {
        scope(node).fields++
        field(node)
      }
    }
    if (node instanceof HTMLDataElement) recordAmount(node)
    clipped(node)
    if (node.matches(named) && !node.closest("[inert]") && (!modal || modal.contains(node)))
      control(node, index)
    phrase(node, "tooltip", node.getAttribute("title"))
    phrase(node, "placeholder", node.getAttribute("placeholder"))
    if (!node.matches(named))
      phrase(node, node.matches(heading) ? "heading" : "label", node.getAttribute("aria-label"))
  }
  for (const group of groups.values()) for (const list of group.values()) compareFields(list)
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
    // A button alone does not make a display composition a working screen.
    if (
      !contrast &&
      role === "heading" &&
      owner.matches(title) &&
      !owner.closest("figure,[role=img],[aria-hidden=true],[inert]") &&
      (!modal || modal.contains(owner))
    ) {
      const { task, fields, body } = scope(owner)
      const size = parseFloat(getComputedStyle(owner).fontSize)
      if ((task || fields >= 2) && body > 0 && size > body * 2.25)
        report(
          owner,
          "oversized-heading",
          "This task heading is " + (size / body).toFixed(1) + " times the body size.",
          "Use a smaller heading for this task.",
          "warning",
        )
    }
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
  const ink = tools.inkReader(root.ownerDocument)
  const measured = checks.length
    ? tools.inspectDesign(root, selector, checks, ink, ignored)
    : undefined
  if (measured) {
    findings.push(...measured.findings)
    for (const reason of measured.skipped) skipped.add(reason)
  }
  const composition = tools.inspectComposition(
    root,
    painted,
    classes,
    selector,
    ink,
    tools,
    findings,
    critique,
  )
  return {
    composition,
    measuredChecks: measured?.count ?? 0,
    findings,
    controls,
    phrases,
    count: nodes.length,
    source: window.__flickSource,
    display,
    fieldCount,
    declared,
    optional,
    skipped: [...skipped],
  }
}
