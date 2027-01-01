import type { Context, Definition, ESTree, Scope } from "@oxlint/plugins"

export function nameOf(node: ESTree.Node, computed = false): string | undefined {
  if (!computed && node.type === "Identifier") return node.name
  if (node.type === "Literal" && typeof node.value === "string") return node.value
}

/** Use the lexical binding so shadows of imported components stay local. */
export function definition(
  context: Context,
  node: ESTree.IdentifierReference | ESTree.JSXIdentifier,
): Definition | undefined {
  for (let scope: Scope | null = context.sourceCode.getScope(node); scope; scope = scope.upper) {
    const variable = scope.set.get(node.name)
    if (variable) return variable.defs.length === 1 ? variable.defs[0] : undefined
  }
}

/** Follow short immutable bindings and TS wrappers. Never evaluate application code. */
export function resolve(
  context: Context,
  node: ESTree.Argument | undefined,
): ESTree.Expression | undefined {
  for (let depth = 0; node && depth < 12; depth++) {
    switch (node.type) {
      case "SpreadElement":
        return
      case "TSAsExpression":
      case "TSSatisfiesExpression":
      case "TSTypeAssertion":
      case "TSNonNullExpression":
      case "ParenthesizedExpression":
        node = node.expression
        break
      case "Identifier": {
        const binding = definition(context, node)?.node
        if (
          binding?.type !== "VariableDeclarator" ||
          binding.parent.type !== "VariableDeclaration" ||
          binding.parent.kind !== "const" ||
          binding.id.type !== "Identifier" ||
          !binding.init
        )
          return node
        node = binding.init
        break
      }
      default:
        return node
    }
  }
}

export function literal(context: Context, node: ESTree.Argument | undefined): string | undefined {
  let remaining = 48
  function read(input: ESTree.Argument | undefined): string | undefined {
    if (!input || --remaining < 0) return
    const value = resolve(context, input)
    if (value?.type === "Literal" && typeof value.value === "string") return value.value
    if (value?.type === "BinaryExpression" && value.operator === "+") {
      const left = read(value.left)
      const right = read(value.right)
      if (left !== undefined && right !== undefined) return left + right
    }
    if (value?.type === "TemplateLiteral") {
      let result = value.quasis[0]?.value.cooked
      if (result == null) return
      for (const [i, part] of value.expressions.entries()) {
        const text = read(part)
        const next = value.quasis[i + 1]?.value.cooked
        if (text === undefined || next == null) return
        result += text + next
      }
      return result
    }
  }
  return read(node)
}

/** A later unknown spread may replace every field seen before it. */
export function properties(context: Context, node: ESTree.Argument | undefined) {
  const fields = new Map<string, ESTree.Expression>()
  let unknown = false
  let remaining = 24
  function visit(input: ESTree.Argument | undefined) {
    const object = resolve(context, input)
    if (--remaining < 0 || object?.type !== "ObjectExpression") {
      fields.clear()
      unknown = true
      return
    }
    for (const property of object.properties) {
      if (property.type === "SpreadElement") {
        visit(property.argument)
        continue
      }
      const key = nameOf(property.key, property.computed)
      if (key === undefined) {
        fields.clear()
        unknown = true
      } else fields.set(key, property.value)
    }
  }
  visit(node)
  return { fields, unknown }
}

/** Resolve imported bindings, including a renamed or destructured namespace member. */
export function importedSymbol(
  context: Context,
  expression: ESTree.Expression | ESTree.JSXElementName,
  depth = 0,
): { from: string; name: string } | undefined {
  if (depth > 5) return
  function property(base: ESTree.Expression | ESTree.JSXElementName, key: string | undefined) {
    if (!key) return
    const symbol = importedSymbol(context, base, depth + 1)
    if (symbol) return { from: symbol.from, name: symbol.name ? symbol.name + "." + key : key }
  }
  if (expression.type === "JSXNamespacedName") return
  if (expression.type === "JSXMemberExpression")
    return property(expression.object, expression.property.name)
  const callee = expression.type === "JSXIdentifier" ? expression : resolve(context, expression)
  if (callee?.type === "MemberExpression")
    return property(callee.object, nameOf(callee.property, callee.computed))
  if (callee?.type !== "Identifier" && callee?.type !== "JSXIdentifier") return
  const binding = definition(context, callee)?.node
  if (
    callee.type === "JSXIdentifier" &&
    binding?.type === "VariableDeclarator" &&
    binding.id.type === "Identifier" &&
    binding.parent.type === "VariableDeclaration" &&
    binding.parent.kind === "const" &&
    binding.init
  )
    return importedSymbol(context, binding.init, depth + 1)
  if (
    binding?.type === "VariableDeclarator" &&
    binding.id.type === "ObjectPattern" &&
    binding.init &&
    binding.parent.type === "VariableDeclaration" &&
    binding.parent.kind === "const"
  ) {
    for (const entry of binding.id.properties) {
      if (
        entry.type === "Property" &&
        entry.value.type === "Identifier" &&
        entry.value.name === callee.name
      )
        return property(binding.init, nameOf(entry.key, entry.computed))
    }
  }
  if (binding?.type !== "ImportSpecifier" && binding?.type !== "ImportNamespaceSpecifier") return
  const source = binding.parent
  if (source.type !== "ImportDeclaration" || source.importKind === "type") return
  const from = source.source.value
  if (binding.type === "ImportNamespaceSpecifier") return { from, name: "" }
  const name = nameOf(binding.imported)
  if (name && binding.importKind !== "type") return { from, name }
}

export function isBuilder(context: Context, node: ESTree.Expression): boolean {
  const root = resolve(context, node)
  if (root?.type !== "Identifier") return false
  const binding = definition(context, root)
  if (!binding) return root.name === "h"
  const annotation = binding.name.typeAnnotation?.typeAnnotation
  if (annotation?.type === "TSTypeReference") {
    const type = annotation.typeName
    return /^(?:H|Tags)$/.test(
      (type.type === "TSQualifiedName" ? type.right.name : nameOf(type)) ?? "",
    )
  }
  if (annotation && annotation.type !== "TSAnyKeyword") return false
  if (binding.type !== "Parameter") {
    return (
      root.name === "h" &&
      binding.node.type === "VariableDeclarator" &&
      binding.node.parent.type === "VariableDeclaration" &&
      !!binding.node.parent.declare
    )
  }
  const fn = binding.node
  if (
    fn.type !== "ArrowFunctionExpression" &&
    fn.type !== "FunctionDeclaration" &&
    fn.type !== "FunctionExpression"
  )
    return false
  return (
    root.name === "h" ||
    (fn.params[0] === binding.name &&
      fn.parent.type === "Property" &&
      nameOf(fn.parent.key, fn.parent.computed) === "view")
  )
}

export function tagOf(context: Context, member: ESTree.MemberExpression): string | undefined {
  if (isBuilder(context, member.object)) return nameOf(member.property, member.computed)
}
