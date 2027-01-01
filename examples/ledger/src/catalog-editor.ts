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
  Icon,
  IconButton,
  Inline,
  RadioGroup,
  Screen,
  Select,
  SettingsGroup,
  Stack,
  TextArea,
  TextField,
} from "@flick/example-ui"
import { check, mail, redo as redoGlyph, undo } from "@flick/example-ui/icons"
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
  body: "Hi there,\n\nYour invoice is ready.\nReply if you have questions.",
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
  SubjectBlur: {},
  BodyBlur: {},
  Delivery: { value: Delivery },
  Schedule: { value: Schedule },
  Copy: { checked: Schema.Boolean },
  Save: {},
  Undo: {},
  Redo: {},
})

const unchecked = { subjectChecked: false, bodyChecked: false }
export const initialEditor = {
  draft: initial,
  saved: initial,
  redo: null,
  messageOnly: false,
  ...unchecked,
}

export const Controls = Html.component({
  name: "Controls",
  model: Schema.Struct({
    draft: Reminder,
    saved: Reminder,
    redo: Schema.NullOr(Reminder),
    messageOnly: Schema.Boolean,
    subjectChecked: Schema.Boolean,
    bodyChecked: Schema.Boolean,
  }),
  message: Edit,
}).make({
  init: () => initialEditor,
  update: {
    Subject: ($, { value }) =>
      $.evolve({ ...edit($.model.draft, { subject: value }), subjectChecked: false }),
    Body: ($, { value }) =>
      $.evolve({ ...edit($.model.draft, { body: value }), bodyChecked: false }),
    SubjectBlur: ($) => $.evolve({ subjectChecked: true }),
    BodyBlur: ($) => $.evolve({ bodyChecked: true }),
    Delivery: ($, { value }) => $.evolve(edit($.model.draft, { delivery: value })),
    Schedule: ($, { value }) => $.evolve(edit($.model.draft, { schedule: value })),
    Copy: ($, { checked }) => $.evolve(edit($.model.draft, { copy: checked })),
    Save: ($) =>
      valid($.model.draft)
        ? $.evolve({ saved: $.model.draft, redo: null, ...unchecked })
        : $.evolve({ subjectChecked: true, bodyChecked: true }),
    Undo: ($) =>
      changed($.model.draft, $.model.saved)
        ? $.evolve({ draft: $.model.saved, redo: $.model.draft, ...unchecked })
        : $,
    Redo: ($) => ($.model.redo ? $.evolve({ draft: $.model.redo, redo: null, ...unchecked }) : $),
  },
  view: (h, { draft, saved, redo, messageOnly, subjectChecked, bodyChecked }) => {
    const dirty = changed(draft, saved)
    const fields = [
      TextField(h, {
        id: "reminder-subject",
        label: "Subject",
        value: draft.subject,
        required: true,
        validation: "custom",
        ...(subjectChecked && !draft.subject.trim() && { error: "Enter a subject." }),
        onInput: (value) => Edit.Subject({ value }),
        onBlur: () => Edit.SubjectBlur(),
      }),
      TextArea(h, {
        id: "reminder-body",
        label: "Message",
        value: draft.body,
        rows: 4,
        required: true,
        validation: "custom",
        ...(bodyChecked && !draft.body.trim() && { error: "Enter a message." }),
        onInput: (value) => Edit.Body({ value }),
        onBlur: () => Edit.BodyBlur(),
      }),
    ] as const
    const footer = ActionBar(h, {
      announcement: dirty ? "Edited" : redo ? "Changes undone" : "Saved",
      ...(!messageOnly && {
        secondary: ButtonGroup(
          h,
          { label: "Edit history" },
          IconButton(h, {
            label: "Undo changes",
            intent: "quiet",
            onPress: Edit.Undo(),
            disabled: !dirty,
            icon: Icon(h, { glyph: undo, decorative: true }),
          }),
          IconButton(h, {
            id: "reminder-redo",
            label: "Redo changes",
            intent: "quiet",
            onPress: Edit.Redo(),
            disabled: !redo,
            icon: Icon(h, { glyph: redoGlyph, decorative: true }),
          }),
        ),
      }),
      primary: Button(h, {
        id: "reminder-save",
        label: dirty ? "Save changes" : "Saved",
        ...(!dirty && { icon: Icon(h, { glyph: check, decorative: true, size: "sm" }) }),
        onPress: Edit.Save(),
        disabled: !dirty,
      }),
    })
    return Screen(
      h,
      { padding: "lg", placement: "center" },
      Container(
        h,
        { size: messageOnly ? "sm" : "md" },
        LedgerPanel(
          h,
          {
            header: Inline(
              h,
              { gap: "md" },
              Icon(h, { glyph: mail, decorative: true, size: "xl", tone: "blue" }),
              Heading(h, { level: 1, size: "display", text: "Invoice alert" }),
            ),
            footer,
            padding: "xl",
            gap: "xl",
          },
          messageOnly
            ? Stack(h, { gap: "lg" }, ...fields)
            : Grid(
                h,
                { columns: 2, gap: "xl" },
                SettingsGroup(h, { title: "Template" }, ...fields),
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
