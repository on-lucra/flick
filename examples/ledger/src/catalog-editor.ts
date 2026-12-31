import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import {
  ActionBar,
  Button,
  ButtonGroup,
  Checkbox,
  Container,
  Grid,
  Heading,
  IconButton,
  RadioGroup,
  Screen,
  Select,
  SettingsGroup,
  Text,
  TextArea,
  TextField,
} from "@flick/ui"
import { LedgerPanel } from "./ledger-panel.js"

const schedules = [
  { value: "before", label: "Three days before" },
  { value: "due", label: "On the due date" },
  { value: "late", label: "Three days after" },
] as const
const channels = [
  { value: "email", label: "Email" },
  { value: "inbox", label: "Inbox" },
] as const
const Delivery = Schema.Literals(["email", "inbox"])
const Schedule = Schema.Literals(["before", "due", "late"])
const Reminder = Schema.Struct({
  subject: Schema.String,
  body: Schema.String,
  delivery: Delivery,
  schedule: Schedule,
  copy: Schema.Boolean,
})
type Reminder = typeof Reminder.Type
const initial: Reminder = {
  subject: "Invoice reminder",
  body: "Hi there,\n\nYour invoice is ready to review. Reply if you have any questions.",
  delivery: "email",
  schedule: "before",
  copy: true,
}
const valid = (draft: Reminder) => !!draft.subject.trim() && !!draft.body.trim()
const changed = (draft: Reminder, saved: Reminder) =>
  (["subject", "body", "delivery", "schedule", "copy"] as const).some(
    (key) => draft[key] !== saved[key],
  )
const edit = (draft: Reminder, patch: Partial<Reminder>) => ({
  draft: { ...draft, ...patch },
  redo: null,
})

export const Edit = UiSchema.TaggedEnum({
  Subject: { value: Schema.String },
  Body: { value: Schema.String },
  Delivery: { value: Delivery },
  Schedule: { value: Schedule },
  Copy: { checked: Schema.Boolean },
  Save: {},
  Undo: {},
  Redo: {},
})

export const Controls = Html.component({
  name: "Controls",
  model: Schema.Struct({ draft: Reminder, saved: Reminder, redo: Schema.NullOr(Reminder) }),
  message: Edit,
}).make({
  init: () => ({ draft: initial, saved: initial, redo: null }),
  update: {
    Subject: ($, { value }) => $.evolve(edit($.model.draft, { subject: value })),
    Body: ($, { value }) => $.evolve(edit($.model.draft, { body: value })),
    Delivery: ($, { value }) => $.evolve(edit($.model.draft, { delivery: value })),
    Schedule: ($, { value }) => $.evolve(edit($.model.draft, { schedule: value })),
    Copy: ($, { checked }) => $.evolve(edit($.model.draft, { copy: checked })),
    Save: ($) => (valid($.model.draft) ? $.evolve({ saved: $.model.draft, redo: null }) : $),
    Undo: ($) =>
      changed($.model.draft, $.model.saved)
        ? $.evolve({ draft: $.model.saved, redo: $.model.draft })
        : $,
    Redo: ($) => ($.model.redo ? $.evolve({ draft: $.model.redo, redo: null }) : $),
  },
  view: (h, { draft, saved, redo }) => {
    const dirty = changed(draft, saved)
    const arrow = (path: string) =>
      h.svg
        .attrs({
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": "2",
          "stroke-linecap": "round",
          "stroke-linejoin": "round",
        })
        .children(h.path.attr("d", path))
    const footer = ActionBar(h, {
      status: Text(h, {
        role: "label",
        text: dirty ? "Unsaved changes" : redo ? "Changes undone" : "Changes saved",
        tone: dirty ? "warning" : redo ? "muted" : "positive",
      }),
      secondary: ButtonGroup(
        h,
        { label: "Edit history" },
        IconButton(h, {
          label: "Undo changes",
          intent: "secondary",
          onPress: Edit.Undo(),
          disabled: !dirty,
          icon: arrow("M9 4 3 10l6 6M3 10h12a5 5 0 0 1 0 10h-2"),
        }),
        IconButton(h, {
          label: "Redo changes",
          intent: "secondary",
          onPress: Edit.Redo(),
          disabled: !redo,
          icon: arrow("M15 4l6 6-6 6M21 10H9a5 5 0 0 0 0 10h2"),
        }),
      ),
      primary: Button(h, {
        label: "Save changes",
        onPress: Edit.Save(),
        disabled: !dirty || !valid(draft),
      }),
    })
    return Screen(
      h,
      { padding: "lg", placement: "center" },
      Container(
        h,
        { size: "md" },
        LedgerPanel(
          h,
          {
            header: Heading(h, { level: 1, text: "Invoice reminder" }),
            footer,
            padding: "xl",
            gap: "xl",
          },
          Grid(
            h,
            { columns: 2, gap: "2xl" },
            SettingsGroup(
              h,
              { title: "Template" },
              TextField(h, {
                id: "reminder-subject",
                label: "Subject",
                value: draft.subject,
                required: true,
                ...(!draft.subject.trim() && { error: "Enter a subject." }),
                onInput: (value) => Edit.Subject({ value }),
              }),
              TextArea(h, {
                id: "reminder-body",
                label: "Message",
                value: draft.body,
                rows: 4,
                required: true,
                ...(!draft.body.trim() && { error: "Enter a message." }),
                onInput: (value) => Edit.Body({ value }),
              }),
            ),
            SettingsGroup(
              h,
              { title: "Delivery" },
              Select(h, {
                id: "reminder-schedule",
                label: "Schedule",
                options: schedules,
                value: draft.schedule,
                onChange: (value) => Edit.Schedule({ value }),
              }),
              RadioGroup(h, {
                id: "reminder-delivery",
                label: "Channel",
                presentation: "segmented",
                options: channels,
                value: draft.delivery,
                onChange: (value) => Edit.Delivery({ value }),
              }),
              Checkbox(h, {
                id: "reminder-copy",
                label: "Send me a copy",
                checked: draft.copy,
                onChange: (checked) => Edit.Copy({ checked }),
              }),
            ),
          ),
        ),
      ),
    )
  },
})
