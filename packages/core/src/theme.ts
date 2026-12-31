export type ThemeMode = "light" | "dark" | "system"
export type Tone = "neutral" | "accent" | "positive" | "warning" | "danger"
export type Space = "none" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl"
export type Swatch = "blue" | "pink" | "violet" | "orange" | "green" | "yellow"

export interface Palette extends Partial<Readonly<Record<Swatch, string>>> {
  readonly canvas: string
  readonly surface: string
  readonly inset: string
  readonly text: string
  readonly muted: string
  readonly line: string
  readonly accent: string
  readonly onAccent: string
  readonly danger: string
  readonly positive: string
  readonly warning: string
  readonly focus: string
}

const sizes = ["caption", "label", "body", "title", "display", "poster"] as const
const weights = ["body", "label", "display"] as const

export type Typography = {
  readonly [Key in (typeof sizes)[number] | `${(typeof weights)[number]}Weight`]?: number
}

export interface Theme {
  readonly name: string
  readonly light?: Partial<Palette>
  readonly dark?: Partial<Palette>
  readonly font?: string
  readonly display?: string
  readonly mono?: string
  readonly typography?: Typography
  readonly controlShape?: "rounded" | "pill"
  readonly radius?: number
  readonly density?: "compact" | "regular" | "relaxed"
  readonly motion?: "system" | "reduced"
}

export const paletteRoles = [
  "canvas",
  "surface",
  "inset",
  "text",
  "muted",
  "line",
  "accent",
  "onAccent",
  "danger",
  "positive",
  "warning",
  "focus",
  "blue",
  "pink",
  "violet",
  "orange",
  "green",
  "yellow",
] as const satisfies readonly (keyof Palette)[]
export const typographyRoles = [...sizes, ...weights.map((key) => `${key}Weight` as const)]
const themeKeys = [
  "name",
  "light",
  "dark",
  "font",
  "display",
  "mono",
  "typography",
  "controlShape",
  "radius",
  "density",
  "motion",
] as const satisfies readonly (keyof Theme)[]

const spacing: Record<Space, number> = { none: 0, xs: 4, sm: 8, md: 16, lg: 24, xl: 32, "2xl": 48 }
const densities = {
  compact: { scale: 0.75, control: 36 },
  regular: { scale: 1, control: 40 },
  relaxed: { scale: 1.25, control: 48 },
}

function checkKeys(input: unknown, known: readonly string[], path: string) {
  if (
    typeof input !== "object" ||
    input === null ||
    (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)
  ) {
    throw new Error(`${path} must be a plain object.`)
  }
  for (const [key, value] of Object.entries(input)) {
    if (!known.includes(key)) throw new Error(`Unknown key ${path}.${key}.`)
    if (value === undefined) throw new Error(`Omit ${path}.${key} or provide a value.`)
  }
}

function familyStack(value: string, key: "font" | "display" | "mono"): string {
  const error = `theme.${key} must be a comma-separated list of font families.`
  if (typeof value !== "string" || value.length > 256) throw new Error(error)
  return value
    .split(",")
    .map((item) => {
      const family = item.trim()
      const name = /^(["']?)(-?[\p{Letter}_][\p{Letter}\p{Number}\p{Mark}_ -]*)\1$/u.exec(
        family,
      )?.[2]
      if (!name || /^(initial|inherit|unset|revert|revert-layer|default)$/i.test(name)) {
        throw new Error(error)
      }
      return family === name && !name.includes(" ") ? name : `"${name}"`
    })
    .join(", ")
}

function typeDeclarations(scale: Typography) {
  checkKeys(scale, typographyRoles, "theme.typography")
  const rules: string[] = []
  let previous: (typeof sizes)[number] | undefined
  for (const size of sizes) {
    const value = scale[size]
    if (value === undefined) continue
    if (!Number.isInteger(value) || value < 12 || value > 256) {
      throw new Error(`theme.typography.${size} must be an integer from 12 to 256.`)
    }
    if (previous && value <= (scale[previous] ?? 0)) {
      throw new Error(`theme.typography.${size} must exceed theme.typography.${previous}.`)
    }
    const name = size === "caption" ? "xs" : size === "label" ? "sm" : size
    rules.push(`--fl-type-${name}: ${value / 16}rem;`)
    previous = size
  }
  for (const weight of weights) {
    const value = scale[`${weight}Weight`]
    if (value === undefined) continue
    if (!Number.isInteger(value) || value < 100 || value > 900) {
      throw new Error(`theme.typography.${weight}Weight must be an integer from 100 to 900.`)
    }
    rules.push(`--fl-weight-${weight}: ${value};`)
  }
  return rules
}

function channels(color: string) {
  const hex = color.length === 4 ? color.slice(1).replace(/./g, "$&$&") : color.slice(1)
  const rgb = Number.parseInt(hex, 16)
  return [rgb >> 16, (rgb >> 8) & 255, rgb & 255] as const
}

function mix(from: string, to: string, weight: number) {
  const start = channels(from)
  const end = channels(to)
  function channel(index: 0 | 1 | 2) {
    const value = start[index] + (end[index] - start[index]) * weight
    return Math.round(value).toString(16).padStart(2, "0")
  }
  return "#" + channel(0) + channel(1) + channel(2)
}

// Convert opaque sRGB channels to linear light before measuring relative luminance.
function luminance(color: string) {
  const [r, g, b] = channels(color)
  function linear(value: number) {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

function contrast(a: number, b: number) {
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

const surfaces = ["canvas", "surface", "inset"] as const

// Approach the surface from validated muted ink. Measure the rounded color
// we actually emit so a borderline pair never falls below 3:1.
function fieldLine(muted: string, surface: string, backgrounds: number[]) {
  let line = muted
  let weight = 0
  for (let step = 0.5; step >= 1 / 256; step /= 2) {
    const candidate = mix(muted, surface, weight + step)
    const value = luminance(candidate)
    if (backgrounds.every((bg) => contrast(value, bg) >= 3)) {
      line = candidate
      weight += step
    }
  }
  return line
}

function resolvePalette(palette: Partial<Palette>, mode: "light" | "dark"): Record<string, string> {
  const path = `theme.${mode}`
  const colors: Record<string, string> = {}
  const lightness = new Map<keyof Palette, number>()
  for (const role of paletteRoles) {
    const color = palette[role]
    if (color === undefined) continue
    if (typeof color !== "string" || !/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(color)) {
      throw new Error(`${path}.${role} must be #rgb or #rrggbb.`)
    }
    colors[role] = color
    lightness.set(role, luminance(color))
  }
  function check(ink: keyof Palette, background: keyof Palette, minimum: number) {
    const a = lightness.get(ink)
    const b = lightness.get(background)
    if (a === undefined || b === undefined) return
    const ratio = contrast(a, b)
    if (ratio < minimum) {
      throw new Error(
        `${path}.${ink} on ${path}.${background} measures ${Math.floor(ratio * 100) / 100}:1. Use at least ${minimum}:1.`,
      )
    }
  }
  for (const surface of surfaces) {
    for (const ink of ["text", "muted", "accent", "danger", "positive", "warning"] as const) {
      check(ink, surface, 4.5)
    }
    check("focus", surface, 3)
  }
  check("onAccent", "accent", 4.5)
  const danger = lightness.get("danger")
  if (danger !== undefined)
    colors.onDanger = contrast(danger, 0) > contrast(danger, 1) ? "#000" : "#fff"
  if (palette.muted && palette.surface) {
    colors.fieldLine = fieldLine(
      palette.muted,
      palette.surface,
      surfaces.flatMap((key) => lightness.get(key) ?? []),
    )
  }
  return colors
}

/** Emit only the token groups a project opted into. This never styles an element. */
export function compileTheme(theme: Theme, options: { root?: boolean } = {}): string {
  checkKeys(theme, themeKeys, "theme")
  const { name, font, display, mono, controlShape, radius, density, motion } = theme
  if (typeof name !== "string" || !/^[a-z][a-z0-9-]{0,47}$/.test(name)) {
    throw new Error(
      "theme.name must start with a lowercase letter and use 1–48 lowercase letters, digits or hyphens.",
    )
  }
  const scope = `:where(${options.root ? ":root, " : ""}[data-flick-theme="${name}"])`
  const declarations: string[] = []
  const pairs: string[] = []
  if (theme.light !== undefined) checkKeys(theme.light, paletteRoles, "theme.light")
  if (theme.dark !== undefined) checkKeys(theme.dark, paletteRoles, "theme.dark")
  // A color specified once is shared. Check the actual pairs that will
  // render in both modes, including one-sided overrides.
  const light = resolvePalette({ ...theme.dark, ...theme.light }, "light")
  const dark =
    theme.dark && theme.light ? resolvePalette({ ...theme.light, ...theme.dark }, "dark") : light
  for (const key of Object.keys(light)) {
    const prop = "--fl-" + key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())
    declarations.push(`${prop}: ${light[key]};`)
    if (light[key] !== dark[key]) {
      pairs.push(`${prop}: light-dark(${light[key]}, ${dark[key]});`)
    }
  }
  if (font !== undefined) declarations.push(`--fl-font: ${familyStack(font, "font")};`)
  if (display !== undefined) declarations.push(`--fl-display: ${familyStack(display, "display")};`)
  if (mono !== undefined) declarations.push(`--fl-mono: ${familyStack(mono, "mono")};`)
  if (theme.typography !== undefined) declarations.push(...typeDeclarations(theme.typography))
  if (radius !== undefined) {
    if (typeof radius !== "number" || !Number.isFinite(radius) || radius < 0 || radius > 32)
      throw new Error("theme.radius must be between 0 and 32.")
    declarations.push(`--fl-radius: ${radius / 16}rem;`)
  }
  if (controlShape !== undefined) {
    if (controlShape !== "rounded" && controlShape !== "pill")
      throw new Error("theme.controlShape must be rounded or pill.")
    declarations.push(
      `--fl-radius-action: ${controlShape === "pill" ? "999rem" : "var(--fl-radius, 0px)"};`,
    )
  }
  if (density !== undefined) {
    if (typeof density !== "string" || !Object.hasOwn(densities, density))
      throw new Error("theme.density must be compact, regular or relaxed.")
    const { scale, control } = densities[density]
    declarations.push(`--fl-control: max(var(--fl-target-min, 0px), ${control / 16}rem);`)
    for (const [step, size] of Object.entries(spacing))
      declarations.push(`--fl-space-${step}: ${(size * scale) / 16}rem;`)
  }
  if (motion !== undefined) {
    if (motion !== "system" && motion !== "reduced")
      throw new Error("theme.motion must be system or reduced.")
    declarations.push(
      `--fl-fast: ${motion === "reduced" ? 0 : 140}ms;`,
      `--fl-press: ${motion === "reduced" ? 0 : 1}px;`,
      `--fl-press-scale: ${motion === "reduced" ? 1 : 0.97};`,
    )
  }
  if (!declarations.length) return ""
  const lines = [
    "@layer flick {",
    `  ${scope} {`,
    ...declarations.map((line) => "    " + line),
    "  }",
  ]
  if (pairs.length)
    lines.push(
      "  @supports (color: light-dark(black, white)) {",
      `    ${scope} {`,
      ...pairs.map((line) => "      " + line),
      "    }",
      "  }",
    )
  return [...lines, "}", ""].join("\n")
}
