import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import {
  ActionBar,
  Avatar,
  Badge,
  Breadcrumbs,
  ConfirmDialog,
  Container,
  Facts,
  Heading,
  Icon,
  Identity,
  Notice,
  Screen,
  Section,
  Stack,
  Tabs,
  Text,
} from "@flick/example-ui"
import { members } from "./catalog-members.js"
import { LedgerPanel } from "./ledger-panel.js"
import { TransferAmount } from "./transfer.js"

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
    const latest = model.enabled ? "Access restored" : "Access removed"
    const panels = [
      {
        value: "access",
        label: "Permissions",
        content: Facts(h, {
          items: [
            { label: "Account", value: "Print shop" },
            { label: "Payments", value: model.enabled ? "ACH and wire" : "None" },
            {
              label: "Approval limit",
              value: model.enabled ? TransferAmount(h, { cents: 500000 }) : "No access",
            },
          ],
        }),
      },
      {
        value: "activity",
        label: "History",
        content: model.changes
          ? Facts(h, {
              items: [
                { label: "Changes this session", value: String(model.changes) },
                { label: "Latest change", value: latest },
              ],
            })
          : Text(h, { text: "No changes this session.", tone: "muted" }),
      },
    ]
    const confirm = ConfirmDialog(h, {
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
    })
    return Screen(
      h,
      { padding: "lg", placement: "center" },
      Container(
        h,
        { size: "sm", gap: "xl" },
        Stack(
          h,
          { gap: "xs" },
          Breadcrumbs(h, {
            items: [{ label: "Team", href: "#team" }, { label: members.rae.name }],
          }),
          Heading(h, { level: 1, text: "Payment access" }),
        ),
        LedgerPanel(
          h,
          {
            padding: "xl",
            gap: "lg",
            header: Identity(h, {
              title: members.rae.name,
              detail: "rae@example.com",
              leading: Avatar(h, { name: members.rae.name, decorative: true, size: "lg" }),
              trailing: Badge(h, {
                text: model.enabled ? "Active" : "Revoked",
                tone: model.enabled ? "positive" : "neutral",
              }),
            }),
            footer: ActionBar(h, { primary: confirm }),
          },
          Tabs(h, {
            id: "access-tabs",
            label: "Member details",
            items: panels,
            value: model.tab,
            onChange: (tab) => Access.Tab({ tab }),
          }),
          model.changes > 0 &&
            model.tab === "access" &&
            Notice(h, { title: latest, tone: model.enabled ? "positive" : "neutral" }),
        ),
        Section(
          h,
          { id: "team", labelledBy: "team-heading" },
          Heading(h, { level: 2, id: "team-heading", text: "Team" }),
          Identity(h, {
            title: members.jules.name,
            leading: Icon(h, { ...members.jules.mark, size: "lg", decorative: true }),
            trailing: Badge(h, { text: "Owner" }),
          }),
          Identity(h, {
            title: members.rae.name,
            leading: Icon(h, { ...members.rae.mark, size: "lg", decorative: true }),
            trailing: Badge(h, { text: model.enabled ? "Approver" : "No access" }),
          }),
        ).attr("tabindex", "-1"),
      ),
    )
  },
})
