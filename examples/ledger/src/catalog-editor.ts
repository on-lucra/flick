import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import {
  Button,
  ButtonGroup,
  Checkbox,
  Cluster,
  Container,
  Divider,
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
const initial: typeof Reminder.Type = {
  subject: "Invoice reminder",
  body: "Your invoice is ready for review.",
  delivery: "email",
  schedule: "before",
  copy: true,
}
const valid = (draft: typeof Reminder.Type) => !!draft.subject.trim() && !!draft.body.trim()

export const Edit = UiSchema.TaggedEnum({
  Subject: { value: Schema.String },
  Body: { value: Schema.String },
  Delivery: { value: Delivery },
  Schedule: { value: Schedule },
  Copy: { checked: Schema.Boolean },
  Save: {},
  Undo: {},
})

export const Controls = Html.component({
  name: "Controls",
  model: Schema.Struct({ draft: Reminder, saved: Reminder }),
  message: Edit,
}).make({
  init: () => ({ draft: initial, saved: initial }),
  update: {
    Subject: ($, { value }) => $.evolve({ draft: { ...$.model.draft, subject: value } }),
    Body: ($, { value }) => $.evolve({ draft: { ...$.model.draft, body: value } }),
    Delivery: ($, { value }) => $.evolve({ draft: { ...$.model.draft, delivery: value } }),
    Schedule: ($, { value }) => $.evolve({ draft: { ...$.model.draft, schedule: value } }),
    Copy: ($, { checked }) => $.evolve({ draft: { ...$.model.draft, copy: checked } }),
    Save: ($) => (valid($.model.draft) ? $.evolve({ saved: $.model.draft }) : $),
    Undo: ($) => $.evolve({ draft: $.model.saved }),
  },
  view: (h, { draft: model, saved }) => {
    const changed = (["subject", "body", "delivery", "schedule", "copy"] as const).some(
      (key) => model[key] !== saved[key],
    )
    return Screen(
      h,
      { padding: "lg" },
      Container(
        h,
        { size: "md", gap: "lg" },
        Heading(h, { level: 1, text: "Payment reminders" }),
        Divider(h),
        Grid(
          h,
          { columns: 2, gap: "xl" },
          SettingsGroup(
            h,
            { title: "Template" },
            TextField(h, {
              id: "reminder-subject",
              label: "Subject",
              value: model.subject,
              required: true,
              ...(!model.subject.trim() && { error: "Enter a subject." }),
              onInput: (value) => Edit.Subject({ value }),
            }),
            TextArea(h, {
              id: "reminder-body",
              label: "Message",
              value: model.body,
              rows: 4,
              required: true,
              ...(!model.body.trim() && { error: "Enter a message." }),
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
              value: model.schedule,
              onChange: (value) => Edit.Schedule({ value }),
            }),
            RadioGroup(h, {
              id: "reminder-delivery",
              label: "Channel",
              options: channels,
              value: model.delivery,
              onChange: (value) => Edit.Delivery({ value }),
            }),
            Checkbox(h, {
              id: "reminder-copy",
              label: "Send me a copy",
              checked: model.copy,
              onChange: (checked) => Edit.Copy({ checked }),
            }),
          ),
        ),
        Divider(h),
        Cluster(
          h,
          { justify: "between" },
          h.span.attr("role", "status").children(
            Text(h, {
              text: changed ? "Unsaved changes" : "No pending edits",
              tone: changed ? "warning" : "positive",
            }),
          ),
          ButtonGroup(
            h,
            { label: "Reminder actions" },
            IconButton(h, {
              label: "Undo changes",
              intent: "secondary",
              onPress: Edit.Undo(),
              disabled: !changed,
              icon: h.svg
                .attrs({
                  viewBox: "0 0 24 24",
                  fill: "none",
                  stroke: "currentColor",
                  "stroke-width": "2",
                })
                .children(h.path.attr("d", "M9 4 3 10l6 6M3 10h11a6 6 0 0 1 0 12h-2")),
            }),
            Button(h, {
              label: "Save changes",
              onPress: Edit.Save(),
              disabled: !changed || !valid(model),
            }),
          ),
        ),
      ),
    )
  },
})
