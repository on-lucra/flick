import "@flick/example-ui/styles.css"
import "../flick.theme.css"
import type { PreviewNavigation } from "@flick/dev"
import { book, mail, flower, person, globe } from "@flick/example-ui/icons"
import { Case } from "effect/ui/testing"
import { Structure } from "./catalog-statement.js"
import { Controls, Edit, initialEditor } from "./catalog-editor.js"
import { Patterns } from "./catalog-balances.js"
import { Interactions } from "./catalog-access.js"
import { Theme } from "./catalog-theme.js"

export const previews = {
  ...Case.make(Structure, { statement: {} }),
  ...Case.make(Controls, {
    message: {
      model: { ...initialEditor, messageOnly: true },
      messages: [Edit.Subject({ value: "Your invoice is due soon" })],
    },
    editor: { messages: [Edit.Subject({ value: "Your invoice is due soon" })] },
  }),
  ...Case.make(Patterns, { balances: {} }),
  ...Case.make(Interactions, { access: {} }),
  ...Case.make(Theme, { stress: {} }),
}

export const ready = {
  statement: "#statement-lines",
  editor: "#reminder-subject",
  message: "#reminder-subject",
  balances: "#balance-print",
  access: "#access-tabs",
  stress: "#invoice-invert",
} satisfies Record<keyof typeof previews, string>

export const navigation = {
  statement: { group: "Components", label: "Statement", glyph: book, tone: "violet" },
  message: { group: "Components", label: "Email template", glyph: mail, tone: "green" },
  editor: { group: "Components", label: "Invoice alert", glyph: mail, tone: "blue" },
  balances: { group: "Components", label: "Balance checks", glyph: flower, tone: "pink" },
  access: { group: "Components", label: "Payment access", glyph: person, tone: "green" },
  stress: { group: "Components", label: "Languages", glyph: globe, tone: "orange" },
} satisfies PreviewNavigation<typeof previews>
