import type { Context, ESTree } from "@oxlint/plugins"
import type { CopyRole } from "../types.js"
import { definition, literal, nameOf, properties, resolve, tagOf } from "./ast.js"
import { roleFor } from "./roles.js"

type Argument = ESTree.Argument
type Attributes = Map<string, Argument>

function attrs(context: Context, method: string, args: Argument[]) {
  const result: Attributes = new Map()
  let unknown = false
  if (method === "attrs") {
    const props = properties(context, args[0])
    unknown = props.unknown
    for (const [name, value] of props.fields) result.set(name.toLowerCase(), value)
  } else if (method === "attr") {
    const name = literal(context, args[0])
    unknown = !name
    if (name && args[1]) result.set(name.toLowerCase(), args[1])
  } else if (method === "on" && args[0] && literal(context, args[0]) === "click") {
    result.set(":click", args[0])
  } else if ((method === "style" || method === "id" || method === "class") && args[0])
    result.set(method, args[0])
  return { fields: result, unknown }
}

/** Only a tag call or .children receives visible child nodes. Never read event arguments. */
export function builder(
  context: Context,
  node: ESTree.CallExpression,
  copyClasses?: ReadonlyMap<string, CopyRole>,
) {
  const callee = resolve(context, node.callee)
  if (callee?.type !== "MemberExpression") return
  const method = nameOf(callee.property, callee.computed)
  if (!method) return
  let tag = tagOf(context, callee)
  const direct = !!tag
  const { fields: current, unknown } = attrs(context, direct ? "" : method, node.arguments)
  let opaque = unknown
  const all = new Map(current)
  let base = callee.object
  for (let depth = 0; !tag && depth < 32; depth++) {
    const part = resolve(context, base)
    const fn = part?.type === "CallExpression" ? part.callee : part
    if (fn?.type !== "MemberExpression") return
    tag = tagOf(context, fn)
    if (!tag && part?.type === "CallExpression") {
      const name = nameOf(fn.property, fn.computed)
      if (name) {
        const props = attrs(context, name, part.arguments)
        opaque ||= props.unknown
        for (const [key, value] of props.fields) {
          if (!all.has(key)) all.set(key, value)
        }
      }
    }
    base = fn.object
  }
  if (!tag) return
  const role = literal(context, all.get("role"))
  const custom = /^(?:button|link|checkbox|switch|radio|textbox|combobox)$/.test(role ?? "")
    ? all.get("role")
    : /^(?:div|span)$/.test(tag)
      ? all.get(":click")
      : undefined
  const complete = node.parent.type !== "MemberExpression" || node.parent.object !== node
  return {
    tag,
    root: base,
    data: tag === "time" || (tag === "data" && !!literal(context, all.get("value"))?.trim()),
    custom: complete ? custom : undefined,
    attributes: complete && !opaque ? all : undefined,
    role: roleFor(
      tag,
      role ?? (custom ? "button" : undefined),
      literal(context, all.get("class")),
      copyClasses,
    ),
    method,
    current,
    id: literal(context, all.get("id")),
    children: direct || method === "children" ? node.arguments : [],
  }
}

export function attributeRole(name: string, role: CopyRole): CopyRole | undefined {
  if (name === "title") return "tooltip"
  if (name === "placeholder" || name === "aria-placeholder") return "placeholder"
  if (name === "aria-label") return role === "action" || role === "navigation" ? role : "label"
  if (name === "aria-description") return "description"
}

// DOM assignments appear in the developer shell. Keep application data properties
// such as model.title outside the UI guard.
export function domTag(context: Context, target: ESTree.Expression): string | undefined {
  const owner = resolve(context, target)
  if (owner?.type !== "CallExpression") return
  if (owner.callee.type === "Identifier") {
    const fn = definition(context, owner.callee)?.node
    if (fn?.type !== "FunctionDeclaration") return
    if (
      !fn.typeParameters?.params.some(
        (param) =>
          param.constraint?.type === "TSTypeReference" &&
          nameOf(param.constraint.typeName) === "HTMLElement",
      )
    )
      return
    const type = owner.typeArguments?.params[0]
    if (type?.type !== "TSTypeReference") return ""
    const name = nameOf(type.typeName)
    if (name === "HTMLButtonElement") return "button"
    if (name === "HTMLAnchorElement") return "a"
    return ""
  }
  if (owner.callee.type !== "MemberExpression") return
  const receiver = owner.callee.object
  if (
    receiver.type !== "Identifier" ||
    receiver.name !== "document" ||
    definition(context, receiver)
  )
    return
  const name = nameOf(owner.callee.property, owner.callee.computed)
  if (name === "createElement") return literal(context, owner.arguments[0]) ?? ""
  if (name === "querySelector")
    return literal(context, owner.arguments[0])?.match(/^[a-z\d]+/)?.[0] ?? ""
  if (name === "getElementById") return ""
}

const customControls = new Map([
  ["link", "Link"],
  ["checkbox", "Checkbox"],
  ["switch", "Switch"],
  ["radio", "RadioGroup"],
  ["textbox", "TextField"],
  ["combobox", "Select"],
])

export function customControl(role?: string) {
  return customControls.get(role ?? "") ?? "Button"
}

/** Some input types, including file pickers, need a native control. */
export function inputControl(context: Context, root: ESTree.MemberExpression): string | undefined {
  let cursor: ESTree.Expression = root
  let type: string | undefined
  let dynamic = false
  for (let depth = 0; depth < 32; depth++) {
    const method: ESTree.Node = cursor.parent
    if (method.type !== "MemberExpression" || method.object !== cursor) break
    const call: ESTree.Node = method.parent
    if (call.type !== "CallExpression" || call.callee !== method) break
    const { fields, unknown } = attrs(
      context,
      nameOf(method.property, method.computed) ?? "",
      call.arguments,
    )
    if (fields.has("type")) {
      type = literal(context, fields.get("type"))?.toLowerCase()
      dynamic = type === undefined
    } else if (unknown) dynamic = true
    cursor = call
  }
  if (!dynamic) return inputRole(type)
}

export function inputRole(type?: string): string | undefined {
  switch (type) {
    case "checkbox":
      return "Checkbox"
    case "radio":
      return "RadioGroup"
    case "search":
      return "SearchField"
    case "button":
    case "submit":
    case "reset":
      return "Button"
    case "file":
    case "hidden":
    case "range":
    case "color":
    case "image":
    case "month":
    case "week":
    case "time":
    case "datetime-local":
    case "number":
      return
    default:
      return "TextField"
  }
}
