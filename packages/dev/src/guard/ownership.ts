import type { Context, ESTree } from "@oxlint/plugins"
import type { Project } from "../types.js"
import { definition, importedSymbol, literal, nameOf, resolve, tagOf } from "./ast.js"
import { catalogFor, matches } from "./catalog.js"
import { builder } from "./html.js"
import { containers } from "./roles.js"
import type { Report } from "./structure.js"

type Factory = ESTree.ArrowFunctionExpression | ESTree.Function

const framed = /^(?:article|section|div|aside|li|form|fieldset|figure|main|dialog)$/

function factoryName(fn: Factory) {
  if (fn.type !== "ArrowFunctionExpression" && fn.id?.name.endsWith("Card")) return fn.id
  const parent = fn.parent
  if (parent.type === "VariableDeclarator" && parent.id.type === "Identifier") return parent.id
  if (parent.type === "Property" && !parent.computed && parent.key.type === "Identifier")
    return parent.key
}

/** Resolve imports without executing application modules or consulting tsconfig. */
export function ownership(context: Context, project: Project, file: string, report: Report) {
  const catalog = catalogFor(project)
  const { names, icons, replacements, role } = catalog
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

  function registered(expression: ESTree.Expression) {
    if (!names.size && !icons.size) return
    if (expression.type === "Identifier") {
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

  function imported(expression: ESTree.Expression) {
    const entry = registered(expression)
    if (entry === "Unsafe.style") return entry
    if (entry && entry.kind !== "icon") return role(entry)
  }

  // Only inspect returned child content. An unrelated Card reference in the
  // same file or a callback cannot turn a second raw factory into a composition.
  function containsCard(input: ESTree.Argument, budget: { remaining: number }): boolean {
    if (--budget.remaining < 0) return false
    const contains = (node: ESTree.Argument) => containsCard(node, budget)
    if (input.type === "SpreadElement") return contains(input.argument)
    const value = resolve(context, input)
    if (value?.type === "ConditionalExpression")
      return contains(value.consequent) || contains(value.alternate)
    if (value?.type === "LogicalExpression") return contains(value.right)
    if (value?.type === "ArrayExpression")
      return value.elements.some((item) => !!item && contains(item))
    if (value?.type !== "CallExpression") return false
    const role = imported(value.callee)
    if (role === "Card") return true
    if (role && containers.has(role)) return value.arguments.slice(2).some(contains)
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

  function returned(fn: Factory, input: ESTree.Expression) {
    const name = factoryName(fn)
    const first = fn.params[0]
    if (!name?.name.endsWith("Card") || first?.type !== "Identifier") return
    const hint = catalog.suggest(file, "Card", name.name)
    if (!hint) return
    const value = resolve(context, input)
    const raw =
      value?.type === "CallExpression"
        ? builder(context, value)
        : value?.type === "MemberExpression"
          ? { tag: tagOf(context, value), root: value.object }
          : undefined
    if (!raw?.tag || !framed.test(raw.tag)) return
    const root = resolve(context, raw.root)
    if (root?.type !== "Identifier" || definition(context, root)?.name !== first) return
    const budget = { remaining: 128 }
    if (containsCard(input, budget) || budget.remaining < 0) return
    report(name, {
      rule: "duplicate-component",
      severity: "error",
      message: name.name + " builds another card surface.",
      hint,
    })
  }

  return {
    imported,
    suggest,
    copyClasses: catalog.copyClasses,
    name(key: string) {
      return catalog.owners.get(key)?.name ?? key
    },
    isIcon(expression: ESTree.Expression) {
      const entry = registered(expression)
      return entry !== "Unsafe.style" && entry?.kind === "icon"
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
      if (catalog.surfaces.size && node.body.type !== "BlockStatement") returned(node, node.body)
    },
    returnStatement(node: ESTree.ReturnStatement) {
      if (!catalog.surfaces.size || !node.argument) return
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
