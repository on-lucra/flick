import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import {
  ActionBar,
  Badge,
  ConfirmDialog,
  Container,
  Grid,
  Heading,
  Icon,
  Identity,
  Metric,
  Money,
  PageHeader,
  Screen,
  Switch,
} from "@flick/ui"
import { pen } from "@flick/ui/icons"
import { direction, messages } from "@flick/ui/locale"
import { LedgerPanel } from "./ledger-panel.js"

const invoice = {
  title: "Print invoice",
  supplier: "Merriweather Independent Publishing Cooperative",
  amount: "Amount",
  approved: "Approved",
  pending: "Pending",
  approve: "Approve",
  revoke: "Revoke approval",
  cancel: "Cancel",
  confirmApproval: "Approve invoice?",
  confirmRevocation: "Revoke approval?",
}
const ar = {
  title: "فاتورة الطباعة",
  supplier: "تعاونية ميريويذر للنشر المستقل",
  amount: "المبلغ",
  approved: "تمت الموافقة",
  pending: "قيد الانتظار",
  approve: "موافقة",
  revoke: "إلغاء الموافقة",
  cancel: "رجوع",
  confirmApproval: "الموافقة على الفاتورة؟",
  confirmRevocation: "إلغاء الموافقة؟",
} satisfies typeof invoice

const ThemeEdit = UiSchema.TaggedEnum({
  Invert: { checked: Schema.Boolean },
  Open: { language: Schema.Literals(["en", "ar"]) },
  Cancel: {},
  Confirm: {},
})

export const Theme = Html.component({
  name: "Theme",
  model: Schema.Struct({
    invert: Schema.Boolean,
    approved: Schema.Boolean,
    open: Schema.Literals(["en", "ar", ""]),
  }),
  message: ThemeEdit,
}).make({
  init: () => ({ invert: false, approved: false, open: "" }),
  update: {
    Invert: ($, { checked }) => $.evolve({ invert: checked }),
    Open: ($, { language }) => $.evolve({ open: language }),
    Cancel: ($) => $.evolve({ open: "" }),
    Confirm: ($) => ($.model.open ? $.evolve({ open: "", approved: !$.model.approved }) : $),
  },
  view: (h, model) => {
    const panel = (language: "en" | "ar") => {
      const lang = language === "ar" ? "ar-EG" : "en-US"
      const { t } = messages(invoice, { ar }, lang)
      const action = t(model.approved ? "revoke" : "approve")
      const footer = ActionBar(h, {
        status: Badge(h, {
          text: t(model.approved ? "approved" : "pending"),
          tone: model.approved ? "positive" : "warning",
        }),
        primary: ConfirmDialog(h, {
          id: "invoice-" + language,
          open: model.open === language,
          trigger: action,
          confirmLabel: action,
          cancelLabel: t("cancel"),
          title: t(model.approved ? "confirmRevocation" : "confirmApproval"),
          intent: model.approved ? "danger" : "primary",
          onOpen: ThemeEdit.Open({ language }),
          onCancel: ThemeEdit.Cancel(),
          onConfirm: ThemeEdit.Confirm(),
        }),
      })
      return Screen(
        h,
        {
          as: "section",
          theme: language === "ar" ? "flick" : "ledger",
          mode: (language === "ar") !== model.invert ? "dark" : "light",
          lang,
          dir: direction(lang),
          label: t("title"),
        },
        LedgerPanel(
          h,
          {
            header: Heading(h, { level: 2, text: t("title") }),
            footer,
            padding: "xl",
            gap: "lg",
          },
          Identity(h, {
            title: t("supplier"),
            leading: Icon(h, { glyph: pen, decorative: true, size: "xl", tone: "violet" }),
            detail: "TXN2026123162N95711308MERRIWEATHER2026REPRINT",
          }),
          Metric(h, {
            label: t("amount"),
            value: Money(h, { minor: 1245000, currency: "USD", locale: lang }),
          }),
        ),
      )
    }
    return Screen(
      h,
      { padding: "lg", placement: "center" },
      Container(
        h,
        { size: "md", gap: "xl" },
        PageHeader(h, {
          title: "Invoice review",
          actions: Switch(h, {
            id: "invoice-invert",
            label: "Swap modes",
            checked: model.invert,
            onChange: (checked) => ThemeEdit.Invert({ checked }),
          }),
        }),
        Grid(h, { columns: 2, gap: "xl" }, panel("en"), panel("ar")),
      ),
    )
  },
})
