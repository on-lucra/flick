import type { Context, ESTree } from "@oxlint/plugins"
import type { Project } from "../types.js"
import { definition, importedSymbol, literal, nameOf, resolve, tagOf } from "./ast.js"
import { catalogFor, matches } from "./catalog.js"
import { builder, domTag } from "./html.js"
import { intrinsic } from "./jsx.js"
import { containers } from "./roles.js"
import type { Report } from "./structure.js"

type Factory = ESTree.ArrowFunctionExpression | ESTree.Function
type Reference = ESTree.Expression | ESTree.JSXElementName

const framed = /^(?:article|section|div|aside|li|form|fieldset|figure|main|dialog)$/

function factoryName(fn: Factory) {
  if (fn.type !== "ArrowFunctionExpression" && fn.id) return fn.id
  const parent = fn.parent
  if (parent.type === "VariableDeclarator" && parent.id.type === "Identifier") return parent.id
  if (parent.type === "Property" && !parent.computed && parent.key.type === "Identifier")
    return parent.key
}

/** Resolve imports without executing application modules or consulting tsconfig. */
export function ownership(context: Context, project: Project, file: string, report: Report) {
  const catalog = catalogFor(project)
  const { names, icons, replacements, alternatives, role } = catalog
  const suggest = (key: string) => catalog.suggest(file, key)
  let hasImports = false
  function check(node: ESTree.Node, from: string, name: string | undefined) {
    if (!name || !replacements.has(name)) return
    const base = names.get(name)
    if (!base || !matches(base, file, from)) return
    const hint = suggest(role(base))
    if (!hint) return
    report(node, {
      rule: "noncanonical-import",
      severity: "error",
      message: name + " has a project implementation.",
      hint,
    })
  }
  for (const item of context.sourceCode.ast.body) {
    if (item.type === "ImportDeclaration" && item.importKind !== "type") {
      hasImports = true
      for (const spec of item.specifiers) {
        if (spec.type === "ImportSpecifier" && spec.importKind !== "type")
          check(spec, item.source.value, nameOf(spec.imported))
      }
    } else if (
      item.type === "ExportNamedDeclaration" &&
      item.source &&
      item.exportKind !== "type"
    ) {
      for (const spec of item.specifiers)
        if (spec.exportKind !== "type") check(spec, item.source.value, nameOf(spec.local))
    } else if (item.type === "ExportAllDeclaration" && item.exportKind !== "type") {
      for (const name of replacements.keys()) check(item.source, item.source.value, name)
    }
  }

  function registered(expression: Reference) {
    if (!names.size && !icons.size) return
    if (expression.type === "Identifier" || expression.type === "JSXIdentifier") {
      const component = names.get(expression.name)
      const local = component?.file === file ? component : icons.get(expression.name)
      if (local?.file === file) {
        const binding = definition(context, expression)?.node
        const parent =
          binding?.type === "VariableDeclarator" ? binding.parent.parent : binding?.parent
        if (parent?.type === "Program" || parent?.type === "ExportNamedDeclaration") return local
      }
    }
    if (!hasImports) return
    const symbol = importedSymbol(context, expression)
    if (!symbol) return
    const entry = names.get(symbol.name)
    if (entry && matches(entry, file, symbol.from)) return entry
    const icon = icons.get(symbol.name)
    if (icon && matches(icon, file, symbol.from)) return icon
    if (symbol.name.endsWith(".style")) {
      const owner = names.get(symbol.name.slice(0, -6))
      if (owner && role(owner) === "Unsafe" && matches(owner, file, symbol.from))
        return "Unsafe.style"
    }
  }

  function imported(expression: Reference) {
    const entry = registered(expression)
    if (entry === "Unsafe.style") return entry
    if (entry && entry.kind !== "icon") return role(entry)
  }

  // Only inspect returned child content, never unrelated references or callbacks.
  function containsOwner(
    input: ESTree.Argument,
    key: string,
    budget: { remaining: number },
  ): boolean {
    if (--budget.remaining < 0) return true
    const contains = (node: ESTree.Argument) => containsOwner(node, key, budget)
    if (input.type === "SpreadElement") return contains(input.argument)
    const value = resolve(context, input)
    if (value?.type === "ConditionalExpression")
      return contains(value.consequent) || contains(value.alternate)
    if (value?.type === "LogicalExpression") return contains(value.right)
    if (value?.type === "ArrayExpression")
      return value.elements.some((item) => !!item && contains(item))
    if (value?.type === "JSXElement" || value?.type === "JSXFragment") {
      if (value.type === "JSXElement" && imported(value.openingElement.name) === key) return true
      return value.children.some((child) => {
        if (child.type === "JSXText" || child.type === "JSXSpreadChild") return false
        if (child.type === "JSXExpressionContainer")
          return child.expression.type !== "JSXEmptyExpression" && contains(child.expression)
        return contains(child)
      })
    }
    if (value?.type !== "CallExpression") return false
    const role = imported(value.callee)
    if (role === key) return true
    if (role && containers.has(role)) return value.arguments.slice(1).some(contains)
    if (
      value.callee.type === "MemberExpression" &&
      /^(?:map|flatMap)$/.test(nameOf(value.callee.property, value.callee.computed) ?? "")
    ) {
      const callback = resolve(context, value.arguments[0])
      if (callback?.type === "ArrowFunctionExpression" && callback.body.type !== "BlockStatement")
        return contains(callback.body)
    }
    const raw = builder(context, value)
    if (!raw) return false
    if (raw.children.some(contains)) return true
    return (
      value.callee.type === "MemberExpression" &&
      value.callee.object.type === "CallExpression" &&
      contains(value.callee.object)
    )
  }

  function duplicate(node: ESTree.Node, name: string, key: string, hint: string) {
    report(node, {
      rule: "duplicate-component",
      severity: "error",
      message: name + " duplicates the project's " + key + ".",
      hint,
    })
  }

  function returned(fn: Factory, input: ESTree.Expression) {
    const name = factoryName(fn)
    if (!name) return
    const entry = names.get(name.name)
    // Without an explicit file a relative export could be the implementation itself.
    if (entry && !entry.file && entry.from.startsWith(".")) return
    const key =
      alternatives.get(name.name) ??
      (entry ? role(entry) : name.name.endsWith("Card") ? "Card" : undefined)
    if (!key) return
    const hint = catalog.suggest(file, key, name.name)
    if (!hint) return
    const value = resolve(context, input)
    let tag: string | undefined
    if (value?.type === "JSXElement") tag = intrinsic(value.openingElement.name)
    else if (value?.type === "CallExpression") {
      tag =
        value.callee.type === "MemberExpression" &&
        nameOf(value.callee.property, value.callee.computed) === "createElement"
          ? domTag(context, value)
          : builder(context, value)?.tag
    } else if (value?.type === "MemberExpression") tag = tagOf(context, value)
    if (!tag || (key === "Card" && !framed.test(tag))) return
    if (!containsOwner(input, key, { remaining: 128 })) duplicate(name, name.name, key, hint)
  }

  return {
    imported,
    suggest,
    copyClasses: catalog.copyClasses,
    name(key: string) {
      return catalog.owners.get(key)?.name ?? key
    },
    isIcon(expression: Reference) {
      const entry = registered(expression)
      return entry !== "Unsafe.style" && entry?.kind === "icon"
    },
    jsx(node: ESTree.JSXElementName) {
      const key = imported(node)
      if (node.type === "JSXMemberExpression" && replacements.has(node.property.name)) {
        const symbol = importedSymbol(context, node)
        if (symbol) check(node.property, symbol.from, symbol.name)
      }
      if (key || !alternatives.size || node.type === "JSXNamespacedName") return key
      const symbol = importedSymbol(context, node)
      // Local factories are checked at the return site, where we can see whether
      // the wrapper composes the canonical implementation. Avoid double reports.
      if (!symbol && node.type === "JSXIdentifier") {
        const binding = definition(context, node)?.node
        if (binding && binding.type !== "ImportDefaultSpecifier") return
      }
      const name = symbol?.name ?? (node.type === "JSXIdentifier" ? node.name : node.property.name)
      const alternative = alternatives.get(name)
      const hint = alternative && suggest(alternative)
      if (alternative && hint) duplicate(node, name, alternative, hint)
    },
    member(node: ESTree.MemberExpression) {
      if (!replacements.size || !hasImports) return
      const key = nameOf(node.property, node.computed)
      if (!key || !replacements.has(key)) return
      const symbol = importedSymbol(context, node)
      if (symbol) check(node.property, symbol.from, symbol.name)
    },
    destructure(node: ESTree.VariableDeclarator) {
      if (!replacements.size || !hasImports || !node.init || node.id.type !== "ObjectPattern")
        return
      const symbol = importedSymbol(context, node.init)
      if (!symbol || symbol.name !== "") return
      for (const entry of node.id.properties)
        if (entry.type === "Property")
          check(entry.key, symbol.from, nameOf(entry.key, entry.computed))
    },
    surface(tag: string, values: ESTree.Argument[]) {
      if (!framed.test(tag) && !/^(?:header|footer|nav|details|summary)$/.test(tag)) return
      const hint = suggest("Card")
      if (!hint) return
      for (const value of values) {
        const name = literal(context, value)
          ?.split(/\s+/)
          .find((token) => catalog.surfaces.has(token))
        if (name)
          report(value, {
            rule: "raw-surface",
            severity: "error",
            message: "Raw ." + name + " surface.",
            hint,
          })
      }
    },
    arrow(node: ESTree.ArrowFunctionExpression) {
      if (names.size && node.body.type !== "BlockStatement") returned(node, node.body)
    },
    returnStatement(node: ESTree.ReturnStatement) {
      if (!names.size || !node.argument) return
      for (let parent: ESTree.Node | null = node.parent; parent; parent = parent.parent) {
        if (
          parent.type === "ArrowFunctionExpression" ||
          parent.type === "FunctionDeclaration" ||
          parent.type === "FunctionExpression"
        ) {
          returned(parent, node.argument)
          return
        }
      }
    },
  }
}
