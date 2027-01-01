type Field = Partial<
  Record<
    | "type"
    | "name"
    | "id"
    | "label"
    | "placeholder"
    | "autoComplete"
    | "inputMode"
    | "pattern"
    | "validation",
    string | undefined
  >
> & {
  managed?: boolean
  noValidate?: boolean
  required?: boolean
  ariaRequired?: boolean
  constrained?: boolean
}

// Shared by source visitors and the live DOM. Capture passes this function
// into an isolated frame, so keep it self-contained. Never inspect a value.
export function validationIssue(field: Field) {
  const type = (field.type || "text").toLowerCase()
  if (
    !/^(?:text|email|tel|password|url|number|textarea|date|time|datetime-local|month|week|select|checkbox|radio|file)$/.test(
      type,
    )
  )
    return
  const marker = field.validation
  if (marker === "custom") return
  const hint = [field.name, field.id, field.label, field.placeholder]
    .filter(Boolean)
    .join(" ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
  const mode = [field.autoComplete, field.inputMode].join(" ").toLowerCase()
  const contact = /^(?:text|email|tel|number|textarea)$/.test(type)
  // An email subject or verification code is not an address. A deliberate
  // autocomplete token still identifies a field in any written language.
  const content =
    /(?:^|[^a-z])(?:subject|message|notification|body|template|code|otp|verified|preferences?|search|filter|extension|opt.?in)(?:$|[^a-z])/.test(
      hint,
    )
  const email =
    type === "email" ||
    marker === "email" ||
    (contact &&
      (/\bemail\b/.test(mode) ||
        (!content &&
          (/(?:^|[^a-z])e[- ]?mail(?:$|[^a-z])/.test(hint) ||
            /\S+@\S+\.\S+/.test(field.placeholder ?? "")))))
  const phone =
    type === "tel" ||
    marker === "tel" ||
    (contact &&
      (/(?:^|\s)tel(?:-national)?(?:$|\s)/.test(mode) ||
        (!content &&
          /(?:^|[^a-z])(?:phone|tel|telephone|mobile|cellphone)(?:$|[^a-z])/.test(hint))))
  const native = !field.noValidate || field.managed
  let pattern = false
  if (
    native &&
    /^(?:text|email|tel|password|url)$/.test(type) &&
    field.pattern?.trim() &&
    !/^\^?(?:\.\*|\.\+|\.\{\d+,?\d*\})\$?$/.test(field.pattern.trim())
  ) {
    // Browsers ignore malformed pattern attributes. Only compile the pattern.
    try {
      new RegExp(field.pattern, "v")
      pattern = true
    } catch {
      /* no native matcher */
    }
  }
  const warn = (message: string, hint: string) => ({
    rule: "missing-validation" as const,
    severity: "warning" as const,
    message,
    hint,
  })
  if (email && marker !== "email" && !(native && type === "email") && !pattern)
    return warn(
      "No email format check found.",
      "Use type=email with native validation or declare an email validator.",
    )
  if (phone && marker !== "tel" && !(field.managed && type === "tel") && !pattern)
    return warn(
      "No phone format check found.",
      "A phone keypad accepts arbitrary text. Use a phone validator or a matching pattern.",
    )
  if (field.ariaRequired && !field.required)
    return warn(
      "Required in name only.",
      "Use required or declare a custom check. ARIA alone does not validate.",
    )
  if (marker === "email" || marker === "tel") return
  if (field.required && !native)
    return warn(
      "Required field bypasses native validation.",
      "Validate on blur or submit and declare the custom check.",
    )
  if (
    native &&
    (field.required || field.constrained || pattern || !/^(?:text|textarea|password)$/.test(type))
  )
    return
  if (!field.required && (marker === "optional" || /^(?:checkbox|radio|select|file)$/.test(type)))
    return
  if (!field.required && type === "text" && /(?:^|[^a-z])(?:search|filter)(?:$|[^a-z])/.test(hint))
    return
  return warn(
    "No validation declared for this field.",
    "Add a constraint or a custom validator. Mark intentionally free text optional.",
  )
}
