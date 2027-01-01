import { matchesGlob } from "node:path"
import type { Context, ESTree } from "@oxlint/plugins"
import { excerpt, inspectCopy } from "../copy.js"
import type { CopyRole, Project, SourceCounts } from "../types.js"
import { definition, isBuilder, literal, nameOf, properties, resolve, tagOf } from "./ast.js"
import { copyByRole } from "./catalog.js"
import { fieldChecks } from "./fields.js"
import { attributeRole, builder, customControl, domTag, inputControl, inputRole } from "./html.js"
import { intrinsic, jsxContent, jsxProps } from "./jsx.js"
import { ownership } from "./ownership.js"
import { containers, controls, propRole, requiredLabel, roleFor } from "./roles.js"
import { redundant, structure, type Report } from "./structure.js"
import { designValue } from "./style.js"

type Arg = ESTree.Argument
type Call = ESTree.CallExpression
type Props = ReturnType<typeof properties> & { flags?: ReadonlySet<string> }

function blank(text: string) {
  return !text.replace(/[\p{Cc}\p{Cf}\s]+/gu, "")
}

function validLink(href: string) {
  const value = href.trim()
  const url = URL.parse(value, "https://example.invalid/")
  return (
    value &&
    value !== "#" &&
    url &&
    (url.protocol === "https:" ||
      url.protocol === "http:" ||
      ((url.protocol === "mailto:" || url.protocol === "tel:") && url.pathname.trim()))
  )
}

export function source(context: Context, project: Project, file: string, report: Report) {
  const coverage: SourceCounts = {
    jsx: 0,
    components: 0,
    builders: 0,
    dom: 0,
    unknown: 0,
    opaque: 0,
  }
  const frame = structure(report)
  const allowed = project.allowStyles.some((pattern) => matchesGlob(file, pattern))
  const policy = ownership(context, project, file, report)
  const text = (node: Arg | undefined) => literal(context, node)
  const checkField = fieldChecks(context, report, () => coverage.opaque++)
  // DOM properties are often assigned after construction. Inspect the final
  // static attributes once, even if the element has several local aliases.
  const created = new Map<Call, { tag: string; fields: Map<string, Arg> }>()
  function assigned(target: ESTree.Expression, key: string, value: Arg) {
    const node = resolve(context, target)
    if (node?.type === "CallExpression") created.get(node)?.fields.set(key.toLowerCase(), value)
  }

  function absent(node: Arg) {
    const value = resolve(context, node)
    return (
      (value?.type === "Literal" && value.value === null) ||
      (value?.type === "Identifier" && value.name === "undefined" && !definition(context, value))
    )
  }

  function copy(node: Arg, role: CopyRole, value = text(node), branch = true) {
    if (value === undefined && branch) {
      const expression = resolve(context, node)
      if (expression?.type === "ConditionalExpression") {
        copy(expression.consequent, role, undefined, false)
        copy(expression.alternate, role, undefined, false)
      } else if (expression?.type === "LogicalExpression")
        copy(expression.right, role, undefined, false)
    }
    if (!value) return
    for (const issue of inspectCopy(value, role, project.copy)) {
      report(node, {
        ...issue,
        severity: issue.rule === "copy-length" ? "error" : "warning",
        excerpt: excerpt(value),
      })
    }
  }

  function children(nodes: Arg[], role: CopyRole) {
    if (nodes.length > 1 && nodes[0]) {
      const parts = nodes.map(text)
      if (parts.every((part) => part !== undefined)) return copy(nodes[0], role, parts.join(""))
    }
    for (const child of nodes) {
      const value = resolve(context, child)
      if (value?.type === "ArrayExpression") {
        for (const item of value.elements) if (item) copy(item, role)
      } else copy(child, role)
    }
  }

  function missing(node: ESTree.Node, key: string, icon = false) {
    report(node, {
      severity: "error",
      rule: "missing-label",
      message: "Missing " + key + ".",
      hint: icon ? "Label the icon or mark it decorative." : "Provide a short, meaningful name.",
    })
  }

  function link(value: Arg) {
    const href = text(value)
    if (absent(value) || (href !== undefined && !validLink(href)))
      report(value, {
        severity: "error",
        rule: "unsafe-link",
        message: "Invalid link destination.",
        hint: "Use a path, #fragment, HTTP(S), mailto or tel link.",
      })
  }

  function reference(value: Arg) {
    const id = text(value)
    if (id !== undefined && blank(id))
      report(value, {
        rule: "broken-reference",
        severity: "error",
        message: "Empty element reference.",
        hint: "Point to an existing id.",
      })
  }

  function escape(node: Call) {
    const reason = properties(context, node.arguments[0]).fields.get("reason")
    if (allowed && reason && !blank(text(reason) ?? "")) return
    report(node, {
      rule: "unsafe-style",
      severity: "error",
      message: allowed ? "Missing style reason." : "Style escape outside allowStyles.",
      hint: allowed
        ? "Explain the integration with a literal reason."
        : "Move this integration into an approved file.",
    })
  }

  function design(key: string, node: Arg, isProp = false) {
    const value = resolve(context, node)
    const raw =
      value?.type === "Literal" && typeof value.value === "number"
        ? String(value.value)
        : text(node)
    if (raw === undefined) return
    const issue = designValue(key, raw, isProp)
    if (issue) report(node, issue)
  }

  function inline(value: Arg, builderStyle: boolean) {
    const input = resolve(context, value)
    if (
      builderStyle &&
      input?.type === "CallExpression" &&
      policy.imported(input.callee) === "Unsafe.style"
    )
      return
    report(value, {
      severity: "error",
      rule: "inline-style",
      message: "Inline style.",
      hint: "Use a layout prop or a project stylesheet.",
    })
    if (input?.type === "ObjectExpression") {
      for (const [property, item] of properties(context, input).fields) design(property, item, true)
    }
  }

  function entries(name: string, key: string, value: Arg) {
    const navigation = (name === "Tabs" || name === "Breadcrumbs") && key === "items"
    const options = (name === "RadioGroup" || name === "Select") && key === "options"
    const columns = name === "DataTable" && key === "columns"
    const facts = name === "Facts" && key === "items"
    if (!navigation && !options && !columns && !facts) return
    const items = resolve(context, value)
    if (items?.type !== "ArrayExpression") return
    for (const item of items.elements) {
      if (!item) continue
      const { fields, unknown } = properties(context, item)
      const label = fields.get(columns ? "heading" : "label")
      const content = text(label)
      if (
        (!label && !unknown) ||
        (label && (absent(label) || (content !== undefined && blank(content))))
      )
        missing(label ?? item, "item label")
      if (label) copy(label, navigation ? "navigation" : "label")
      const detail = fields.get("value")
      if (facts && detail) copy(detail, "body")
      const href = fields.get("href")
      if (name === "Breadcrumbs" && href) link(href)
    }
  }

  function iconSlot(value: ESTree.Expression) {
    const hint = policy.suggest("Icon")
    if (!hint) return
    const icon = resolve(context, value)
    if (!icon) return
    const raw =
      icon.type === "CallExpression"
        ? builder(context, icon)
        : icon.type === "MemberExpression"
          ? tagOf(context, icon)
          : icon.type === "JSXElement" && intrinsic(icon.openingElement.name)
    if (!raw && text(icon) === undefined && !policy.isIcon(icon)) return
    report(value, {
      severity: "error",
      rule: "raw-icon",
      message: "Raw button icon.",
      hint: hint + " Give the button an accessible name.",
    })
  }

  function component(
    node: Call | ESTree.JSXElement,
    name: string,
    props: Props,
    content?: ReturnType<typeof jsxContent>,
  ) {
    const { fields, unknown, flags } = props
    coverage.components++
    if (unknown && node.type === "CallExpression") coverage.opaque++
    const get = (key: string) => text(fields.get(key))
    const state = get("state")
    if (name === "Heading" && get("size") === "poster") {
      const level = fields.get("level")
      const value = level && resolve(context, level)
      if (value?.type === "Literal" && typeof value.value === "number" && value.value > 1)
        report(node, {
          rule: "oversized-heading",
          severity: "warning",
          message: "Poster type on a section heading.",
          hint: "Use the level's default size or reserve poster type for the main headline.",
        })
    }
    const icon = name === "Icon"
    const decorative = icon ? fields.get("decorative") : undefined
    const flag = decorative && resolve(context, decorative)
    const label = icon && (fields.get("label") ?? fields.get("aria-label"))
    const hidden = resolve(context, fields.get("aria-hidden"))
    const decorativeFlag =
      flags?.has("decorative") ||
      flags?.has("aria-hidden") ||
      (hidden?.type === "Literal" && (hidden.value === true || hidden.value === "true")) ||
      (flag?.type === "Literal" && flag.value === true)
    if (icon && decorativeFlag && label && !absent(label))
      report(label, {
        severity: "error",
        rule: "invalid-structure",
        message: "Decorative icon has a label.",
        hint: "Keep the label or decorative: true.",
      })
    const labelRequired =
      requiredLabel.has(name) ||
      (name === "DataView" && state === "loading") ||
      (icon &&
        !decorativeFlag &&
        (!decorative || absent(decorative) || (flag?.type === "Literal" && flag.value !== true)))
    const childLabel =
      /^(?:Button|Link|Checkbox|Switch)$/.test(name) &&
      (fields.has("children") || content?.text || content?.nested || content?.expressions.length)
    if (
      labelRequired &&
      !unknown &&
      !childLabel &&
      !fields.has("label") &&
      !fields.has("aria-label") &&
      !fields.has("labelledBy") &&
      !fields.has("aria-labelledby")
    )
      missing(node, policy.name(name) + " label", icon)
    const title = get("title")
    const main =
      name === "Screen" && (fields.has("as") ? get("as") !== "main" : unknown) ? "section" : name
    const role = copyByRole.get(name) ?? (name === "PageHeader" ? "heading" : "body")
    const effective = frame(node, main, role, get("id"), title ?? get("text") ?? content?.text)
    if (!unknown && (name === "TextField" || name === "TextArea" || name === "Select"))
      checkField(
        node,
        name === "TextArea" ? "textarea" : name === "Select" ? "select" : "input",
        fields,
        flags,
      )

    for (const [key, value] of fields) {
      let copyRole = propRole(name, key) ?? attributeRole(key, role)
      if (key === "children") copyRole = effective
      if (name === "Text" && key === "text")
        copyRole = get("role") === "label" ? "label" : effective
      if (name === "DataView" && key === "description" && state === "empty") copyRole = "body"
      // A named tone can coincide with a CSS color keyword. Only inspect paint literals.
      if (icon && key === "tone" && /^[a-z][\w-]*$/i.test(get("tone") ?? "")) continue
      if (key === "icon" && (name === "Button" || name === "IconButton")) iconSlot(value)
      if (copyRole) {
        const content = text(value)
        if (
          !(icon && decorativeFlag) &&
          ((content !== undefined && blank(content)) || (absent(value) && labelRequired)) &&
          (key === "label" ||
            key === "aria-label" ||
            copyRole === "action" ||
            key === "title" ||
            name === "Label" ||
            name === "Heading")
        )
          missing(value, policy.name(name) + " " + key, icon)
        if (
          key === "description" &&
          title &&
          content &&
          title.trim().toLowerCase() === content.trim().toLowerCase()
        )
          redundant(report, value, content, copyRole)
        copy(value, copyRole, content)
      } else if (key === "href" && name === "Link") link(value)
      else if (key === "htmlFor" || key === "labelledBy" || key === "aria-labelledby")
        reference(value)
      else if (key === "style") inline(value, false)
      else if (key === "items" || key === "columns" || key === "options") entries(name, key, value)
      else if (
        /^(?:padding|gap|color|background|backgroundColor|borderColor|tone|margin|fill|stroke|font|fontSize|fontWeight|fontFamily)$/.test(
          key,
        ) ||
        (name === "Spacer" && key === "size")
      )
        design(key === "size" ? "gap" : key, value, true)
    }
    return effective
  }

  function native(node: ESTree.Node, tag: string, control = controls.get(tag)) {
    const hint = control && policy.suggest(control)
    if (hint)
      report(node, {
        severity: "error",
        rule: "raw-control",
        message: "Raw <" + tag + ">.",
        hint,
      })
  }

  function attribute(tag: string, role: CopyRole, key: string, value: Arg) {
    const copyRole = attributeRole(key, role)
    if (copyRole) {
      const content = text(value)
      if (key === "aria-label" && (absent(value) || (content !== undefined && blank(content))))
        missing(value, "accessible label")
      copy(value, copyRole, content)
    } else if (key === "style") inline(value, false)
    else if (key === "href" && tag === "a") link(value)
    else if (key === "class" || key === "className") policy.surface(tag, [value])
    else if (/^(?:for|htmlFor|aria-labelledby|aria-describedby|aria-controls)$/.test(key))
      reference(value)
    else if (/^(?:fill|stroke|color|bgcolor)$/.test(key))
      design(key === "bgcolor" ? "background" : key, value)
  }

  function html(node: Call) {
    const view = builder(context, node, policy.copyClasses)
    if (!view) return
    const { tag, method, id, current, children: items } = view
    if (
      view.attributes &&
      (tag === "input" || tag === "form" || tag === "textarea" || tag === "select")
    )
      checkField(node, tag, view.attributes)
    if (view.custom && !controls.has(tag))
      native(view.custom, tag, customControl(text(view.custom)))
    const role = frame(node, tag, view.role, id, items.length === 1 ? text(items[0]) : undefined)
    if (!view.data && !/^(?:code|pre|style|script|template|svg|path)$/.test(tag))
      children(items, role)
    for (const [name, value] of current) {
      if (method === "class") policy.surface(tag, node.arguments)
      else if (method === "style") inline(value, true)
      else attribute(tag, role, name, value)
    }
  }

  function jsx(node: ESTree.JSXElement) {
    coverage.jsx++
    const opening = node.openingElement
    const tag = intrinsic(opening.name)
    const name = tag ? undefined : policy.jsx(opening.name)
    const props = jsxProps(context, opening)
    if (props.unknown || props.fields.has("dangerouslySetInnerHTML")) coverage.opaque++
    const { fields, flags, unknown } = props
    const get = (key: string) => text(fields.get(key))
    const content = jsxContent(context, node)
    let role: CopyRole
    if (tag === "button" || name === "Button" || name === "IconButton") {
      for (const child of node.children)
        if (child.type === "JSXElement" && intrinsic(child.openingElement.name) === "svg")
          iconSlot(child)
    }
    if (name) role = component(node, name, props, content)
    else {
      if (!tag && !policy.isIcon(opening.name)) coverage.unknown++
      const type = get("type")?.toLowerCase()
      const explicit = get("role")
      const custom = /^(?:button|link|checkbox|switch|radio|textbox|combobox)$/.test(explicit ?? "")
        ? customControl(explicit)
        : (tag === "div" || tag === "span") && (fields.has("onClick") || fields.has("onclick"))
          ? "Button"
          : undefined
      const control =
        tag === "input"
          ? (type || (!fields.has("type") && !unknown)) && inputRole(type)
          : tag && (controls.get(tag) ?? custom)
      if (tag && control) native(opening.name, tag, control)
      const classes = get("className") ?? get("class")
      const semantic = roleFor(
        tag ?? "",
        explicit ?? (custom ? "button" : undefined),
        classes,
        policy.copyClasses,
      )
      role = frame(node, tag ?? "", semantic, get("id"), content.text)
      if (!unknown && (tag === "input" || tag === "form" || tag === "textarea" || tag === "select"))
        checkField(node, tag, fields, flags)
      else if (
        !unknown &&
        tag &&
        (explicit === "textbox" ||
          flags.has("contentEditable") ||
          get("contentEditable") === "true" ||
          get("contenteditable") === "true")
      )
        checkField(node, "textbox", fields, flags)
      if (
        !unknown &&
        tag === "button" &&
        !content.nested &&
        !content.expressions.length &&
        !content.text &&
        !["aria-label", "aria-labelledby", "title", "children"].some((key) => fields.has(key))
      )
        missing(opening.name, "button label")
      for (const [key, value] of fields) {
        if (key === "children") copy(value, role)
        else if (key === "value" && control === "Button") copy(value, "action")
        else attribute(tag ?? "", role, key, value)
      }
    }
    if (tag && /^(?:code|pre|time|data|style|script|template|svg|path)$/.test(tag)) return
    if (content.text) copy(node, role, content.text)
    for (const expression of content.expressions) copy(expression, role)
  }

  return {
    coverage,
    finish() {
      for (const [node, { tag, fields }] of created) {
        if (tag === "input" && (!fields.has("type") || text(fields.get("type")) !== undefined)) {
          const role = inputRole(text(fields.get("type"))?.toLowerCase())
          if (role) native(node, tag, role)
        }
        checkField(node, tag, fields)
      }
      created.clear()
    },
    jsx,
    arrow: policy.arrow,
    returnStatement: policy.returnStatement,
    destructure: policy.destructure,
    member(node: ESTree.MemberExpression) {
      policy.member(node)
      const tag = tagOf(context, node)
      if (tag) coverage.builders++
      const replacement = tag === "input" ? inputControl(context, node) : tag && controls.get(tag)
      if (tag && replacement) native(node.property, tag, replacement)
    },
    call(node: Call) {
      const name = policy.imported(node.callee)
      if (name === "Unsafe.style") return escape(node)
      if (name) {
        const first = resolve(context, node.arguments[0])
        const index =
          first?.type === "ObjectExpression" ||
          (node.arguments.length === 1 && first && !isBuilder(context, first))
            ? 0
            : 1
        const input = node.arguments[index]
        component(
          node,
          name,
          input ? properties(context, input) : { fields: new Map(), unknown: false },
        )
        if (containers.has(name)) children(node.arguments.slice(index + 1), "body")
        return
      }
      if (node.callee.type === "MemberExpression") {
        const method = nameOf(node.callee.property, node.callee.computed)
        if (method === "insertAdjacentHTML") coverage.opaque++
        if (method === "setAttribute") {
          const tag = domTag(context, node.callee.object)
          const key = text(node.arguments[0])
          if (tag !== undefined && key && node.arguments[1]) {
            assigned(node.callee.object, key, node.arguments[1])
            attribute(tag, roleFor(tag), key.toLowerCase(), node.arguments[1])
          }
          return
        }
        if (method === "createElement") {
          const tag = domTag(context, node)?.toLowerCase()
          if (tag) coverage.dom++
          if (tag && /^(?:input|select|textarea)$/.test(tag))
            created.set(node, { tag, fields: new Map() })
          if (tag && /^(?:button|select|textarea)$/.test(tag)) native(node, tag)
          return
        }
      }
      html(node)
    },
    assignment(node: ESTree.AssignmentExpression) {
      if (node.operator !== "=" || node.left.type !== "MemberExpression") return
      const key = nameOf(node.left.property, node.left.computed)
      if (key === "innerHTML" || key === "outerHTML") coverage.opaque++
      if (key && created.size) {
        const target = node.left.object
        if (
          target.type === "MemberExpression" &&
          nameOf(target.property, target.computed) === "dataset" &&
          key === "flickValidation"
        )
          assigned(target.object, "data-flick-validation", node.right)
        else assigned(target, key, node.right)
      }
      if (!key || !/^(?:textContent|innerText|placeholder|title|className|href|style)$/.test(key))
        return
      const tag = domTag(context, node.left.object)
      if (tag === undefined) return
      if (key === "textContent" || key === "innerText") copy(node.right, roleFor(tag))
      else attribute(tag, roleFor(tag), key, node.right)
    },
  }
}
