import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { Avatar as KitAvatar } from "effect/ui/kit/Avatar"
import { Heading, ScrollArea } from "./layout.js"
import { nonblank } from "./required.js"
import type { Space, Tone } from "@flick/core/theme"

/** A passive surface. Give the header context and the footer the next action. */
export function Card<
  M,
  const C extends readonly View.Input<NoInfer<M>, unknown>[],
  Header = never,
  Footer = never,
>(
  h: Html.H<M>,
  props: {
    readonly id?: string
    readonly as?: "div" | "section" | "article"
    readonly header?: View.Content<NoInfer<M>, Header>
    readonly footer?: View.Content<NoInfer<M>, Footer>
    readonly padding?: Space
    readonly gap?: Space
  },
  ...children: C
) {
  return h[props.as ?? "div"]
    .attr("id", props.id)
    .class("fl-card", `fl-pad-${props.padding ?? "lg"}`, `fl-gap-${props.gap ?? "md"}`)
    .children(
      props.header && h.div.class("fl-card-header").children(props.header),
      children.length > 0 && h.div.class("fl-card-body").children(...children),
      props.footer && h.div.class("fl-card-footer").children(props.footer),
    )
}

export function Badge<M>(h: Html.H<M>, props: { readonly text: string; readonly tone?: Tone }) {
  return h.span
    .class("fl-badge", `fl-tone-${props.tone ?? "neutral"}`)
    .children(h.span(nonblank(props.text, "Badge.text")))
}

let segmenter: Intl.Segmenter | undefined

function initial(word: string) {
  if (!word) return ""
  const upper = word.toUpperCase()
  if (typeof Intl.Segmenter !== "function") return Array.from(upper)[0] ?? ""
  segmenter ??= new Intl.Segmenter(undefined, { granularity: "grapheme" })
  return segmenter.segment(upper).containing(0)?.segment ?? ""
}

/** Keep the full name available unless a nearby label already identifies the person. */
export function Avatar<M>(
  h: Html.H<M>,
  props: {
    readonly name: string
    readonly src?: string
    readonly size?: "sm" | "md" | "lg"
    readonly decorative?: boolean
  },
) {
  const [first = "", ...rest] = props.name.trim().split(/\s+/u)
  const initials = initial(first) + initial(rest.at(-1) ?? "")
  const decorative = props.decorative || !first
  const root = h.span
    .class("fl-avatar", `fl-avatar--${props.size ?? "md"}`)
    .attrs(decorative ? { "aria-hidden": "true" } : { role: "img", "aria-label": props.name })
  if (!props.src) return root.children(initials)
  return KitAvatar(h, {
    props: { src: props.src },
    view: (avatar) =>
      avatar
        .root(root)
        .children(avatar.image(h.img.attr("alt", "")), avatar.fallback(h.span)?.children(initials)),
  })
}

/** Keep semantic data, including Money, inside the metric. */
export function Metric<M, R = never>(
  h: Html.H<M>,
  props: {
    readonly label: string
    readonly value: string | View.Content<NoInfer<M>, R>
    readonly detail?: string
    readonly tone?: Tone
  },
) {
  return h.dl
    .class("fl-metric")
    .children(
      h.dt(nonblank(props.label, "Metric.label")),
      h.dd
        .class("fl-metric-value", `fl-tone-${props.tone ?? "neutral"}`)
        .children(typeof props.value === "string" ? h.bdi(props.value) : props.value),
      props.detail && h.dd.class("fl-metric-detail").children(props.detail),
    )
}

/** An invalid range leaves native progress indeterminate. */
export function Progress<M>(
  h: Html.H<M>,
  props: { readonly label: string; readonly value: number; readonly max?: number },
) {
  const max = props.max ?? 100
  const value =
    Number.isFinite(props.value) && Number.isFinite(max) && max > 0
      ? Math.max(0, Math.min(props.value, max))
      : undefined
  return h.label.class("fl-progress").children(
    h.span(nonblank(props.label, "Progress.label")),
    value !== undefined &&
      h.span
        .attr("aria-hidden", "true")
        .children(`${value === max ? 100 : Math.min(99, Math.round((value / max) * 100))}%`),
    h.progress.attrs({
      max: value === undefined ? undefined : String(max),
      value: value === undefined ? undefined : String(value),
    }),
  )
}

/** Decorative lines only. Announce the task separately, or use DataView. */
export function Skeleton<M>(h: Html.H<M>, props: { readonly lines?: 1 | 2 | 3 | 4 } = {}) {
  return h.span
    .class("fl-skeleton")
    .attr("aria-hidden", "true")
    .children(Array.from({ length: props.lines ?? 1 }, () => h.span))
}

export function PageHeader<M, R = never>(
  h: Html.H<M>,
  props: { readonly title: string; readonly actions?: View.Content<NoInfer<M>, R> },
) {
  return h.header
    .class("fl-page-header")
    .children(
      Heading(h, { level: 1, text: nonblank(props.title, "PageHeader.title") }),
      props.actions && h.div.class("fl-page-actions").children(props.actions),
    )
}

export function SettingsGroup<M, const C extends readonly View.Input<NoInfer<M>, unknown>[]>(
  h: Html.H<M>,
  props: { readonly title: string },
  ...children: C
) {
  return h.fieldset
    .class("fl-settings")
    .children(
      h.legend(nonblank(props.title, "SettingsGroup.title")),
      h.div.class("fl-settings-fields").children(...children),
    )
}

type StateProps<M, R> = {
  readonly title: string
  readonly description?: string
  readonly action?: View.Content<M, R>
}

function stateMessage<M, R>(
  h: Html.H<M>,
  props: StateProps<M, R>,
  kind: "empty" | "error",
  field = kind === "error" ? "ErrorState.title" : "EmptyState.title",
) {
  return h.div
    .class("fl-state", `fl-state--${kind}`)
    .children(
      h.div
        .attr("role", kind === "error" ? "alert" : "status")
        .children(h.h2(nonblank(props.title, field)), props.description && h.p(props.description)),
      props.action,
    )
}

export function EmptyState<M, R = never>(h: Html.H<M>, props: StateProps<NoInfer<M>, R>) {
  return stateMessage(h, props, "empty")
}

export function ErrorState<M, R = never>(h: Html.H<M>, props: StateProps<NoInfer<M>, R>) {
  return stateMessage(h, props, "error")
}

/** Construct only the branch selected by the application's model. */
export function DataView<M, R = never>(
  h: Html.H<M>,
  props:
    | { readonly state: "loading"; readonly label: string }
    | ({ readonly state: "empty" | "error" } & StateProps<NoInfer<M>, R>)
    | { readonly state: "ready"; readonly content: View.Content<NoInfer<M>, R> },
) {
  switch (props.state) {
    case "loading":
      return h.div
        .class("fl-loading")
        .children(
          h.span.attr("role", "status").children(nonblank(props.label, "DataView.label")),
          Skeleton(h, { lines: 3 }),
        )
    case "empty":
    case "error":
      return stateMessage(h, props, props.state, "DataView.title")
    case "ready":
      return props.content
  }
}

/** Keep actions inside cells. Supply stable row keys for sortable or filtered results. */
export function DataTable<M, Row, R = never>(
  h: Html.H<M>,
  props: {
    readonly id?: string
    readonly caption: string
    readonly rows: readonly Row[]
    readonly rowKey?: (row: Row) => string
    readonly columns: readonly {
      readonly key: string
      readonly heading: string
      readonly render: (row: Row) => View.Content<NoInfer<M>, R> | string
      readonly align?: "start" | "end"
    }[]
    readonly narrow?: "scroll" | "stack"
  },
) {
  // Explicit roles preserve the table structure when a narrow container changes CSS display.
  const stack = props.narrow === "stack"
  const label = nonblank(props.caption, "DataTable.caption")
  if (!props.columns.length) throw new Error("DataTable needs at least one column.")
  const keys = new Set<string>()
  const header = h.thead.attr("role", stack ? "rowgroup" : undefined).children(
    h.tr.attr("role", stack ? "row" : undefined).children(
      props.columns.map((column, index) => {
        const key = nonblank(column.key, `DataTable.columns[${index}].key`)
        if (keys.has(key)) throw new Error(`DataTable.columns[${index}].key must be unique.`)
        keys.add(key)
        return h.th
          .key(key)
          .attrs({ role: stack ? "columnheader" : undefined, scope: "col" })
          .class(column.align === "end" && "fl-table-end")
          .children(nonblank(column.heading, `DataTable.columns[${index}].heading`))
      }),
    ),
  )
  const body = h.tbody.attr("role", stack ? "rowgroup" : undefined).children(
    props.rows.map((row) => {
      const tr = props.rowKey ? h.tr.key(props.rowKey(row)) : h.tr
      return tr.attr("role", stack ? "row" : undefined).children(
        props.columns.map((column) =>
          h.td
            .key(column.key)
            .attr("role", stack ? "cell" : undefined)
            .class(column.align === "end" && "fl-table-end")
            .children(
              stack &&
                h.span.class("fl-table-label").attr("aria-hidden", "true").children(column.heading),
              h.div.class("fl-table-value").children(column.render(row)),
            ),
        ),
      )
    }),
  )
  return ScrollArea(
    h,
    { label },
    h.table
      .class("fl-data-table")
      .attr("role", stack ? "table" : undefined)
      .children(h.caption(label), header, body),
  )
    .class("fl-table", stack && "fl-table--stack")
    .attr("id", props.id)
}
