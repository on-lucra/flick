import { designRuleIds, type DesignRule } from "./design-rules.js"
import type { Swatch, Theme, ThemeMode } from "@flick/core"

/** Optional artwork supplied by a project, drawn in a 24-unit square. */
export interface PreviewGlyph {
  readonly path: string
  readonly stroke?: boolean
  readonly detail?: string
  readonly mirror?: boolean
  readonly shift?: readonly [x: number, y: number]
}

/** Optional preview labels and artwork. Keys come from the previews record. */
export type PreviewNavigation<Cases> = {
  readonly [Key in keyof Cases]?: {
    readonly label?: string
    readonly group?: string
    readonly glyph?: PreviewGlyph
    readonly tone?: Swatch
  }
}

export const copyRoles = [
  "action",
  "navigation",
  "badge",
  "label",
  "placeholder",
  "heading",
  "tooltip",
  "notice",
  "hint",
  "error",
  "description",
  "body",
] as const
export type CopyRole = (typeof copyRoles)[number]
export interface CopyBudget {
  words: number
  characters: number
}
export type Budgets = Partial<Record<CopyRole, Partial<CopyBudget>>>
export interface CopyPolicy {
  locale?: string
  limits?: Budgets
  locales?: Record<string, Budgets>
}
export interface CopyIssue {
  rule: "copy-length" | "copy-filler" | "redundant-copy"
  role: CopyRole
  message: string
  hint: string
  words: number
  characters: number
  limit?: CopyBudget
}
export type Severity = "warning" | "error"
export interface Diagnostic {
  file: string
  line: number
  column: number
  rule: string
  severity: Severity
  message: string
  hint: string
  key?: string
  role?: CopyRole
  words?: number
  characters?: number
  limit?: CopyBudget
  excerpt?: string
  selector?: string
}
export const ruleIds = [
  ...designRuleIds,
  "missing-validation",
  "early-validation",
  "raw-control",
  "inline-style",
  "raw-color",
  "raw-spacing",
  "raw-typography",
  "raw-icon",
  "optical-offset",
  "field-consistency",
  "label-proximity",
  "inverted-hierarchy",
  "competing-actions",
  "optical-drift",
  "inconsistent-order",
  "inconsistent-spacing",
  "oversized-heading",
  "unsafe-style",
  "missing-label",
  "unsafe-link",
  "copy-length",
  "copy-filler",
  "redundant-copy",
  "nested-surface",
  "overflow",
  "clipping",
  "duplicate-id",
  "broken-reference",
  "small-target",
  "disabled-state",
  "invalid-structure",
  "noncanonical-import",
  "duplicate-component",
  "raw-surface",
  "copy-placeholder",
] as const
export interface Exception {
  rule: string
  file: string
  reason: string
  key?: string
}
export interface Entry {
  name: string
  kind?: "component" | "icon"
  role?: string
  alternatives?: readonly string[]
  classes?: readonly string[]
  purpose: string
  from: string
  example: string
  keywords: readonly string[]
  props?: string
  preview?: string
  replaces?: string
  file?: string
  constraints?: readonly string[]
  related?: readonly string[]
  platforms?: readonly string[]
}
export interface DesignPattern {
  name: string
  file?: string
  preview: string
  states?: readonly string[]
  keywords?: readonly string[]
  components?: readonly string[]
  guidance?: readonly string[]
  checks?: readonly DesignRule[]
}
export interface Design {
  guidance?: readonly string[]
  checks?: readonly DesignRule[]
  patterns?: readonly DesignPattern[]
}
export interface Project {
  design?: Design
  root: string
  theme?: Theme
  catalogPath?: string
  sources: readonly string[]
  previews: readonly string[]
  components: readonly Entry[]
  rules: Record<string, Severity | "off">
  exceptions: readonly Exception[]
  allowStyles: readonly string[]
  copy: CopyPolicy
  locale: {
    readonly default: string
    readonly currency: string
    readonly supported: readonly string[]
  }
}
export interface FrameOptions {
  textScale?: number
  width: number
  height: number
  mode: ThemeMode
  locale: string
  reducedMotion: boolean
}
export interface PreviewServer {
  url: string
  frame: (id: string | undefined, options: FrameOptions) => string
  close: () => Promise<void>
}
export interface CaptureOptions extends FrameOptions {
  mobile?: boolean
  critique?: boolean
  id?: string
  ids?: readonly string[]
  output?: string
  force?: boolean
  timeout: number
  browser?: string
  signal?: AbortSignal
}
/** Source counters overlap, e.g. a registered JSX component counts in two columns. */
export interface SourceCounts {
  jsx: number
  components: number
  builders: number
  dom: number
  unknown: number
  opaque: number
}
export interface SourceCoverage {
  scope: "static"
  code: number
  css: number
  copy: number
  catalog: number
  syntax: SourceCounts
  skipped: { file: string; reason: string }[]
}
export interface RenderCoverage {
  source: string
  composition?: { elements: number; groups: number }
  inspected: number
  controls: number
  fields: number
  validationDeclared: number
  validationOptional: number
  checks: number
  skipped: string[]
  scope: "mounted-state"
}
/** Measured points for a visual review. These never change the exit status. */
export interface VisualCue {
  selector: string
  kind: "type" | "fill"
  label: string
  value: string
  hint: string
}
export interface CaptureResult {
  mobile?: boolean
  critique?: readonly VisualCue[]
  coverage: RenderCoverage
  textScale?: number
  money?: readonly { currency: string; digits: number; decimal: string; formatted: string }[]
  locale?: string
  dir?: string
  id: string
  width: number
  height: number
  mode: ThemeMode
  elapsedMs: number
  output?: string
  diagnostics: Diagnostic[]
}
