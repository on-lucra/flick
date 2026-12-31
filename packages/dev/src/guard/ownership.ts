import { posix } from "node:path"
import type { Context, ESTree } from "@oxlint/plugins"
import type { Entry, Project } from "../types.js"
import { definition, importedSymbol, literal, nameOf, resolve, tagOf } from "./ast.js"
import { builder } from "./html.js"
import { containers } from "./roles.js"
import type { Report } from "./structure.js"

type Owner = Entry & { replaces: string; file: string }
type Factory = ESTree.ArrowFunctionExpression | ESTree.Function

function target(file: string) {
  return file.replace(/\.([mc]?)tsx?$/, ".$1js")
}

function relative(file: string, from: string) {
  return posix.normalize(posix.join(posix.dirname(file), from))
}

function matches(owner: Owner, file: string, from: string) {
  if (!from.startsWith(".")) return from === owner.from
  const path = relative(file, from)
  const output = target(owner.file)
  return (
    owner.file === path ||
    output === path ||
    (!posix.extname(path) &&
      (output.replace(/\.[cm]?jsx?$/, "") === path || output === path + "/index.js"))
  )
}

function builtin(from: string, name: string) {
  return (
    from === "@flick/ui" ||
    (from === "@flick/ui/button" && /^(?:Button|IconButton|ButtonGroup)$/.test(name))
  )
}

export function suggestion(project: Project, file: string, role: string) {
  const owner = project.components.find((entry) => entry.replaces === role)
  if (!owner?.file || file === owner.file) return "Use " + role + " from @flick/ui."
  let from = owner.from
  if (from.startsWith(".")) {
    const path = posix.relative(posix.dirname(file), target(owner.file))
    from = path.startsWith(".") ? path : "./" + path
  }
  return "Use " + owner.name + " from " + from + "."
}

export const reservedSurface = /^(?:card|fl-card(?:-header|-body|-footer)?)$/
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
  const owners = project.components.filter(
    (entry): entry is Owner => !!entry.replaces && !!entry.file,
  )
  const roles = new Map(owners.map((owner) => [owner.replaces, owner]))
  const preferred = new Map<string, Map<string, string>>()
  const card = roles.get("Card")
  let hasImports = false
  function check(node: ESTree.Node, from: string, name: string | undefined) {
    if (!name || !builtin(from, name)) return
    const owner = roles.get(name)
    if (!owner || owner.file === file) return
    report(node, {
      rule: "noncanonical-import",
      severity: "error",
      message: name + " has a project implementation.",
      hint: suggestion(project, file, name),
    })
  }
  for (const item of context.sourceCode.ast.body) {
    if (item.type === "ImportDeclaration" && item.importKind !== "type") {
      const from = item.source.value
      if (from === "@flick/ui" || from === "@flick/ui/button") {
        hasImports = true
        for (const spec of item.specifiers) {
          if (spec.type === "ImportSpecifier" && spec.importKind !== "type")
            check(spec, from, nameOf(spec.imported))
        }
      } else {
        for (const owner of owners) {
          if (!matches(owner, file, from)) continue
          const names = preferred.get(from) ?? new Map<string, string>()
          names.set(owner.name, owner.replaces)
          preferred.set(from, names)
        }
      }
    } else if (
      item.type === "ExportNamedDeclaration" &&
      item.source &&
      item.exportKind !== "type"
    ) {
      for (const spec of item.specifiers)
        if (spec.exportKind !== "type") check(spec, item.source.value, nameOf(spec.local))
    } else if (item.type === "ExportAllDeclaration" && item.exportKind !== "type") {
      for (const owner of owners) check(item.source, item.source.value, owner.replaces)
    }
  }

  function imported(expression: ESTree.Expression) {
    if (expression.type === "Identifier" && card?.file === file && expression.name === card.name) {
      const binding = definition(context, expression)
      if (binding?.type === "FunctionName" || binding?.type === "Variable") return "Card"
    }
    if (!hasImports && !preferred.size) return
    const symbol = importedSymbol(context, expression)
    if (!symbol) return
    return builtin(symbol.from, symbol.name)
      ? symbol.name
      : preferred.get(symbol.from)?.get(symbol.name)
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
    if (card?.file === file && card.name === name.name) return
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
      hint: suggestion(project, file, "Card"),
    })
  }

  return {
    imported,
    member(node: ESTree.MemberExpression) {
      if (!roles.size || !hasImports) return
      const key = nameOf(node.property, node.computed)
      if (!key || !roles.has(key)) return
      const symbol = importedSymbol(context, node)
      if (symbol) check(node.property, symbol.from, symbol.name)
    },
    destructure(node: ESTree.VariableDeclarator) {
      if (!roles.size || !hasImports || !node.init || node.id.type !== "ObjectPattern") return
      const symbol = importedSymbol(context, node.init)
      if (!symbol || symbol.name !== "") return
      for (const entry of node.id.properties)
        if (entry.type === "Property")
          check(entry.key, symbol.from, nameOf(entry.key, entry.computed))
    },
    surface(tag: string, values: ESTree.Argument[]) {
      if (!framed.test(tag) && !/^(?:header|footer|nav|details|summary)$/.test(tag)) return
      for (const value of values) {
        const name = literal(context, value)
          ?.split(/\s+/)
          .find((token) => reservedSurface.test(token))
        if (name)
          report(value, {
            rule: "raw-surface",
            severity: "error",
            message: "Raw ." + name + " surface.",
            hint: suggestion(project, file, "Card"),
          })
      }
    },
    arrow(node: ESTree.ArrowFunctionExpression) {
      if (node.body.type !== "BlockStatement") returned(node, node.body)
    },
    returnStatement(node: ESTree.ReturnStatement) {
      if (!node.argument) return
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
