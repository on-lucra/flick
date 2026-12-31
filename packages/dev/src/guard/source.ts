import type { Context, ESTree } from "@oxlint/plugins"
import { inspectCopy } from "../copy.js"
import type { CopyRole, Diagnostic, Project } from "../types.js"
import { builderTag, component, literal, nameOf, resolve, tagOf } from "./ast.js"

const controls = new Map(
  Object.entries({
    button: "Button",
    input: "TextField",
    textarea: "TextArea",
    select: "Select",
    a: "Link",
  }),
)
const field = { label: "label", placeholder: "placeholder", hint: "hint", error: "error" } as const
const props = new Map<string, Record<string, CopyRole>>([
  ["Button", { label: "action" }],
  ["IconButton", { label: "action" }],
  ["TextField", field],
  ["TextArea", field],
  ["SearchField", field],
  ["Heading", { text: "heading" }],
  ["Link", { label: "navigation" }],
  ["Text", { text: "body" }],
  ["Label", { text: "label" }],
  ["Badge", { text: "badge" }],
])

function roleFor(tag: string): CopyRole {
  if (/^h[1-6]$/.test(tag)) return "heading"
  if (tag === "button") return "action"
  if (tag === "a") return "navigation"
  if (tag === "label" || tag === "option" || tag === "legend") return "label"
  return "body"
}

export type Report = (
  node: ESTree.Node,
  issue: Omit<Diagnostic, "file" | "line" | "column">,
) => void

export function source(context: Context, project: Project, report: Report) {
  function copy(node: ESTree.Argument, role: CopyRole) {
    const text = literal(context, node)
    if (!text) return
    for (const issue of inspectCopy(text, role, project.copy)) {
      report(node, {
        ...issue,
        severity: issue.rule === "copy-length" ? "error" : "warning",
        excerpt: Array.from(text.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim())
          .slice(0, 48)
          .join(""),
      })
    }
  }

  return {
    member(node: ESTree.MemberExpression) {
      const tag = tagOf(context, node)
      const replacement = tag && controls.get(tag)
      if (replacement)
        report(node.property, {
          severity: "error",
          rule: "raw-control",
          message: "Raw <" + tag + ">.",
          hint: "Use " + replacement + " from @flick/ui.",
        })
    },
    call(node: ESTree.CallExpression) {
      const name = component(context, node.callee)
      if (name) {
        const roles = props.get(name)
        const object = resolve(context, node.arguments[1])
        if (!roles || object?.type !== "ObjectExpression") return
        for (const property of object.properties) {
          if (property.type !== "Property" || property.kind !== "init") continue
          const key = nameOf(property.key, property.computed)
          if (key && Object.hasOwn(roles, key) && roles[key]) copy(property.value, roles[key])
        }
        return
      }
      const callee = node.callee
      if (callee.type !== "MemberExpression" || !node.arguments.length) return
      const method = nameOf(callee.property, callee.computed)
      const tag =
        method === "children" ? builderTag(context, callee.object) : tagOf(context, callee)
      if (!tag || /^(?:code|pre|style|script|template|svg|path)$/.test(tag)) return
      for (const child of node.arguments) copy(child, roleFor(tag))
    },
  }
}
