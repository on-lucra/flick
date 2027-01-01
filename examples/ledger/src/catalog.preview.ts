import "@flick/example-ui/styles.css"
import "../flick.theme.css"
import type { PreviewNavigation } from "@flick/dev"
import {
  book,
  check,
  flower,
  globe,
  mail,
  pen,
  person,
  undo,
  warning,
} from "@flick/example-ui/icons"
import { Case } from "effect/ui/testing"
import { Structure } from "./catalog-statement.js"
import { Controls, Edit, initialEditor } from "./catalog-editor.js"
import { Patterns } from "./catalog-balances.js"
import { Interactions } from "./catalog-access.js"
import { Theme } from "./catalog-theme.js"

const subject = Edit.Subject({ value: "Your invoice is due soon" })
const clearMessage = Edit.Body({ value: "" })

export const previews = {
  ...Case.make(Structure, { statement: {} }),
  ...Case.make(Controls, {
    message: {
      model: { ...initialEditor, messageOnly: true },
      messages: [subject],
    },
    editor: { messages: [subject] },
    // Removing the last space after a failed blur should clear the warning while editing.
    typing: { messages: [subject, Edit.Body({ value: " " }), Edit.BodyBlur(), clearMessage] },
    invalid: { messages: [subject, clearMessage, Edit.Save()] },
    saved: { messages: [subject, Edit.Copy({ checked: false }), Edit.Save()] },
    undone: { messages: [subject, Edit.Undo()] },
  }),
  ...Case.make(Patterns, { balances: {} }),
  ...Case.make(Interactions, { access: {} }),
  ...Case.make(Theme, { stress: {} }),
}

export const ready = {
  statement: "#statement-lines",
  editor: "main:has(#reminder-schedule) #reminder-save:enabled",
  message: "main:not(:has(#reminder-schedule)) #reminder-save:enabled",
  typing: "main:has(#reminder-save:enabled) #reminder-body:invalid:not([aria-invalid])",
  invalid: 'main:has(#reminder-save:enabled) #reminder-body-error[role="alert"]',
  saved: "main:has(#reminder-copy:not(:checked)) #reminder-save:disabled svg",
  undone: "main:has(#reminder-save:disabled) #reminder-redo:enabled",
  balances: "#balance-print",
  access: "#access-tabs",
  stress: "#invoice-invert",
} satisfies Record<keyof typeof previews, string>

export const navigation = {
  statement: { group: "Components", label: "Statement", glyph: book, tone: "violet" },
  message: { group: "Invoice alert", label: "Email template", glyph: mail, tone: "green" },
  editor: { group: "Invoice alert", label: "Editor", glyph: mail, tone: "blue" },
  typing: { group: "Invoice alert", label: "Typing", glyph: pen, tone: "violet" },
  invalid: { group: "Invoice alert", label: "Missing message", glyph: warning, tone: "orange" },
  saved: { group: "Invoice alert", label: "Saved", glyph: check, tone: "green" },
  undone: { group: "Invoice alert", label: "Changes undone", glyph: undo, tone: "blue" },
  balances: { group: "Components", label: "Balance checks", glyph: flower, tone: "pink" },
  access: { group: "Components", label: "Payment access", glyph: person, tone: "green" },
  stress: { group: "Components", label: "Languages", glyph: globe, tone: "orange" },
} satisfies PreviewNavigation<typeof previews>
