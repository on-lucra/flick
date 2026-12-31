import type { Html } from "effect/ui/html"
import { nonblank } from "./required.js"
import type { Swatch, Tone } from "@flick/core/theme"

/** Artwork in a 24-unit square. Keep optical corrections with the original drawing. */
export interface IconGlyph {
  readonly path: string
  readonly stroke?: boolean
  readonly detail?: string
  readonly mirror?: boolean
  /** Move the ink right and down by these amounts, before any RTL reflection. */
  readonly shift?: readonly [x: number, y: number]
}

export type IconProps = {
  readonly glyph: IconGlyph
  readonly size?: "inline" | "sm" | "md" | "lg" | "xl" | "display"
  readonly tone?: Tone | "muted" | Swatch
} & (
  | { readonly decorative: true; readonly label?: never }
  | { readonly label: string; readonly decorative?: never }
)

// A type-only marker keeps raw SVG builders out of action slots.
declare const icon: unique symbol
export type IconView<M> = Html.SvgElement<M, never, SVGSVGElement, "svg"> & {
  readonly [icon]: true
}

/** Render a project or library glyph with an explicit accessibility choice. */
export function Icon<M>(h: Html.H<M>, props: IconProps): IconView<M> {
  const { glyph, decorative, tone, size = "md" } = props
  if (decorative && props.label !== undefined) throw new Error("A decorative icon needs no label.")
  const label = decorative ? undefined : nonblank(props.label ?? "", "Icon.label")
  const { shift, stroke } = glyph
  return h.svg
    .class(
      "fl-icon",
      `fl-icon--${size}`,
      tone && `fl-tone-${tone}`,
      glyph.mirror && "fl-icon--mirror",
    )
    .attrs({
      viewBox: shift ? `${-shift[0]} ${-shift[1]} 24 24` : "0 0 24 24",
      role: decorative ? undefined : "img",
      "aria-label": label,
      "aria-hidden": decorative ? "true" : undefined,
      fill: stroke ? "none" : "currentColor",
      "fill-rule": "evenodd",
      stroke: stroke ? "currentColor" : undefined,
      "stroke-width": stroke ? "2.4" : undefined,
      "stroke-linecap": stroke ? "round" : undefined,
      "stroke-linejoin": stroke ? "round" : undefined,
    })
    .children(
      h.path.attr("d", glyph.path),
      glyph.detail && h.path.class("fl-icon-detail").attr("d", glyph.detail),
    ) as IconView<M>
}
