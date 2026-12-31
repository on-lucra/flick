import type { Palette } from "@flick/core/theme"

export const theme = {
  light: {
    canvas: "#ffffff",
    surface: "#ffffff",
    inset: "#f2f2f5",
    text: "#19191c",
    muted: "#64646d",
    line: "#e9e9ed",
    accent: "#19191c",
    onAccent: "#ffffff",
    danger: "#b22644",
    positive: "#146e42",
    warning: "#935108",
    focus: "#2467ed",
  },
  dark: {
    canvas: "#141416",
    surface: "#1e1e21",
    inset: "#2a2a2e",
    text: "#fafafa",
    muted: "#acacb6",
    line: "#343438",
    accent: "#fafafa",
    onAccent: "#141416",
    danger: "#ff9183",
    positive: "#77d7a4",
    warning: "#f5bc69",
    focus: "#7faaff",
  },
  radius: 12,
} as const satisfies { light: Palette; dark: Palette; radius: number }
