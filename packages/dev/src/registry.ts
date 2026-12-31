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
const optics = "Hello/optics"

// Search by glyph name without loading any drawing data into the CLI.
const glyphNames = [
  "plus",
  "close",
  "check",
  "arrowRight",
  "arrowUpRight",
  "chevronRight",
  "chevronDown",
  "calendar",
  "clock",
  "search",
  "bookmark",
  "bookmarkFilled",
  "undo",
  "redo",
  "heart",
  "star",
  "sun",
  "flower",
  "bolt",
  "smile",
  "spark",
  "globe",
  "mail",
  "leaf",
  "pen",
] satisfies readonly (keyof typeof import("@flick/ui/icons"))[]

const guides = {
  Screen: {
    preview: stress,
    purpose: "Place a page and set its theme, language, direction and color mode.",
    props: "placement (flow or center), padding, theme, mode, dir, lang, as, label and children",
    example: 'Screen(h, { placement: "center", padding: "lg" }, editor)',
    keywords: [
      "layout",
      "center screen",
      "center form",
      "page root",
      "theme scope",
      "dark mode",
      "rtl",
      "light",
      "locale",
    ],
    constraints: [
      "Use flow for long pages and center for a focused task. Use as section for nested scopes.",
    ],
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
    preview: editor,
    purpose: "Lay out equal columns that reflow on narrow screens.",
    props: "columns (1–4 or auto), gap, padding and children",
    example: 'Grid(h, { columns: 2, gap: "2xl" }, template, delivery)',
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
    example: 'Section(h, { labelledBy: "statement-activity" }, heading, entries)',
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
    example: "Spacer(h, {})",
    keywords: ["layout", "space", "flex grow", "push apart", "push right", "gap"],
    constraints: ["Place between a title and an action in a flex row. Omit size to fill the gap."],
    related: ["Cluster", "Stack"],
  },
  Text: {
    preview: statement,
    purpose: "Display body copy, a caption, a metric or a monospaced reference.",
    props: "text, role (body, caption, label, metric or mono), tone and id",
    example: 'Text(h, { text: "May 09", role: "mono", tone: "muted" })',
    keywords: [
      "typography",
      "paragraph",
      "body text",
      "caption",
      "muted",
      "copy",
      "mono",
      "monospace",
      "fixed width",
      "reference number",
      "type scale",
    ],
    constraints: [
      "Use theme.mono to set the project’s monospace family. Use Label to name a control.",
    ],
    related: ["Heading", "Label", "Metric"],
  },
  Heading: {
    preview: optics,
    purpose: "Choose a heading’s visual size independently of its document level.",
    props: "text, level (1–6), optional size (body, title, display or poster) and id",
    example: 'Heading(h, { level: 1, size: "poster", text: "Hello" })',
    keywords: [
      "typography",
      "title",
      "h1",
      "h2",
      "subtitle",
      "section heading",
      "poster",
      "large headline",
      "display type",
      "font size",
      "type scale",
    ],
    constraints: ["Follow the document outline for level. Reserve poster for short headlines."],
    related: ["PageHeader", "Section", "Text"],
  },
  Link: {
    preview: statement,
    purpose: "Navigate to a destination or jump to a section.",
    props: "label, href and optional current",
    example: 'Link(h, { label: "View activity", href: "#statement-lines" })',
    keywords: ["navigation", "anchor", "jump link", "href", "url", "navigate"],
    constraints: ["Give the destination a meaningful name. Use Button for a state change."],
    related: ["Breadcrumbs", "Button"],
  },
  Label: {
    preview: statement,
    purpose: "Connect a visible name to a labelable element such as an output.",
    props: "text, htmlFor, optional id and required",
    example:
      'h.div.children(Label(h, { text: "Transactions shown", htmlFor: "count" }), h.output.id("count").children("4 of 12"))',
    keywords: ["typography", "form field label", "accessible name", "output", "association"],
    constraints: ["Match htmlFor to one unique id. Flick fields already include a label."],
    related: ["TextField", "Text"],
  },
  Divider: {
    preview: statement,
    purpose: "Separate two groups with a thematic break.",
    props: "optional id",
    example: "Divider(h)",
    keywords: ["layout", "typography", "separator", "horizontal rule", "line", "hr"],
    constraints: ["Use a gap when the groups need only visual space."],
    related: ["Stack", "Section"],
  },
  Icon: {
    preview: optics,
    purpose: "Draw a named glyph or custom symbol with shared sizing and optical alignment.",
    props:
      "glyph, either decorative: true or label, optional size (inline, sm, md, lg, xl or display) and tone",
    example:
      'import { spark } from "@flick/ui/icons"\nIcon(h, { glyph: spark, decorative: true, size: "inline", tone: "violet" })',
    keywords: [
      "glyph",
      "svg icon",
      "symbol",
      "decorative icon",
      "inline icon",
      "custom icon",
      "optical alignment",
      "cap height",
      ...glyphNames.map((name) => name + " icon"),
    ],
    constraints: [
      "Label an informative icon. Mark it decorative beside equivalent text or inside a button.",
      "Use inline to align with capital letters. Keep optical corrections in the glyph definition.",
    ],
    related: ["IconButton", "Button", "Identity"],
  },
  Button: {
    preview: editor,
    purpose: "Send a message from a named action.",
    props:
      "label, onPress or explicit form type, optional icon (an Icon view), intent, size, loading and disabled",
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
      "button with icon",
      "icon and text",
    ],
    constraints: [
      "onPress takes a message. Use type submit or reset without onPress for native forms.",
      "Pass a decorative Icon in the icon slot. The button’s label names the action.",
    ],
    related: ["Icon", "ButtonGroup", "IconButton", "ConfirmDialog"],
  },
  IconButton: {
    preview: editor,
    purpose: "Give a compact icon action an accessible name.",
    props: "label, icon (an Icon view), onPress or form type, intent and size",
    example:
      'import { Icon } from "@flick/ui"\nimport { undo } from "@flick/ui/icons"\nIconButton(h, { label: "Undo changes", icon: Icon(h, { glyph: undo, decorative: true }), onPress: Edit.Undo() })',
    keywords: ["action", "icon only", "toolbar button", "undo", "redo", "compact action"],
    constraints: ["Name the action on the button. Pass a decorative Icon view in its icon slot."],
    related: ["Icon", "Button", "ButtonGroup"],
  },
  ButtonGroup: {
    preview: editor,
    purpose: "Group buttons that act on the same content.",
    props: "label and button children",
    example: 'ButtonGroup(h, { label: "Edit history" }, undoButton, redoButton)',
    keywords: ["action", "button row", "toolbar", "group actions", "related buttons"],
    constraints: ["Name the group and give each child its own action label."],
    related: ["Button", "IconButton", "ActionBar"],
  },
  ActionBar: {
    preview: editor,
    purpose: "Keep a primary action, a secondary action and feedback together at narrow widths.",
    props: "primary, optional secondary, visible status or screen-reader announcement, id",
    example: 'ActionBar(h, { primary: save, secondary: editActions, announcement: "Saved" })',
    keywords: [
      "action",
      "form actions",
      "save and cancel",
      "footer actions",
      "action row",
      "button bar",
      "save status",
    ],
    constraints: ["Pass real controls as actions. Status has its own live region."],
    related: ["Card", "Button", "ButtonGroup"],
  },
  TextField: {
    preview: editor,
    purpose: "Edit a single line of text and show validation feedback.",
    props: "id, label, value, onInput, type, hint, error and required",
    example:
      'TextField(h, { id: "reminder-subject", label: "Subject", value: draft.subject, onInput: value => Edit.Subject({ value }) })',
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
      'TextArea(h, { id: "reminder-body", label: "Message", value: draft.body, rows: 4, onInput: value => Edit.Body({ value }) })',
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
      'Select(h, { id: "reminder-schedule", label: "Schedule", options: schedules, value: draft.schedule, onChange: value => Edit.Schedule({ value }) })',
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
      'Checkbox(h, { id: "reminder-copy", label: "Send me a copy", checked: draft.copy, onChange: checked => Edit.Copy({ checked }) })',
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
    purpose: "Choose one option from a list or a compact segmented control.",
    props: "id, label, value, options, onChange, presentation (list or segmented), hideLabel",
    example:
      'RadioGroup(h, { id: "reminder-delivery", label: "Channel", presentation: "segmented", value: draft.delivery, options: channels, onChange: value => Edit.Delivery({ value }) })',
    keywords: [
      "field",
      "form",
      "radio buttons",
      "segmented control",
      "filter rail",
      "choose one",
      "single choice",
      "exclusive options",
    ],
    constraints: ["Keep a label even when visually hidden. Use Tabs to switch panels."],
    related: ["Select", "Checkbox", "Tabs"],
  },
  Card: {
    preview: editor,
    purpose: "Group one task on a raised surface with an optional header and footer.",
    props: "header, footer, as (div, section or article), padding, gap, id and body children",
    example: 'Card(h, { as: "section", header: heading, footer: actions }, fields)',
    keywords: [
      "surface",
      "panel",
      "box",
      "summary",
      "tile",
      "group content",
      "card with footer",
      "framed form",
    ],
    constraints: ["Use children for the body. Put actions in the footer. Avoid nested cards."],
    related: ["Identity", "Facts", "ActionBar", "Section"],
  },
  Identity: {
    preview: access,
    purpose: "Align a name with a portrait, a short detail and optional trailing content.",
    props: "title, detail, leading and trailing content, id",
    example: 'Identity(h, { title: "Rae Kim", detail: "Approver", leading: portrait })',
    keywords: [
      "surface",
      "profile row",
      "account identity",
      "avatar and name",
      "person",
      "user details",
      "contact",
    ],
    constraints: ["Give the full title. Mark a portrait decorative beside a visible name."],
    related: ["Avatar", "Badge", "Card"],
  },
  Facts: {
    preview: statement,
    purpose: "Align label and value pairs for one record, stacking them when space is tight.",
    props: "items with label and value (text or content), optional id",
    example:
      'Facts(h, { items: [{ label: "Account", value: "Print shop" }, { label: "Balance", value: amount }] })',
    keywords: [
      "surface",
      "description list",
      "key value",
      "label value",
      "detail rows",
      "definition list",
      "record details",
    ],
    constraints: ["Use one label per value. Use DataTable to compare several records."],
    related: ["Money", "Metric", "DataTable"],
  },
  Money: {
    preview: statement,
    purpose: "Format an exact amount in minor units for a specific currency and language.",
    props:
      "minor (safe integer or bigint), currency, locale, optional digits and display (symbol or code)",
    example: 'Money(h, { minor: -15, currency: "KWD", locale: "ar", display: "code" })',
    keywords: [
      "currency",
      "amount",
      "USD",
      "EUR",
      "JPY",
      "KWD",
      "money amount",
      "price",
      "minor units",
      "cents",
      "currency code",
      "mixed currencies",
      "internationalization",
    ],
    constraints: [
      "Keep the currency fixed when changing languages. Use code for mixed currencies. Set digits only to override the minor-unit scale.",
    ],
    related: ["Facts", "Metric", "DataTable"],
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
    preview: access,
    purpose: "Identify a person or organization with an image or initials.",
    props: "name, src, size and decorative",
    example: 'Avatar(h, { name: "Rae Kim", decorative: true })',
    keywords: ["surface", "profile", "person", "picture", "initials", "identity", "user image"],
    constraints: ["Mark the avatar decorative when the name appears alongside it."],
    related: ["Identity", "Inline", "Text"],
  },
  Metric: {
    preview: balances,
    purpose: "Pair a key figure with a label and optional context.",
    props: "label, value as text or content, detail and tone",
    example: 'Metric(h, { label: "Checked balance", value: amount, detail: "Two accounts" })',
    keywords: ["surface", "statistic", "kpi", "number", "total", "balance", "figure"],
    constraints: ["Pass a Money view for an amount. Keep the entire value readable."],
    related: ["Money", "Progress", "Text", "Card"],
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
    example: 'PageHeader(h, { title: "Balance checks", actions: source })',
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
    example: 'EmptyState(h, { title: "No matches", action: clearSearch })',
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
    example: 'ErrorState(h, { title: "Bank feed unavailable", action: retry })',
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

const builtins = new Map(catalog.map((entry) => [entry.name, entry]))
const builtInNames = new Set(catalog.map((entry) => entry.name.toLowerCase()))

// Project examples are printable data. They are never imported or evaluated.
export function assertComponentNames(components: readonly Entry[]): void {
  const names = new Set<string>()
  const replaced = new Set<string>()
  for (const [index, entry] of components.entries()) {
    const path = "components[" + index + "]"
    const key = entry.name.normalize("NFKC").toLowerCase()
    if (names.has(key) || (builtInNames.has(key) && entry.name !== entry.replaces))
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
    if ((entry.replaces === undefined) !== (entry.file === undefined)) {
      throw new Error(path + " requires replaces and file together for a project preference.")
    }
    if (entry.replaces !== undefined) {
      if (!builtins.has(entry.replaces) || entry.replaces === "Unsafe") {
        throw new Error(path + ".replaces must name a built-in component such as Card.")
      }
      if (replaced.has(entry.replaces)) {
        throw new Error(
          path + ".replaces duplicates the project choice for " + entry.replaces + ".",
        )
      }
      if (entry.from === "@flick/ui" || entry.from.startsWith("@flick/ui/")) {
        throw new Error(path + ".from must import the project’s implementation.")
      }
      replaced.add(entry.replaces)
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
  const preferred = new Map<string, string>()
  for (const entry of project.components) {
    if (entry.replaces) preferred.set(entry.replaces, entry.name)
  }
  // One visible implementation per role. Keep the package metadata unchanged
  // so another project, or an explicit package lookup, sees the original.
  const visible = [...catalog.filter((entry) => !preferred.has(entry.name)), ...project.components]
  return visible.map((entry) => {
    if (!entry.related?.some((name) => preferred.has(name))) return entry
    const related = entry.related.map((name) => preferred.get(name) ?? name)
    const choice = {
      ...entry,
      related: [...new Set(related)].filter((name) => name !== entry.name),
    }
    // The project's Icon can have its own props. Keep the consuming example
    // useful without recommending an import that the guard would reject.
    if (entry === builtins.get("IconButton") && preferred.has("Icon")) {
      choice.example =
        'IconButton(h, { label: "Undo changes", icon: undoIcon, onPress: Edit.Undo() })'
      choice.constraints = [
        "Name the action on the button. Run flick inspect Icon to build undoIcon with the project’s component.",
      ]
    }
    return choice
  })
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
  if (name === entry.name.toLowerCase() || name === entry.replaces?.toLowerCase()) return 10000
  // Keep role vocabulary searchable even for a wrapper with different props.
  // The wrapper's import, example and constraints always come from its owner.
  const role = entry.replaces && builtins.get(entry.replaces)
  const names = role ? [...terms(entry.name), ...terms(role.name)] : terms(entry.name)
  const aliases = [...entry.keywords, ...(role ? role.keywords : [])].map(terms)
  const keywords = new Set(aliases.flat())
  const phrases = new Set(aliases.map((alias) => alias.join(" ")))
  const purpose = new Set(terms(role ? entry.purpose + " " + role.purpose : entry.purpose))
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
    all.filter(
      (entry) =>
        near(name, entry.name.toLowerCase(), budget) ||
        (entry.replaces && near(name, entry.replaces.toLowerCase(), budget)),
    )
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
    .sort(
      (a, b) =>
        b.score - a.score ||
        Number(!!b.entry.replaces) - Number(!!a.entry.replaces) ||
        a.entry.name.localeCompare(b.entry.name, "en"),
    )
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
  const prefix = "@flick/ui#"
  const requested = name.trim().normalize("NFKC")
  const original = requested.startsWith(prefix)
  const all = original ? catalog : entries(project)
  const key = (original ? requested.slice(prefix.length) : requested).toLowerCase()
  const match = all.find(
    (entry) => entry.name.toLowerCase() === key || entry.replaces?.toLowerCase() === key,
  )
  if (match) return match
  const close = suggestions(all, key)
  const matches = (close.length ? close : search(all, key))
    .slice(0, 3)
    .map((entry) => (original ? prefix + entry.name : entry.name))
  throw new Error(
    matches.length
      ? "Unknown component. Did you mean " + matches.join(", ") + "?"
      : "Unknown component. Run flick find with an intent such as “filter a table”.",
  )
}
