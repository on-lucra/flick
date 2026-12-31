import { matchesGlob } from "node:path"
import type { Swatch } from "@flick/ui/theme"
import type { Context, ESTree } from "@oxlint/plugins"
import { excerpt, inspectCopy } from "../copy.js"
import type { CopyRole, Project } from "../types.js"
import { definition, importedSymbol, literal, nameOf, properties, resolve, tagOf } from "./ast.js"
import { attributeRole, builder, domTag, inputControl } from "./html.js"
import { ownership, suggestion } from "./ownership.js"
import { containers, controls, propRole, requiredLabel, roleFor } from "./roles.js"
import { redundant, structure, type Report } from "./structure.js"
import { designValue } from "./style.js"

type Arg = ESTree.Argument
type Call = ESTree.CallExpression

const swatches: Record<Swatch, true> = {
  blue: true,
  pink: true,
  violet: true,
  orange: true,
  green: true,
  yellow: true,
}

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
  const frame = structure(report)
  const allowed = project.allowStyles.some((pattern) => matchesGlob(file, pattern))
  const policy = ownership(context, project, file, report)
  const text = (node: Arg | undefined) => literal(context, node)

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

  function missing(node: ESTree.Node, key: string) {
    report(node, {
      severity: "error",
      rule: "missing-label",
      message: "Missing " + key + ".",
      hint:
        key === "Icon label"
          ? "Give Icon a label or set decorative to true."
          : "Provide a short, meaningful name.",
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
      for (const [property, item] of properties(context, input).fields) design(property, item)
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

  function iconSlot(node: Call, value: ESTree.Expression) {
    const source = importedSymbol(context, node.callee)?.from
    if (source !== "@flick/ui" && source !== "@flick/ui/button") return
    const icon = resolve(context, value)
    if (!icon) return
    const raw =
      icon.type === "CallExpression"
        ? builder(context, icon)
        : icon.type === "MemberExpression"
          ? tagOf(context, icon)
          : undefined
    if (
      !raw &&
      text(icon) === undefined &&
      importedSymbol(context, icon)?.from !== "@flick/ui/icons"
    )
      return
    report(value, {
      severity: "error",
      rule: "raw-icon",
      message: "Raw button icon.",
      hint: "Use Icon(h, { glyph, decorative: true }) and label the button.",
    })
  }

  function flick(node: Call, name: string) {
    if (name === "Unsafe.style") return escape(node)
    const { fields, unknown } = properties(context, node.arguments[1])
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
    const icon = name === "Icon" && importedSymbol(context, node.callee)?.from === "@flick/ui"
    const decorative = icon ? fields.get("decorative") : undefined
    const flag = decorative && resolve(context, decorative)
    const label = icon && fields.get("label")
    if (flag?.type === "Literal" && flag.value === true && label && !absent(label))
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
        (!decorative || absent(decorative) || (flag?.type === "Literal" && flag.value !== true)))
    if (labelRequired && (!unknown || !node.arguments[1]) && !fields.has("label"))
      missing(node, name + " label")
    const title = get("title")
    const main =
      name === "Screen" && (fields.has("as") ? get("as") !== "main" : unknown) ? "section" : name
    const role = name === "Heading" || name === "PageHeader" ? "heading" : "body"
    const effective = frame(node, main, role, get("id"), title ?? get("text"))
    if (containers.has(name)) children(node.arguments.slice(2), "body")

    for (const [key, value] of fields) {
      let copyRole = propRole(name, key)
      if (name === "Text" && key === "text")
        copyRole = get("role") === "label" ? "label" : effective
      if (name === "DataView" && key === "description" && state === "empty") copyRole = "body"
      if (icon && key === "tone" && Object.hasOwn(swatches, get("tone") ?? "")) continue
      if (key === "icon" && (name === "Button" || name === "IconButton")) iconSlot(node, value)
      if (copyRole) {
        const content = text(value)
        if (
          !(icon && flag?.type === "Literal" && flag.value === true) &&
          ((content !== undefined && blank(content)) || (absent(value) && labelRequired)) &&
          (key === "label" ||
            copyRole === "action" ||
            key === "title" ||
            name === "Label" ||
            name === "Heading")
        )
          missing(value, name + " " + key)
        if (
          key === "description" &&
          title &&
          content &&
          title.trim().toLowerCase() === content.trim().toLowerCase()
        )
          redundant(report, value, content, copyRole)
        copy(value, copyRole, content)
      } else if (key === "href" && name === "Link") link(value)
      else if (key === "htmlFor" || key === "labelledBy") reference(value)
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
  }

  function html(node: Call) {
    const view = builder(context, node)
    if (!view) return
    const { tag, method, id, current, children: items } = view
    if (view.custom && !controls.has(tag))
      report(view.custom, {
        severity: "error",
        rule: "raw-control",
        message: "Custom control on <" + tag + ">.",
        hint: "Use the matching Flick control.",
      })
    const role = frame(node, tag, view.role, id, items.length === 1 ? text(items[0]) : undefined)
    if (!view.data && !/^(?:code|pre|style|script|template|svg|path)$/.test(tag))
      children(items, role)
    for (const [name, value] of current) {
      const copyRole = attributeRole(name, role)
      if (copyRole) copy(value, copyRole)
      else if (name === "class") policy.surface(tag, method === "class" ? node.arguments : [value])
      else if (name === "style") inline(value, method === "style")
      else if (name === "href" && tag === "a") link(value)
      else if (/^(?:for|aria-labelledby|aria-describedby|aria-controls)$/.test(name))
        reference(value)
      else if (/^(?:fill|stroke|color|bgcolor)$/.test(name))
        design(name === "bgcolor" ? "background" : name, value)
    }
  }

  return {
    arrow: policy.arrow,
    returnStatement: policy.returnStatement,
    destructure: policy.destructure,
    member(node: ESTree.MemberExpression) {
      policy.member(node)
      const tag = tagOf(context, node)
      const replacement = tag === "input" ? inputControl(context, node) : tag && controls.get(tag)
      if (replacement)
        report(node.property, {
          severity: "error",
          rule: "raw-control",
          message: "Raw <" + tag + ">.",
          hint: suggestion(project, file, replacement),
        })
    },
    call(node: Call) {
      const name = policy.imported(node.callee)
      if (name) return flick(node, name)
      if (
        node.callee.type === "MemberExpression" &&
        nameOf(node.callee.property, node.callee.computed) === "setAttribute"
      ) {
        const tag = domTag(context, node.callee.object)
        const role = attributeRole(text(node.arguments[0]) ?? "", roleFor(tag ?? ""))
        if (tag !== undefined && role && node.arguments[1]) copy(node.arguments[1], role)
      } else html(node)
    },
    assignment(node: ESTree.AssignmentExpression) {
      if (node.operator !== "=" || node.left.type !== "MemberExpression") return
      const key = nameOf(node.left.property, node.left.computed)
      if (!key || !/^(?:textContent|innerText|placeholder|title)$/.test(key)) return
      const tag = domTag(context, node.left.object)
      if (tag !== undefined) copy(node.right, attributeRole(key, roleFor(tag)) ?? roleFor(tag))
    },
  }
}
