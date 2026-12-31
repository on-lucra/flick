import "@flick/ui/allo.css"
import "@flick/ui/styles.css"
import "../flick.theme.css"
import type { PreviewNavigation } from "@flick/dev"
import { book, mail, flower, person, globe } from "@flick/ui/icons"
import { Case } from "effect/ui/testing"
import { Structure } from "./catalog-statement.js"
import { Controls, Edit } from "./catalog-editor.js"
import { Patterns } from "./catalog-balances.js"
import { Interactions } from "./catalog-access.js"
import { Theme } from "./catalog-theme.js"

export const previews = {
  ...Case.make(Structure, { statement: {} }),
  ...Case.make(Controls, {
    editor: { messages: [Edit.Subject({ value: "Your invoice is due soon" })] },
  }),
  ...Case.make(Patterns, { balances: {} }),
  ...Case.make(Interactions, { access: {} }),
  ...Case.make(Theme, { stress: {} }),
}

export const ready = {
  statement: "#statement-lines",
  editor: "#reminder-subject",
  balances: "#balance-print",
  access: "#access-tabs",
  stress: "#invoice-invert",
} satisfies Record<keyof typeof previews, string>

export const navigation = {
  statement: { group: "Components", label: "Statement", glyph: book, tone: "violet" },
  editor: { group: "Components", label: "Invoice alert", glyph: mail, tone: "blue" },
  balances: { group: "Components", label: "Balance checks", glyph: flower, tone: "pink" },
  access: { group: "Components", label: "Payment access", glyph: person, tone: "green" },
  stress: { group: "Components", label: "Languages", glyph: globe, tone: "orange" },
} satisfies PreviewNavigation<typeof previews>
