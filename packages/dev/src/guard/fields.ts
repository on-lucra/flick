import type { Context, ESTree } from "@oxlint/plugins"
import { validationIssue } from "../validation.js"
import { definition, literal, resolve } from "./ast.js"
import type { Report } from "./structure.js"

type Attributes = ReadonlyMap<string, ESTree.Argument>

/** A native validator only protects an input when its form allows the browser to run it. */
export function fieldChecks(context: Context, report: Report, opaque: () => void) {
  const forms = new WeakMap<ESTree.Node, { managed: boolean; noValidate: boolean }>()
  return (node: ESTree.Node, tag: string, fields: Attributes, flags?: ReadonlySet<string>) => {
    const attr = (key: string) => fields.get(key) ?? fields.get(key.toLowerCase())
    const get = (key: string) => literal(context, attr(key))
    function enabled(key: string) {
      if (flags?.has(key) || flags?.has(key.toLowerCase())) return true
      const value = resolve(context, attr(key))
      return value?.type === "Literal" && value.value !== false && value.value !== null
    }
    if (tag === "form") {
      forms.set(node, {
        managed: get("data-flick-validation") === "blur",
        noValidate: enabled("noValidate"),
      })
      return
    }
    if (
      enabled("readOnly") ||
      enabled("disabled") ||
      get("role") === "searchbox" ||
      get("aria-disabled") === "true"
    )
      return
    const type = tag === "input" ? get("type")?.toLowerCase() : tag === "textbox" ? "text" : tag
    // Dynamic props may override validation. Inspect their resolved values at render time.
    function dynamic(key: string) {
      const value = resolve(context, attr(key))
      return (
        value &&
        value.type !== "Literal" &&
        !(value.type === "Identifier" && value.name === "undefined" && !definition(context, value))
      )
    }
    for (const key of [
      "type",
      "pattern",
      "data-flick-validation",
      "validation",
      "required",
      "readOnly",
      "disabled",
    ])
      if (dynamic(key) && get(key) === undefined) return opaque()
    const custom = ["validate", "onValidate", "validator"].some(dynamic)
    let form
    for (let owner = node.parent; owner; owner = owner.parent) {
      form = forms.get(owner)
      if (form) break
    }
    const issue = validationIssue({
      ...form,
      ...(tag === "textbox" ? { managed: false, noValidate: true } : {}),
      type,
      required: enabled("required"),
      ariaRequired:
        get("aria-required") === "true" || (enabled("aria-required") && !get("aria-required")),
      constrained: ["minLength", "maxLength"].some((key) => enabled(key) || dynamic(key)),
      name: get("name"),
      id: get("id"),
      label: get("label") ?? get("aria-label"),
      autoComplete: get("autoComplete"),
      inputMode: get("inputMode"),
      placeholder: get("placeholder"),
      pattern: get("pattern"),
      validation: custom ? "custom" : (get("data-flick-validation") ?? get("validation")),
    })
    if (issue) report(node, issue)
  }
}
