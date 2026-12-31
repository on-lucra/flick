import { flower, leaf, smile, star } from "@flick/example-ui/icons"

export const members = {
  rae: { name: "Rae Kim", mark: { glyph: flower, tone: "pink" } },
  jules: { name: "Jules Chen", mark: { glyph: smile, tone: "blue" } },
  nora: { name: "Nora Lin", mark: { glyph: leaf, tone: "green" } },
  leo: { name: "Leo James", mark: { glyph: star, tone: "orange" } },
} as const
