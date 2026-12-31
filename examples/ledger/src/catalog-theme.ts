import { Schema } from "effect"
import { UiSchema } from "effect/ui"
import { Html } from "effect/ui/html"
import {
  Badge,
  Cluster,
  ConfirmDialog,
  Container,
  Divider,
  Grid,
  Heading,
  Metric,
  Screen,
  Stack,
  Switch,
  Text,
} from "@flick/ui"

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
      const rtl = language === "ar"
      const translate = (english: string, arabic: string) => (rtl ? arabic : english)
      const title = translate("Print invoice", "فاتورة الطباعة")
      const action = model.approved
        ? translate("Revoke approval", "إلغاء الموافقة")
        : translate("Approve", "موافقة")
      return Screen(
        h,
        {
          as: "section",
          theme: rtl ? "flick" : "ledger",
          mode: rtl !== model.invert ? "dark" : "light",
          lang: language,
          dir: rtl ? "rtl" : "ltr",
          label: title,
          padding: "lg",
          gap: "lg",
        },
        Cluster(
          h,
          { justify: "between" },
          Heading(h, { level: 2, text: title }),
          Badge(h, {
            text: model.approved
              ? translate("Approved", "تمت الموافقة")
              : translate("Pending", "قيد الانتظار"),
            tone: model.approved ? "positive" : "warning",
          }),
        ),
        Stack(
          h,
          { gap: "xs" },
          Text(h, {
            text: translate(
              "Merriweather Independent Publishing Cooperative",
              "تعاونية ميريويذر للنشر المستقل",
            ),
          }),
          h.bdi.attr("dir", "ltr").children(
            Text(h, {
              role: "caption",
              tone: "muted",
              text: "TXN2026123162N95711308MERRIWEATHER2026REPRINT",
            }),
          ),
        ),
        Metric(h, { label: translate("Amount", "المبلغ"), value: "$12,450.00" }),
        Divider(h),
        ConfirmDialog(h, {
          id: "invoice-" + language,
          open: model.open === language,
          trigger: action,
          confirmLabel: action,
          cancelLabel: translate("Cancel", "رجوع"),
          title: model.approved
            ? translate("Revoke approval?", "إلغاء الموافقة؟")
            : translate("Approve invoice?", "الموافقة على الفاتورة؟"),
          intent: model.approved ? "danger" : "primary",
          onOpen: ThemeEdit.Open({ language }),
          onCancel: ThemeEdit.Cancel(),
          onConfirm: ThemeEdit.Confirm(),
        }),
      )
    }
    return Screen(
      h,
      { padding: "lg" },
      Container(
        h,
        { size: "md", gap: "lg" },
        Cluster(
          h,
          { justify: "between" },
          Heading(h, { level: 1, text: "Invoice review" }),
          Switch(h, {
            id: "invoice-invert",
            label: "Swap modes",
            checked: model.invert,
            onChange: (checked) => ThemeEdit.Invert({ checked }),
          }),
        ),
        Grid(h, { columns: 2 }, panel("en"), panel("ar")),
      ),
    )
  },
})
