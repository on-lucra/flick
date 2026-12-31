import type { Entry, Project } from "./types.js"

// The types keep this list in step with the public barrel. Discovery itself
// never loads the UI runtime or a project's component modules.
type Builtin = keyof typeof import("@flick/ui")
type Guide = Pick<Entry, "purpose" | "keywords" | "example" | "preview"> & {
  props: string
  constraints: readonly string[]
  related: readonly Builtin[]
}

const statement = "Structure/statement"
const editor = "Controls/editor"
const balances = "Patterns/balances"
const access = "Interactions/access"
const stress = "Theme/stress"

const guides = {
  Screen: {
    preview: stress,
    purpose: "Set a page’s theme, language, direction and color mode.",
    props: "theme, mode, dir, lang, as, label and children",
    example:
      'Screen(h, { as: "section", mode: "dark", dir: "rtl", lang: "ar", label: "الحدود" }, limits)',
    keywords: ["layout", "page root", "theme scope", "dark mode", "rtl", "light", "locale"],
    constraints: ["Use a section for nested scopes. Omit mode to inherit the parent’s setting."],
    related: ["Container", "Section"],
  },
  Container: {
    preview: statement,
    purpose: "Center a page or form at a readable width.",
    props: "size (sm, md, lg or full), padding and children",
    example: 'Container(h, { size: "md" }, statement)',
    keywords: ["layout", "center", "max width", "responsive wrapper", "gutter"],
    constraints: ["Choose a named width. Place spacing between children inside a Stack."],
    related: ["Screen", "Stack"],
  },
  Stack: {
    preview: statement,
    purpose: "Space children in a vertical column.",
    props: "gap, padding, align, justify and children",
    example: 'Stack(h, { gap: "lg" }, heading, summary, activity)',
    keywords: ["layout", "vertical spacing", "column", "list", "gap", "vstack"],
    constraints: ["Use a named gap. Preserve reading order in the children."],
    related: ["Inline", "Grid"],
  },
  Inline: {
    preview: statement,
    purpose: "Keep a short row of related items together inside a larger line.",
    props: "gap, align, justify, padding and children",
    example: 'Inline(h, { gap: "sm", align: "center" }, avatar, name)',
    keywords: ["layout", "inline row", "horizontal spacing", "hstack", "inline flex"],
    constraints: ["Allow the items to wrap when their line gets narrow."],
    related: ["Cluster", "Stack"],
  },
  Cluster: {
    preview: statement,
    purpose: "Distribute a wrapping row across the available width.",
    props: "gap, align, justify, padding and children",
    example: 'Cluster(h, { justify: "between", align: "center" }, name, amount)',
    keywords: ["layout", "wrapping row", "horizontal group", "toolbar", "space between", "wrap"],
    constraints: ["Keep labels next to their values when the row wraps."],
    related: ["Inline", "ButtonGroup", "Spacer"],
  },
  Grid: {
    preview: statement,
    purpose: "Lay out equal columns that reflow on narrow screens.",
    props: "columns (1–4 or auto), gap, padding and children",
    example: 'Grid(h, { columns: 2, gap: "lg" }, deposits, payments)',
    keywords: ["layout", "responsive columns", "responsive grid", "tiles", "auto fit", "dashboard"],
    constraints: ["Set a column count or use auto. Keep each child usable in one column."],
    related: ["Split", "Stack"],
  },
  Split: {
    preview: statement,
    purpose: "Pair a narrow summary or sidebar with a wider detail view.",
    props: "gap, padding and two children",
    example: 'Split(h, { gap: "xl" }, summary, activity)',
    keywords: [
      "layout",
      "sidebar",
      "two columns",
      "master detail",
      "responsive panels",
      "split pane",
    ],
    constraints: ["Put the narrower child first. Reading order stays the same after reflow."],
    related: ["Grid", "Section"],
  },
  Section: {
    preview: statement,
    purpose: "Make a named region within a page.",
    props: "label or labelledBy, gap, padding and children",
    example:
      'Section(h, { labelledBy: "activity" }, Heading(h, { id: "activity", level: 2, text: "Activity" }), entries)',
    keywords: ["layout", "landmark", "region", "content group", "semantic section"],
    constraints: ["Point labelledBy at a visible heading in the same document."],
    related: ["Heading", "Stack", "SettingsGroup"],
  },
  ScrollArea: {
    preview: statement,
    purpose: "Keep wide or long content scrollable inside a named region.",
    props: "label, axis (inline, block or both) and children",
    example: 'ScrollArea(h, { label: "Account activity", axis: "block" }, entries)',
    keywords: [
      "layout",
      "overflow",
      "scroll region",
      "horizontal scroll",
      "vertical scroll",
      "wide content",
    ],
    constraints: ["Name the region and keep controls reachable by keyboard."],
    related: ["DataTable", "Section"],
  },
  Spacer: {
    preview: statement,
    purpose: "Push items apart or reserve a named gap.",
    props: "optional size",
    example: "Cluster(h, {}, title, Spacer(h, {}), action)",
    keywords: ["layout", "space", "flex grow", "push apart", "push right", "gap"],
    constraints: ["Omit size to grow in a flex row. Use a parent gap for regular rhythm."],
    related: ["Cluster", "Stack"],
  },
  Text: {
    preview: statement,
    purpose: "Display body copy, a caption or a numeric value.",
    props: "text, role (body, caption, label or metric) and tone",
    example: 'Text(h, { text: "Account ending 8216", role: "caption", tone: "muted" })',
    keywords: ["typography", "paragraph", "body text", "caption", "muted", "amount", "copy"],
    constraints: ["Use Heading for hierarchy and Label for an associated form label."],
    related: ["Heading", "Label", "Metric"],
  },
  Heading: {
    preview: statement,
    purpose: "Give a page or section an explicit heading level.",
    props: "text, level (1–6) and optional id",
    example: 'Heading(h, { level: 2, id: "activity", text: "Activity" })',
    keywords: ["typography", "title", "h1", "h2", "subtitle", "section heading"],
    constraints: ["Follow the document outline when choosing a level."],
    related: ["PageHeader", "Section", "Text"],
  },
  Link: {
    preview: statement,
    purpose: "Navigate to a destination or jump to a section.",
    props: "label, href and optional current",
    example: 'Link(h, { label: "View activity", href: "#activity" })',
    keywords: ["navigation", "anchor", "jump link", "href", "url", "navigate"],
    constraints: ["Give the destination a meaningful name. Use Button for a state change."],
    related: ["Breadcrumbs", "Button"],
  },
  Label: {
    preview: statement,
    purpose: "Connect a visible name to a labelable element such as an output.",
    props: "text and htmlFor",
    example:
      'Stack(h, {}, Label(h, { text: "Closing balance", htmlFor: "total" }), h.output.id("total").children("$240.00"))',
    keywords: ["typography", "form field label", "accessible name", "output", "association"],
    constraints: ["Match htmlFor to one unique id. Flick fields already include a label."],
    related: ["TextField", "Text"],
  },
  Divider: {
    preview: statement,
    purpose: "Separate two groups with a thematic break.",
    props: "optional id",
    example: "Stack(h, {}, totals, Divider(h), entries)",
    keywords: ["layout", "typography", "separator", "horizontal rule", "line", "hr"],
    constraints: ["Use a gap when the groups need only visual space."],
    related: ["Stack", "Section"],
  },
  Button: {
    preview: editor,
    purpose: "Send a message from a named action.",
    props: "label, onPress or explicit form type, intent, size, loading and disabled",
    example: 'Button(h, { label: "Save changes", onPress: Edit.Save() })',
    keywords: [
      "action",
      "save",
      "submit",
      "primary action",
      "call to action",
      "cta",
      "click",
      "loading button",
    ],
    constraints: [
      "onPress takes a message. Use type submit or reset without onPress for native forms.",
    ],
    related: ["ButtonGroup", "IconButton", "ConfirmDialog"],
  },
  IconButton: {
    preview: editor,
    purpose: "Give a compact icon action an accessible name.",
    props: "label, icon content, onPress or form type, intent and size",
    example: 'IconButton(h, { label: "Undo changes", icon: h.span("↶"), onPress: Edit.Undo() })',
    keywords: ["action", "icon only", "symbol", "toolbar button", "undo", "compact action"],
    constraints: ["Describe the action in the label. Keep the icon decorative."],
    related: ["Button", "ButtonGroup"],
  },
  ButtonGroup: {
    preview: editor,
    purpose: "Group buttons that act on the same content.",
    props: "label and button children",
    example: 'ButtonGroup(h, { label: "Reminder actions" }, undo, save)',
    keywords: ["action", "button row", "toolbar", "group actions", "related buttons"],
    constraints: ["Name the group and give each child its own action label."],
    related: ["Button", "IconButton", "Cluster"],
  },
  TextField: {
    preview: editor,
    purpose: "Edit a single line of text and show validation feedback.",
    props: "id, label, value, onInput, type, hint, error and required",
    example:
      'TextField(h, { id: "subject", label: "Subject", value: model.subject, onInput: value => Edit.Subject({ value }) })',
    keywords: [
      "field",
      "form",
      "input",
      "text input",
      "secure input",
      "single line",
      "email",
      "password",
      "date",
      "date picker",
      "phone number",
      "validation",
    ],
    constraints: ["Return a message from onInput and render the updated value. Use a unique id."],
    related: ["TextArea", "SearchField"],
  },
  TextArea: {
    preview: editor,
    purpose: "Edit a longer message across multiple lines.",
    props: "id, label, value, onInput, rows, hint and error",
    example:
      'TextArea(h, { id: "body", label: "Message", value: model.body, rows: 3, onInput: value => Edit.Body({ value }) })',
    keywords: [
      "field",
      "form",
      "multiline input",
      "long text",
      "memo",
      "notes",
      "comment",
      "description",
    ],
    constraints: ["Return the new text through a message. Preserve line breaks."],
    related: ["TextField", "Label"],
  },
  SearchField: {
    preview: balances,
    purpose: "Capture a search query to filter visible results.",
    props: "id, label, value, onInput and optional placeholder",
    example:
      'SearchField(h, { id: "search", label: "Find account", value: model.query, onInput: query => Check.Search({ query }) })',
    keywords: [
      "field",
      "form",
      "search input",
      "filter list",
      "filter table",
      "query",
      "find",
      "search box",
    ],
    constraints: ["Apply the query in the consumer and handle zero results."],
    related: ["DataTable", "EmptyState", "TextField"],
  },
  Select: {
    preview: editor,
    purpose: "Choose one option from a compact dropdown.",
    props: "id, label, value, options and onChange",
    example:
      'Select(h, { id: "schedule", label: "Schedule", options: schedules, value: model.schedule, onChange: value => Edit.Schedule({ value }) })',
    keywords: [
      "field",
      "form",
      "dropdown",
      "drop down",
      "pick one",
      "single select",
      "native select",
      "menu",
    ],
    constraints: [
      "Supply distinct string values and labels. Keep the value in sync with the options.",
    ],
    related: ["RadioGroup", "Checkbox"],
  },
  Checkbox: {
    preview: editor,
    purpose: "Include or exclude an independent option.",
    props: "id, label, checked and onChange",
    example:
      'Checkbox(h, { id: "copy", label: "Send me a copy", checked: model.copy, onChange: checked => Edit.Copy({ checked }) })',
    keywords: [
      "field",
      "form",
      "check box",
      "consent",
      "opt in",
      "multiple choice",
      "boolean",
      "agree",
    ],
    constraints: ["Store a boolean per option. Return a message from onChange."],
    related: ["Switch", "RadioGroup"],
  },
  Switch: {
    preview: stress,
    purpose: "Turn a setting on or off.",
    props: "id, label, checked and onChange",
    example:
      'Switch(h, { id: "invert", label: "Swap modes", checked: model.invert, onChange: checked => ThemeEdit.Invert({ checked }) })',
    keywords: ["field", "form", "toggle", "on off", "enable", "disable", "boolean setting"],
    constraints: ["Keep the label stable as the checked state changes."],
    related: ["Checkbox", "SettingsGroup"],
  },
  RadioGroup: {
    preview: editor,
    purpose: "Show mutually exclusive choices in a list.",
    props: "id, label, value, options and onChange",
    example:
      'RadioGroup(h, { id: "delivery", label: "Delivery", value: model.delivery, options: channels, onChange: value => Edit.Delivery({ value }) })',
    keywords: [
      "field",
      "form",
      "radio buttons",
      "choose one",
      "single choice",
      "exclusive options",
    ],
    constraints: ["Give the group one visible name and every option a unique value."],
    related: ["Select", "Checkbox"],
  },
  Card: {
    preview: balances,
    purpose: "Group a self-contained summary on a distinct surface.",
    props: "padding, gap, id and children",
    example: 'Card(h, { padding: "lg" }, total, progress)',
    keywords: ["surface", "panel", "box", "summary", "tile", "group content"],
    constraints: ["Avoid nesting cards. Use an explicit button or link for any action."],
    related: ["Section", "Metric", "Stack"],
  },
  Badge: {
    preview: balances,
    purpose: "Show a short status beside the item it describes.",
    props: "text and tone",
    example: 'Badge(h, { text: "Confirmed", tone: "positive" })',
    keywords: ["surface", "status", "tag", "chip", "pill", "state label"],
    constraints: ["Name the state in words so color is optional."],
    related: ["Notice", "Text"],
  },
  Avatar: {
    preview: balances,
    purpose: "Identify a person or organization with an image or initials.",
    props: "name, src, size and decorative",
    example: 'Avatar(h, { name: "Rae Kim", decorative: true })',
    keywords: ["surface", "profile", "person", "picture", "initials", "identity", "user image"],
    constraints: ["Mark the avatar decorative when the name appears alongside it."],
    related: ["Inline", "Text"],
  },
  Metric: {
    preview: balances,
    purpose: "Pair a key figure with a label and optional context.",
    props: "label, value as a string, detail and tone",
    example: 'Metric(h, { label: "Checked balance", value: "$4,280.00", detail: "Two accounts" })',
    keywords: ["surface", "statistic", "kpi", "number", "amount", "total", "balance", "figure"],
    constraints: ["Format amounts and units in the consumer. Keep the whole value readable."],
    related: ["Progress", "Text", "Card"],
  },
  Progress: {
    preview: balances,
    purpose: "Show how much of a known task is complete.",
    props: "label, numeric value and optional max",
    example: 'Progress(h, { label: "Accounts checked", value: 2, max: 3 })',
    keywords: ["surface", "progress bar", "completion", "percent", "determinate loading", "meter"],
    constraints: ["Use a positive maximum and a value from zero through that maximum."],
    related: ["Skeleton", "Metric", "DataView"],
  },
  Skeleton: {
    preview: balances,
    purpose: "Hold space for text while data is loading.",
    props: "lines (1–4)",
    example: "Skeleton(h, { lines: 2 })",
    keywords: ["surface", "loading placeholder", "shimmer", "placeholder lines", "pending content"],
    constraints: ["Provide a separate loading label. The placeholder itself is decorative."],
    related: ["DataView", "Progress"],
  },
  PageHeader: {
    preview: balances,
    purpose: "Put the main page title and its actions on one responsive row.",
    props: "title and optional actions content",
    example: 'PageHeader(h, { title: "Balance checks", actions: period })',
    keywords: ["task", "heading", "page title", "header actions", "top bar"],
    constraints: ["Use once per page. Keep supporting details with their content."],
    related: ["Heading", "ButtonGroup", "Breadcrumbs"],
  },
  SettingsGroup: {
    preview: editor,
    purpose: "Organize related preferences under one heading.",
    props: "title and children",
    example: 'SettingsGroup(h, { title: "Delivery" }, channel, copy)',
    keywords: ["task", "form section", "preferences", "settings", "group fields", "options"],
    constraints: ["Keep hints and validation feedback with the relevant controls."],
    related: ["Switch", "Checkbox", "Section"],
  },
  EmptyState: {
    preview: balances,
    purpose: "Explain why there are no items and offer a next step.",
    props: "title, optional description and action content",
    example:
      'EmptyState(h, { title: "No matches", action: Button(h, { label: "Clear search", onPress: Check.Search({ query: "" }) }) })',
    keywords: [
      "task",
      "empty list",
      "no results",
      "no data",
      "zero state",
      "empty table",
      "no matches",
    ],
    constraints: ["Use after a successful load. Name the action that can reveal or create items."],
    related: ["DataView", "SearchField", "ErrorState"],
  },
  ErrorState: {
    preview: balances,
    purpose: "Explain a failure and offer a recovery action.",
    props: "title, optional description and action content",
    example:
      'ErrorState(h, { title: "Bank feed unavailable", action: Button(h, { label: "Retry", onPress: Check.Retry() }) })',
    keywords: ["task", "error message", "failure", "failed load", "retry", "recovery", "offline"],
    constraints: ["Give a safe next step. Keep internal exception text out of the view."],
    related: ["DataView", "Notice", "EmptyState"],
  },
  DataView: {
    preview: balances,
    purpose: "Switch one region between loading, empty, error and ready states.",
    props: "state plus label for loading, title for empty or error, content for ready",
    example:
      'DataView(h, pending ? { state: "loading", label: "Loading accounts" } : { state: "ready", content: table })',
    keywords: [
      "task",
      "async data",
      "loading",
      "loading state",
      "pending",
      "request states",
      "fetch data",
      "remote data",
    ],
    constraints: [
      "Own requests and retry messages in the component. Render a stable state for each outcome.",
    ],
    related: ["EmptyState", "ErrorState", "Skeleton", "DataTable"],
  },
  DataTable: {
    preview: balances,
    purpose: "Compare structured rows with named columns and aligned values.",
    props: "caption, rows, columns with key, heading and render, optional rowKey and narrow",
    example:
      'DataTable(h, { caption: "Accounts", rows: [{ name: "Travel" }], columns: [{ key: "name", heading: "Account", render: row => row.name }] })',
    keywords: [
      "task",
      "table",
      "data grid",
      "rows",
      "columns",
      "spreadsheet",
      "responsive table",
      "tabular data",
    ],
    constraints: [
      "Use distinct column keys. Keep row actions explicit. Choose stack or scroll for narrow screens.",
    ],
    related: ["DataView", "ScrollArea", "SearchField"],
  },
  Tabs: {
    preview: access,
    purpose: "Switch between named panels while staying on one page.",
    props: "label, value, items with value, label and content, onChange",
    example:
      'Tabs(h, { label: "Member details", value: model.tab, items: panels, onChange: tab => Access.Tab({ tab }) })',
    keywords: ["navigation", "tab list", "tab bar", "switch views", "panels", "tabbed content"],
    constraints: ["Use stable item values. Return the selected value through a message."],
    related: ["Breadcrumbs", "RadioGroup"],
  },
  ConfirmDialog: {
    preview: access,
    purpose: "Ask before a destructive or consequential action.",
    props:
      "open, trigger, title, confirmLabel, onOpen, onCancel, onConfirm, intent and optional description",
    example:
      'ConfirmDialog(h, { open: model.open, trigger: "Remove access", title: "Remove access?", confirmLabel: "Remove access", intent: "danger", onOpen: Access.Open(), onCancel: Access.Cancel(), onConfirm: Access.Confirm() })',
    keywords: [
      "feedback",
      "action",
      "confirmation",
      "delete",
      "confirm delete",
      "destructive action",
      "delete confirmation",
      "modal",
      "alert dialog",
      "danger",
      "cancel",
      "remove",
    ],
    constraints: [
      "Keep the trigger mounted for focus return. Perform the action only on confirmation.",
    ],
    related: ["Button", "Notice"],
  },
  Notice: {
    preview: access,
    purpose: "Announce a result or a problem near the affected content.",
    props: "title, description and tone",
    example: 'Notice(h, { title: "Access removed", tone: "positive" })',
    keywords: [
      "feedback",
      "alert",
      "notification",
      "banner",
      "inline message",
      "warning",
      "success",
      "status message",
    ],
    constraints: ["Keep the result and any next step brief. Use words alongside color."],
    related: ["ErrorState", "Badge", "ConfirmDialog"],
  },
  Breadcrumbs: {
    preview: access,
    purpose: "Show a location and links back to its ancestors.",
    props: "items with label and optional href, optional navigation label",
    example: 'Breadcrumbs(h, { items: [{ label: "Team", href: "#team" }, { label: "Access" }] })',
    keywords: ["navigation", "breadcrumb trail", "hierarchy", "path", "location", "parent links"],
    constraints: [
      "Order items from root to current location. Give each ancestor a real destination.",
    ],
    related: ["Link", "PageHeader", "Tabs"],
  },
  Unsafe: {
    purpose: "Explain a specialized inline style in a project-approved file.",
    props: "Unsafe.style takes a reason and an Effect HTML style value",
    example:
      'h.canvas.style(Unsafe.style({ reason: "Match the chart’s measured width", value: { width: measuredWidth } }))',
    keywords: ["escape", "unsafe style", "inline style", "specialized drawing", "canvas"],
    constraints: ["Restrict allowStyles to the adapter file. Use a specific reason for each call."],
    related: ["Screen", "Container"],
  },
} satisfies Record<Builtin, Guide>

const platforms = Object.freeze(["web"])
export const catalog: readonly Entry[] = Object.freeze(
  Object.entries(guides).map(([name, guide]) =>
    Object.freeze({
      name,
      from: "@flick/ui",
      platforms,
      ...guide,
      keywords: Object.freeze(guide.keywords),
      related: Object.freeze(guide.related),
      constraints: Object.freeze(guide.constraints),
    }),
  ),
)

// Project examples are printable data. They are never imported or evaluated.
export function assertComponentNames(components: readonly Entry[]): void {
  const names = new Set(catalog.map((entry) => entry.name.toLowerCase()))
  for (const [index, entry] of components.entries()) {
    const path = "components[" + index + "]"
    const key = entry.name.normalize("NFKC").toLowerCase()
    if (names.has(key))
      throw new Error(path + ".name conflicts with another component. Choose a unique name.")
    if (!/^[A-Z][a-zA-Z0-9]*$/u.test(entry.name))
      throw new Error(path + ".name needs a PascalCase component name.")
    names.add(key)
    if (
      !entry.from.trim() ||
      entry.from !== entry.from.trim() ||
      /['"`\\]|^([A-Za-z][\w+.-]*:|\/)/u.test(entry.from)
    ) {
      throw new Error(path + ".from needs a local import path or package name.")
    }
    for (const [field, value] of Object.entries(entry)) {
      for (const part of Array.isArray(value) ? value : [value]) {
        if (typeof part !== "string") throw new Error(path + "." + field + " expects text.")
        const text = field === "example" ? part.replace(/\r?\n|\t/gu, "") : part
        if (/[\p{Cc}\p{Bidi_Control}\p{Zl}\p{Zp}]/u.test(text)) {
          throw new Error(path + "." + field + " contains unsafe control characters.")
        }
      }
    }
  }
}

function entries(project: Project): readonly Entry[] {
  if (!project.components.length) return catalog
  assertComponentNames(project.components)
  return [...catalog, ...project.components]
}

function words(text: string): string[] {
  return (
    text
      .normalize("NFKC")
      .replace(/([\p{Ll}\p{N}])(\p{Lu})/gu, "$1 $2")
      .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, "$1 $2")
      .toLowerCase()
      .match(/[\p{L}\p{N}\p{M}]+/gu) ?? []
  )
}

// Match short conversational queries ("how do I filter a table?") to
// phrases in the catalog without letting common words dominate the results.
const fillers = new Set("a an the for in of to with how do i can my on and what use".split(" "))
function terms(value: string) {
  return words(value)
    .filter((word) => !fillers.has(word))
    .map((word) =>
      word.length > 3 && !/(?:ss|us|is)$/u.test(word) ? word.replace(/s$/u, "") : word,
    )
}

function rank(entry: Entry, intent: readonly string[], name: string): number {
  if (name === entry.name.toLowerCase()) return 10000
  const names = terms(entry.name)
  const aliases = entry.keywords.map(terms)
  const keywords = new Set(aliases.flat())
  const phrases = new Set(aliases.map((alias) => alias.join(" ")))
  const purpose = new Set(terms(entry.purpose))
  const exact = phrases.has(intent.join(" "))
  let score = 0
  let matches = 0
  for (const token of intent) {
    if (names.includes(token)) score += 40
    else if (phrases.has(token)) score += 35
    else if (keywords.has(token)) score += 30
    else if (purpose.has(token)) score += 15
    else if (token.length >= 3 && names.some((part) => part.startsWith(token))) score += 10
    else continue
    matches++
  }
  return score + (exact ? 500 : 0) + (matches === intent.length ? 100 : 0)
}

// The edit budget bounds the search to two levels, even for long queries.
function near(a: string, b: string, budget: number): boolean {
  if (a === b) return true
  if (budget === 0 || Math.abs(a.length - b.length) > budget) return false
  let i = 0
  while (a[i] === b[i]) i++
  return (
    near(a.slice(i + 1), b.slice(i), budget - 1) ||
    near(a.slice(i), b.slice(i + 1), budget - 1) ||
    near(a.slice(i + 1), b.slice(i + 1), budget - 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && near(a.slice(i + 2), b.slice(i + 2), budget - 1))
  )
}

function suggestions(all: readonly Entry[], name: string): readonly Entry[] {
  if (name.length < 3) return []
  const close = (budget: number) =>
    all.filter((entry) => near(name, entry.name.toLowerCase(), budget))
  const closest = close(1)
  return closest.length || name.length < 5 ? closest : close(2)
}

function search(all: readonly Entry[], query: string): readonly Entry[] {
  const name = words(query).join("")
  const intent = terms(query)
  if (!intent.length) return all.filter((entry) => entry.name.toLowerCase() === name)
  const ranked = all
    .map((entry) => ({ entry, score: rank(entry, intent, name) }))
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score || a.entry.name.localeCompare(b.entry.name, "en"))
    .map((item) => item.entry)
  return ranked.length ? ranked : suggestions(all, name)
}

/** Search the local project and built-ins. An empty query lists them all. */
export function find(project: Project, query: string): readonly Entry[] {
  const all = entries(project)
  return query.trim() ? search(all, query) : all
}

/** Return only an unambiguous name. Suggestions never silently select a different component. */
export function inspect(project: Project, name: string): Entry {
  const all = entries(project)
  const key = name.trim().normalize("NFKC").toLowerCase()
  const match = all.find((entry) => entry.name.toLowerCase() === key)
  if (match) return match
  const close = suggestions(all, key)
  const matches = (close.length ? close : search(all, name)).slice(0, 3).map((entry) => entry.name)
  throw new Error(
    matches.length
      ? "Unknown component. Did you mean " + matches.join(", ") + "?"
      : "Unknown component. Run flick find with an intent such as “filter a table”.",
  )
}
