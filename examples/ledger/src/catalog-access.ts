import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import {
  Avatar,
  Badge,
  Breadcrumbs,
  Cluster,
  ConfirmDialog,
  Container,
  Divider,
  Heading,
  Inline,
  Notice,
  Screen,
  Stack,
  Tabs,
  Text,
} from "@flick/ui"

const Access = UiSchema.TaggedEnum({
  Tab: { tab: Schema.String },
  Open: {},
  Cancel: {},
  Confirm: {},
})

export const Interactions = Html.component({
  name: "Interactions",
  model: Schema.Struct({
    tab: Schema.String,
    open: Schema.Boolean,
    enabled: Schema.Boolean,
    changes: Schema.Int,
  }),
  message: Access,
}).make({
  init: () => ({ tab: "access", open: false, enabled: true, changes: 0 }),
  update: {
    Tab: ($, { tab }) => $.evolve({ tab }),
    Open: ($) => $.evolve({ open: true }),
    Cancel: ($) => $.evolve({ open: false }),
    Confirm: ($) =>
      $.model.open
        ? $.evolve({
            open: false,
            enabled: !$.model.enabled,
            changes: $.model.changes + 1,
          })
        : $,
  },
  view: (h, model) => {
    const action = model.enabled ? "Remove access" : "Restore access"
    const panels = [
      {
        value: "access",
        label: "Permissions",
        content: Stack(
          h,
          { gap: "sm" },
          Heading(h, { level: 2, text: "Payments" }),
          Text(h, {
            text: model.enabled
              ? "Rae can approve transfers up to $5,000."
              : "Rae cannot approve transfers.",
          }),
        ),
      },
      {
        value: "activity",
        label: "History",
        content: Stack(
          h,
          { gap: "sm" },
          Heading(h, { level: 2, text: "Access changes" }),
          Text(h, {
            text:
              model.changes === 1
                ? "One change this session."
                : (model.changes || "No") + " changes this session.",
          }),
        ),
      },
    ]
    return Screen(
      h,
      { padding: "lg" },
      Container(
        h,
        { size: "sm", gap: "lg" },
        Breadcrumbs(h, { items: [{ label: "Team", href: "#team" }, { label: "Rae Kim" }] }),
        Inline(
          h,
          { gap: "md" },
          Avatar(h, { name: "Rae Kim", decorative: true, size: "lg" }),
          Heading(h, { level: 1, text: "Rae Kim" }),
        ),
        Tabs(h, {
          id: "access-tabs",
          label: "Member details",
          items: panels,
          value: model.tab,
          onChange: (tab) => Access.Tab({ tab }),
        }),
        model.changes > 0 &&
          Notice(h, {
            title: model.enabled ? "Access restored" : "Access removed",
            tone: model.enabled ? "positive" : "neutral",
          }),
        ConfirmDialog(h, {
          id: "access-dialog",
          open: model.open,
          trigger: action,
          confirmLabel: action,
          title: model.enabled ? "Remove Rae’s access?" : "Restore Rae’s access?",
          description: model.enabled
            ? "Rae will lose payment approval rights."
            : "Rae can approve payments again.",
          intent: model.enabled ? "danger" : "primary",
          onOpen: Access.Open(),
          onCancel: Access.Cancel(),
          onConfirm: Access.Confirm(),
        }),
        Divider(h),
        h.section
          .id("team")
          .attr("tabindex", "-1")
          .children(
            Stack(
              h,
              { gap: "md" },
              Heading(h, { level: 2, text: "Team" }),
              Cluster(
                h,
                { justify: "between" },
                Text(h, { text: "Jules Chen" }),
                Badge(h, { text: "Owner" }),
              ),
              Cluster(
                h,
                { justify: "between" },
                Text(h, { text: "Rae Kim" }),
                Badge(h, { text: model.enabled ? "Approver" : "No access" }),
              ),
            ),
          ),
      ),
    )
  },
})
