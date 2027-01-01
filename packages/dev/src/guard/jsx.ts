import type { Context, ESTree } from "@oxlint/plugins"
import { literal, properties, resolve } from "./ast.js"

/** Respect overwrite order. After an opaque spread, only later props are known. */
export function jsxProps(context: Context, opening: ESTree.JSXOpeningElement) {
  const fields = new Map<string, ESTree.Expression>()
  const flags = new Set<string>()
  let unknown = false
  for (const attr of opening.attributes) {
    if (attr.type === "JSXSpreadAttribute") {
      const spread = properties(context, attr.argument)
      if (spread.unknown) {
        unknown = true
        fields.clear()
        flags.clear()
      }
      for (const [key, value] of spread.fields) {
        flags.delete(key)
        fields.set(key, value)
      }
      continue
    }
    if (attr.name.type !== "JSXIdentifier") continue
    const key = attr.name.name
    const value = attr.value?.type === "JSXExpressionContainer" ? attr.value.expression : attr.value
    if (!value) {
      flags.add(key)
      fields.delete(key)
    } else if (value.type !== "JSXEmptyExpression") {
      flags.delete(key)
      fields.set(key, value)
    }
  }
  return { fields, flags, unknown }
}

// Formatting alone shouldn't split an action or heading into multiple copy checks.
function inline(child: ESTree.JSXElement) {
  const { name, attributes } = child.openingElement
  if (attributes.length || !/^(?:span|b|strong|em|i|small)$/.test(intrinsic(name) ?? ""))
    return false
  if (child.parent.type !== "JSXElement") return false
  const tag = intrinsic(child.parent.openingElement.name)
  return !tag || /^(?:a|button|h[1-6]|label|p|span|b|strong|em|i|small)$/.test(tag)
}

/** Keep literal text together across expression boundaries, ignoring JSX comments. */
export function jsxContent(context: Context, element: ESTree.JSXElement) {
  const words: string[] = []
  const expressions: ESTree.Expression[] = []
  let nested = false
  function collect(child: ESTree.JSXElement["children"][number]) {
    if (child.type === "JSXText") words.push(child.value)
    else if (child.type === "JSXExpressionContainer") {
      if (child.expression.type === "JSXEmptyExpression") return
      const value = literal(context, child.expression)
      if (value === undefined) expressions.push(child.expression)
      else words.push(value)
    } else if (child.type === "JSXElement" && inline(child)) child.children.forEach(collect)
    else if (child.type !== "JSXElement" || !decorative(context, child)) nested = true
  }
  if (!inline(element)) element.children.forEach(collect)
  const text = words.join("").replace(/\s+/gu, " ").trim()
  return { text, expressions, nested }
}

// An explicitly decorative mark cannot supply a button's accessible name.
function decorative(context: Context, child: ESTree.JSXElement) {
  if (!child.openingElement.attributes.length) return false
  const { fields, flags } = jsxProps(context, child.openingElement)
  return ["aria-hidden", "decorative"].some((key) => {
    if (flags.has(key)) return true
    const value = resolve(context, fields.get(key))
    return value?.type === "Literal" && (value.value === true || value.value === "true")
  })
}

export function intrinsic(name: ESTree.JSXElementName) {
  if (name.type === "JSXIdentifier" && /^[a-z]/.test(name.name)) return name.name
}
