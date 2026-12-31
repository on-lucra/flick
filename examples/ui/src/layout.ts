import type { View } from "effect/ui"
import type { Html } from "effect/ui/html"
import { fieldLabel } from "./field-label.js"
import { nonblank } from "./required.js"
import type { Space, ThemeMode, Tone } from "@flick/core/theme"

// Capture the tuple, including arrays and holes, so Effect sees every child's requirements.
type Items<M> = readonly View.Input<NoInfer<M>, unknown>[]

interface LayoutProps {
  readonly id?: string
  readonly gap?: Space
  readonly padding?: Space
  readonly align?: "start" | "center" | "end" | "stretch" | "baseline"
  readonly justify?: "start" | "center" | "end" | "between"
}

function layout(props: LayoutProps, gap: Space) {
  const align = props.align ? ` fl-align-${props.align}` : ""
  const justify = props.justify ? ` fl-justify-${props.justify}` : ""
  return `fl-layout fl-gap-${props.gap ?? gap} fl-pad-${props.padding ?? "none"}${align}${justify}`
}

export interface ScreenProps extends LayoutProps {
  readonly as?: "main" | "section"
  /** Center the group when space permits. Long forms keep their natural height. */
  readonly placement?: "flow" | "center"
  readonly label?: string
  readonly theme?: string
  readonly mode?: ThemeMode
  readonly lang?: string
  readonly dir?: "ltr" | "rtl"
}

/** Use a section for a nested appearance or a screen inside an existing main landmark. */
export function Screen<M, const C extends Items<M>>(
  h: Html.H<M>,
  props: ScreenProps,
  ...children: C
) {
  return h[props.as ?? "main"]
    .class("fl-screen", props.placement === "center" && "fl-screen--center", layout(props, "none"))
    .attrs({
      id: props.id,
      "aria-label": props.label,
      "data-flick": "",
      "data-flick-theme": props.theme,
      "data-flick-mode": props.mode,
      dir: props.dir,
      lang: props.lang,
    })
    .children(...children)
}

export function Container<M, const C extends Items<M>>(
  h: Html.H<M>,
  props: LayoutProps & { readonly size?: "sm" | "md" | "lg" | "full" },
  ...children: C
) {
  return h.div
    .class("fl-container", `fl-container--${props.size ?? "lg"}`, layout(props, "none"))
    .attr("id", props.id)
    .children(...children)
}

export function Stack<M, const C extends Items<M>>(
  h: Html.H<M>,
  props: LayoutProps,
  ...children: C
) {
  return h.div
    .class("fl-stack", layout(props, "md"))
    .attr("id", props.id)
    .children(...children)
}

/** A wrapping row that occupies only the inline space it needs. */
export function Inline<M, const C extends Items<M>>(
  h: Html.H<M>,
  props: LayoutProps,
  ...children: C
) {
  return h.div
    .class("fl-inline", layout(props, "sm"))
    .attr("id", props.id)
    .children(...children)
}

/** A wrapping row that takes the available width. */
export function Cluster<M, const C extends Items<M>>(
  h: Html.H<M>,
  props: LayoutProps,
  ...children: C
) {
  return h.div
    .class("fl-cluster", layout(props, "sm"))
    .attr("id", props.id)
    .children(...children)
}

/** The column count is a ceiling. Narrow parents reflow the grid without a viewport query. */
export function Grid<M, const C extends Items<M>>(
  h: Html.H<M>,
  props: LayoutProps & { readonly columns?: 1 | 2 | 3 | 4 | "auto" },
  ...children: C
) {
  return h.div
    .class("fl-grid", `fl-grid--${props.columns ?? "auto"}`, layout(props, "md"))
    .attr("id", props.id)
    .children(...children)
}

/** The leading pane gets a third of the space. Both become full width in narrow containers. */
export function Split<
  M,
  const C extends readonly [View.Content<NoInfer<M>, unknown>, View.Content<NoInfer<M>, unknown>],
>(h: Html.H<M>, props: LayoutProps, ...children: C) {
  return h.div
    .class("fl-split", layout(props, "lg"))
    .attr("id", props.id)
    .children(...children)
}

export function Section<M, const C extends Items<M>>(
  h: Html.H<M>,
  props: LayoutProps &
    (
      | { readonly label?: string; readonly labelledBy?: never }
      | { readonly labelledBy: string; readonly label?: never }
    ),
  ...children: C
) {
  return h.section
    .class("fl-section", layout(props, "md"))
    .attrs({ id: props.id, "aria-label": props.label, "aria-labelledby": props.labelledBy })
    .children(...children)
}

/** Native scrollbars and a keyboard focus target for wide data or a long list. */
export function ScrollArea<M, const C extends Items<M>>(
  h: Html.H<M>,
  props: {
    readonly label: string
    readonly id?: string
    readonly axis?: "inline" | "block" | "both"
  },
  ...children: C
) {
  return h.div
    .class("fl-scroll", `fl-scroll--${props.axis ?? "inline"}`)
    .attrs({
      id: props.id,
      role: "region",
      "aria-label": nonblank(props.label, "ScrollArea.label"),
      tabindex: "0",
    })
    .children(...children)
}

export function Spacer<M>(
  h: Html.H<M>,
  props: { readonly size?: Space; readonly id?: string } = {},
) {
  return h.span
    .class("fl-spacer", props.size ? `fl-gap-${props.size}` : "fl-spacer--grow")
    .attrs({ id: props.id, "aria-hidden": "true" })
}

export function Text<M>(
  h: Html.H<M>,
  props: {
    readonly text: string
    readonly role?: "body" | "label" | "caption" | "metric" | "mono"
    readonly tone?: Tone | "muted"
    readonly id?: string
  },
) {
  return h.span
    .class(
      "fl-text",
      `fl-text--${props.role ?? "body"}`,
      props.role === "label" &&
        /^[\p{Script=Latin}0-9]{1,10}$/u.test(props.text) &&
        "fl-label-word",
      props.tone && `fl-tone-${props.tone}`,
    )
    .attr("id", props.id)
    .children(props.text)
}

export function Heading<M>(
  h: Html.H<M>,
  props: {
    readonly level: 1 | 2 | 3 | 4 | 5 | 6
    readonly text: string
    /** Visual emphasis only. The level always determines the HTML heading. */
    readonly size?: "body" | "title" | "display" | "poster"
    readonly id?: string
  },
) {
  const tag = `h${props.level}` as const
  return h[tag]
    .class("fl-heading", props.size && `fl-heading--${props.size}`)
    .attr("id", props.id)
    .children(props.text)
}

/** Shared by Link and Breadcrumbs. Resolve only for validation, preserving the relative address. */
export function linkHref(href: string) {
  const value = href.trim()
  let url: URL
  try {
    url = new URL(value, "https://example.invalid/")
  } catch {
    throw new Error("Invalid link destination.")
  }
  if (
    value &&
    value !== "#" &&
    (url.protocol === "https:" ||
      url.protocol === "http:" ||
      ((url.protocol === "mailto:" || url.protocol === "tel:") && url.pathname.trim()))
  ) {
    return value
  }
  throw new Error("Use a destination path, #fragment, HTTP(S), mailto or tel link.")
}

export function Link<M>(
  h: Html.H<M>,
  props: {
    readonly label: string
    readonly href: string
    readonly current?: "page" | "location"
    readonly id?: string
  },
) {
  return h.a
    .class("fl-link")
    .attrs({ id: props.id, href: linkHref(props.href), "aria-current": props.current })
    .children(nonblank(props.label, "Link.label"))
}

export function Label<M>(
  h: Html.H<M>,
  props: {
    readonly text: string
    readonly htmlFor: string
    readonly id?: string
    readonly required?: boolean
  },
) {
  return h.label
    .class("fl-label")
    .attrs({ id: props.id, for: nonblank(props.htmlFor, "Label.htmlFor") })
    .children(fieldLabel(h, nonblank(props.text, "Label.text"), props.required))
}

export function Divider<M>(h: Html.H<M>, props: { readonly id?: string } = {}) {
  return h.hr.class("fl-divider").attr("id", props.id)
}
