import type { ESTree } from "@oxlint/plugins"
import { excerpt } from "../copy.js"
import type { CopyRole, Diagnostic } from "../types.js"
import { controls } from "./roles.js"

export type Report = (
  node: ESTree.Node,
  issue: Omit<Diagnostic, "file" | "line" | "column">,
) => void

interface Frame {
  interactive: boolean
  main: boolean
  card: boolean
  role: CopyRole
  ids: Set<string>
  lastHeading?: string
}

const interactive = new Set([
  "Button",
  "IconButton",
  "Link",
  "Checkbox",
  "Switch",
  "TextField",
  "SearchField",
  "TextArea",
  "Select",
  "RadioGroup",
  "Tabs",
  "ConfirmDialog",
])

function normalized(text: string) {
  return text.replace(/\s+/gu, " ").trim().toLowerCase()
}

export function redundant(report: Report, node: ESTree.Node, text: string, role: CopyRole) {
  report(node, {
    rule: "redundant-copy",
    severity: "warning",
    role,
    excerpt: excerpt(text),
    message: "Text repeats the heading.",
    hint: "Keep the heading or add a new detail.",
  })
}

/** Only direct rendered children share a frame. Alternate branches and other views do not. */
export function structure(report: Report) {
  type Element = ESTree.CallExpression | ESTree.JSXElement
  const frames = new WeakMap<Element, Frame>()
  return (node: Element, name: string, role: CopyRole, id?: string, text?: string) => {
    let parent = node.parent
    while (
      parent.type === "ArrayExpression" ||
      parent.type === "JSXExpressionContainer" ||
      parent.type === "JSXFragment" ||
      parent.type === "ParenthesizedExpression" ||
      parent.type === "TSAsExpression"
    )
      parent = parent.parent
    const owner =
      parent.type === "CallExpression" || parent.type === "JSXElement"
        ? frames.get(parent)
        : undefined
    const control = controls.has(name) || interactive.has(name)
    const main = name === "main" || name === "Screen"
    if (control && owner?.interactive)
      report(node, {
        severity: "error",
        rule: "invalid-structure",
        message: "Controls cannot contain other controls.",
        hint: "Place the actions side by side.",
      })
    if (main && owner?.main)
      report(node, {
        severity: "error",
        rule: "invalid-structure",
        message: "Nested main landmark.",
        hint: "Use a section for the inner region.",
      })
    if (name === "Card" && owner?.card)
      report(node, {
        severity: "warning",
        rule: "nested-surface",
        message: "A card already frames this content.",
        hint: "Group the inner content without a second surface.",
      })
    if (owner && id) {
      if (owner.ids.has(id))
        report(node, {
          severity: "error",
          rule: "duplicate-id",
          message: "Sibling elements share an id.",
          hint: "Use a unique id for each element.",
        })
      owner.ids.add(id)
    }
    if (owner) {
      const label = text && normalized(text)
      if (label && owner.lastHeading === label) redundant(report, node, text ?? "", role)
      if (label && role === "heading") owner.lastHeading = label
      else delete owner.lastHeading
    }
    // Text in an unstyled wrapper still belongs to its surrounding label or action.
    const effectiveRole = role === "body" && owner ? owner.role : role
    frames.set(node, {
      interactive: control || !!owner?.interactive,
      main: main || !!owner?.main,
      card: name === "Card" || !!owner?.card,
      role: effectiveRole,
      ids: new Set(),
    })
    return effectiveRole
  }
}
