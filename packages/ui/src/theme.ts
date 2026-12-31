export type ThemeMode = "light" | "dark" | "system"
export type Tone = "neutral" | "accent" | "positive" | "warning" | "danger"
export type Space = "none" | "xs" | "sm" | "md" | "lg" | "xl" | "2xl"

export interface Palette {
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

export interface Theme {
  readonly name: string
  readonly light?: Partial<Palette>
  readonly dark?: Partial<Palette>
  readonly font?: string
  readonly display?: string
  readonly radius?: number
  readonly density?: "compact" | "regular" | "relaxed"
  readonly motion?: "system" | "reduced"
}

const systemFont = "system-ui, sans-serif"

export const defaultTheme = {
  name: "flick",
  light: {
    canvas: "#f6f5f2",
    surface: "#ffffff",
    inset: "#efeeeb",
    text: "#211f1c",
    muted: "#68655f",
    line: "#dcdad4",
    accent: "#26231f",
    onAccent: "#ffffff",
    danger: "#ad3124",
    positive: "#1a6a46",
    warning: "#834905",
    focus: "#c1491b",
  },
  dark: {
    canvas: "#171614",
    surface: "#22211f",
    inset: "#2e2c29",
    text: "#f7f5f0",
    muted: "#bbb8b1",
    line: "#4a4842",
    accent: "#f4f1eb",
    onAccent: "#211f1c",
    danger: "#ff9183",
    positive: "#77d7a4",
    warning: "#f5bc69",
    focus: "#ff8552",
  },
  font: systemFont,
  display: systemFont,
  radius: 8,
  density: "regular",
  motion: "system",
} as const satisfies Required<Omit<Theme, "light" | "dark">> & { light: Palette; dark: Palette }

const roles = Object.keys(defaultTheme.light) as (keyof Palette)[]
const spacing: Record<Space, number> = { none: 0, xs: 4, sm: 8, md: 16, lg: 24, xl: 32, "2xl": 48 }
const densities = {
  compact: { scale: 0.75, control: 36 },
  regular: { scale: 1, control: 40 },
  relaxed: { scale: 1.25, control: 48 },
}

function checkKeys(input: unknown, known: object, path: string) {
  if (
    typeof input !== "object" ||
    input === null ||
    (Object.getPrototypeOf(input) !== Object.prototype && Object.getPrototypeOf(input) !== null)
  ) {
    throw new Error(`${path} must be a plain object.`)
  }
  for (const [key, value] of Object.entries(input)) {
    if (!Object.hasOwn(known, key)) throw new Error(`Unknown key ${path}.${key}.`)
    if (value === undefined) throw new Error(`Omit ${path}.${key} or provide a value.`)
  }
}

function familyStack(value: string, key: "font" | "display"): string {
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
function fieldLine(palette: Palette, lightness: Record<keyof Palette, number>) {
  let line = palette.muted
  let weight = 0
  for (let step = 0.5; step >= 1 / 256; step /= 2) {
    const candidate = mix(palette.muted, palette.surface, weight + step)
    const value = luminance(candidate)
    if (surfaces.every((key) => contrast(value, lightness[key]) >= 3)) {
      line = candidate
      weight += step
    }
  }
  return line
}

function resolvePalette(theme: Theme, mode: "light" | "dark") {
  const path = `theme.${mode}`
  const overrides = theme[mode]
  if (overrides !== undefined) checkKeys(overrides, defaultTheme[mode], path)
  const palette = { ...defaultTheme[mode], ...overrides }
  const lightness = {} as Record<keyof Palette, number>
  for (const role of roles) {
    const color = palette[role]
    if (typeof color !== "string" || !/^#(?:[a-f0-9]{3}|[a-f0-9]{6})$/i.test(color)) {
      throw new Error(`${path}.${role} must be #rgb or #rrggbb.`)
    }
    lightness[role] = luminance(color)
  }
  function check(ink: keyof Palette, background: keyof Palette, minimum: number) {
    const ratio = contrast(lightness[ink], lightness[background])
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
  const onDanger = contrast(lightness.danger, 0) > contrast(lightness.danger, 1) ? "#000" : "#fff"
  const darkSurface = lightness.surface < lightness.text
  return {
    ...palette,
    onDanger,
    fieldLine: fieldLine(palette, lightness),
    edge: mix(palette.line, palette.surface, 0.12),
    shadowInk: darkSurface ? "#00000042" : mix(palette.text, "#000", 0.25) + "12",
    sheen: darkSurface ? "#ffffff0e" : "#ffffff2b",
  }
}

/** Omit the theme when assembling the library. Projects pass a named scope. */
export function compileTheme(theme?: Theme): string {
  if (theme !== undefined) checkKeys(theme, defaultTheme, "theme")
  const config = theme ?? defaultTheme
  const {
    name,
    font = systemFont,
    display = font,
    radius = defaultTheme.radius,
    density = defaultTheme.density,
    motion = defaultTheme.motion,
  } = config
  if (typeof name !== "string" || !/^[a-z][a-z0-9-]{0,47}$/.test(name)) {
    throw new Error(
      "theme.name must start with a lowercase letter and use 1–48 lowercase letters, digits or hyphens.",
    )
  }
  if (typeof radius !== "number" || !Number.isFinite(radius) || radius < 0 || radius > 32) {
    throw new Error("theme.radius must be between 0 and 32.")
  }
  if (typeof density !== "string" || !Object.hasOwn(densities, density)) {
    throw new Error("theme.density must be compact, regular or relaxed.")
  }
  if (motion !== "system" && motion !== "reduced") {
    throw new Error("theme.motion must be system or reduced.")
  }
  const light = resolvePalette(config, "light")
  const dark = resolvePalette(config, "dark")
  const { scale, control } = densities[density]
  const scope =
    theme === undefined
      ? ":where(:root, [data-flick-theme])"
      : `:where([data-flick-theme="${name}"])`
  const colors = [...roles, "onDanger", "fieldLine", "edge", "shadowInk", "sheen"] as const
  const property = (key: string) => `--fl-${key.replace(/[A-Z]/g, (c) => "-" + c.toLowerCase())}`
  const declarations = [
    ...colors.map((key) => `${property(key)}: ${light[key]};`),
    `--fl-font: ${familyStack(font, "font")};`,
    `--fl-display: ${familyStack(display, "display")};`,
    `--fl-radius: ${radius / 16}rem;`,
    `--fl-control: max(var(--fl-target-min, 0px), ${control / 16}rem);`,
    `--fl-fast: ${motion === "reduced" ? 0 : 140}ms;`,
    `--fl-press: ${motion === "reduced" ? 0 : 1}px;`,
    ...Object.entries(spacing).map(
      ([step, size]) => `--fl-space-${step}: ${(size * scale) / 16}rem;`,
    ),
  ]
  // light-dark() resolves where a color is used, so a nested mode can change
  // independently of the element that supplied its palette.
  const pairs = colors.map((key) => `${property(key)}: light-dark(${light[key]}, ${dark[key]});`)
  return `@layer flick {
  ${scope} {
    ${declarations.join("\n    ")}
  }
  @supports (color: light-dark(black, white)) {
    ${scope} {
      ${pairs.join("\n      ")}
    }
  }
}
`
}
