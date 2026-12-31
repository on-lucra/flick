import type { CopyRole } from "../types.js"

export const controls = new Map(
  Object.entries({
    button: "Button",
    input: "TextField",
    textarea: "TextArea",
    select: "Select",
    a: "Link",
  }),
)

const field = { label: "label", placeholder: "placeholder", hint: "hint", error: "error" } as const
const label = { label: "label" } as const
const title = { title: "heading" } as const
const action = { label: "action" } as const
const roles: Record<string, Record<string, CopyRole>> = {
  Card: { header: "heading", footer: "body" },
  Identity: { title: "heading", detail: "hint" },
  ActionBar: { status: "notice", announcement: "notice" },
  Screen: label,
  Section: label,
  ScrollArea: label,
  Text: { text: "body" },
  Heading: { text: "heading" },
  Label: { text: "label" },
  Link: { label: "navigation" },
  Icon: label,
  Button: action,
  IconButton: action,
  ButtonGroup: label,
  TextField: field,
  TextArea: field,
  SearchField: field,
  Select: field,
  RadioGroup: field,
  Checkbox: field,
  Switch: field,
  Badge: { text: "badge" },
  Metric: { ...label, detail: "hint" },
  Progress: label,
  PageHeader: title,
  SettingsGroup: title,
  EmptyState: { ...title, description: "body" },
  ErrorState: { ...title, description: "description" },
  DataView: { ...title, ...label, description: "description" },
  DataTable: { caption: "label" },
  Tabs: label,
  Breadcrumbs: label,
  Notice: { title: "notice", description: "notice" },
  ConfirmDialog: {
    ...title,
    description: "description",
    trigger: "action",
    confirmLabel: "action",
    cancelLabel: "action",
  },
}

export function propRole(name: string, key: string): CopyRole | undefined {
  const fields = Object.hasOwn(roles, name) ? roles[name] : undefined
  if (fields && Object.hasOwn(fields, key)) return fields[key]
}

export const requiredLabel = new Set([
  "Button",
  "IconButton",
  "ButtonGroup",
  "Link",
  "ScrollArea",
  "TextField",
  "TextArea",
  "SearchField",
  "Select",
  "RadioGroup",
  "Checkbox",
  "Switch",
  "Tabs",
  "Metric",
  "Progress",
])

export const containers = new Set([
  "Screen",
  "Stack",
  "Inline",
  "Cluster",
  "Grid",
  "Split",
  "Section",
  "Container",
  "ScrollArea",
  "ButtonGroup",
  "Card",
  "SettingsGroup",
])

export function roleFor(tag: string, role?: string, classes = ""): CopyRole {
  if (role === "tab" || role === "link" || /(?:^|\s)fl-(?:tab|link)(?:\s|$)/.test(classes))
    return "navigation"
  if (role === "button" || tag === "button") return "action"
  if (tag === "a") return "navigation"
  if (
    role === "heading" ||
    /^h[1-6]$/.test(tag) ||
    /(?:^|\s)fl-(?:identity-name|card-header)(?:\s|$)/.test(classes)
  )
    return "heading"
  if (role === "tooltip") return "tooltip"
  if (
    /^(?:label|option|legend|th|caption|dt)$/.test(tag) ||
    /(?:^|\s)fl-(?:label|text--label)(?:\s|$)/.test(classes)
  )
    return "label"
  if (/(?:^|\s)fl-badge(?:\s|$)/.test(classes)) return "badge"
  if (/(?:^|\s)fl-hint(?:\s|$)/.test(classes)) return "hint"
  if (/(?:^|\s)fl-error(?:\s|$)/.test(classes)) return "error"
  if (/(?:^|\s)fl-notice(?:\s|$)/.test(classes) || role === "status" || role === "alert")
    return "notice"
  return "body"
}
