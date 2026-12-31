import type { Context, Definition, ESTree, Scope } from "@oxlint/plugins"

export function nameOf(node: ESTree.Node, computed = false): string | undefined {
  if (!computed && node.type === "Identifier") return node.name
  if (node.type === "Literal" && typeof node.value === "string") return node.value
}

/** Use the lexical binding so shadows of imported components stay local. */
export function definition(
  context: Context,
  node: ESTree.IdentifierReference,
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
  const value = resolve(context, node)
  if (value?.type === "Literal" && typeof value.value === "string") return value.value
  if (value?.type === "TemplateLiteral" && !value.expressions.length)
    return value.quasis[0]?.value.cooked ?? undefined
}

export function component(context: Context, expression: ESTree.Expression): string | undefined {
  const callee = resolve(context, expression)
  const namespace = callee?.type === "MemberExpression"
  const identifier = namespace ? resolve(context, callee.object) : callee
  if (identifier?.type !== "Identifier") return
  const binding = definition(context, identifier)?.node
  if (binding?.type !== "ImportSpecifier" && binding?.type !== "ImportNamespaceSpecifier") return
  const source = binding.parent
  if (
    source.type !== "ImportDeclaration" ||
    source.importKind === "type" ||
    !/^@flick\/ui(?:\/|$)/.test(source.source.value)
  )
    return
  if (namespace && binding.type === "ImportNamespaceSpecifier")
    return nameOf(callee.property, callee.computed)
  if (!namespace && binding.type === "ImportSpecifier" && binding.importKind !== "type")
    return nameOf(binding.imported)
}

function isBuilder(context: Context, node: ESTree.Expression): boolean {
  const root = resolve(context, node)
  if (root?.type !== "Identifier") return false
  const binding = definition(context, root)
  if (!binding) return root.name === "h"
  const annotation = binding.name.typeAnnotation?.typeAnnotation
  if (annotation?.type === "TSTypeReference") {
    const type = annotation.typeName
    return (type.type === "TSQualifiedName" ? type.right.name : nameOf(type)) === "H"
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

/** Trace h.p.class(...).attr(...).children(...) back to the visible element. */
export function builderTag(context: Context, base: ESTree.Expression): string | undefined {
  for (let depth = 0; depth < 32; depth++) {
    const node = resolve(context, base)
    if (node?.type === "CallExpression") base = node.callee
    else if (node?.type === "MemberExpression") {
      const tag = tagOf(context, node)
      if (tag) return tag
      base = node.object
    } else return
  }
}
