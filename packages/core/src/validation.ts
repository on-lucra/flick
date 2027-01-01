export type ValidationField = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
export type ValidationReason =
  | "required"
  | "email"
  | "tel"
  | "pattern"
  | "length"
  | "range"
  | "custom"
  | "invalid"

export interface ValidationOptions {
  /** Replace the basic digit and punctuation check with a regional phone validator. */
  phone?: (value: string) => boolean
  /** Additional synchronous checks. Return a message for invalid values. */
  validate?: (field: ValidationField) => string | undefined
  /** Localize or replace a message, including the browser's native constraint text. */
  message?: (
    field: ValidationField,
    reason: ValidationReason,
    fallback: string,
  ) => string | undefined
}

// This only checks syntax. Apps can supply a validator for a particular numbering plan.
function phone(value: string) {
  const text = value.normalize("NFKC").trim()
  if (text.length > 64 || !/^\+?\s*[\p{Nd}(].*[\p{Nd})]$/u.test(text)) return false
  if (!/^\+?(?:\p{Nd}|\(\p{Nd}+\)|[\s./\u2010-\u2015-])+$/u.test(text)) return false
  const digits = text.match(/\p{Nd}/gu)?.length ?? 0
  return digits >= 7 && digits <= 15
}

function error(field: ValidationField, options: ValidationOptions) {
  const fail = (reason: ValidationReason, fallback = field.validationMessage) =>
    options.message?.(field, reason, fallback) || fallback
  const state = field.validity
  if (state.customError) return fail("custom")
  if (state.valueMissing) return fail("required")
  if (state.typeMismatch && field.type === "email") return fail("email")
  if (state.patternMismatch) return fail("pattern")
  if (state.tooLong || state.tooShort) return fail("length")
  if (state.rangeOverflow || state.rangeUnderflow || state.stepMismatch) return fail("range")
  if (!state.valid) return fail("invalid")
  if (!field.value) return
  const kind = field.dataset.flickValidation
  if (kind === "email" && field.type !== "email") {
    const probe = field.ownerDocument.createElement("input")
    probe.type = "email"
    probe.value = field.value
    if (!probe.value || !probe.validity.valid) return fail("email", "Enter a valid email address.")
  }
  if ((kind === "tel" || field.type === "tel") && !(options.phone ?? phone)(field.value))
    return fail("tel", "Enter a valid phone number.")
  const issue = options.validate?.(field)
  if (issue) return fail("custom", issue)
}

function attribute(element: Element, name: string, value: string) {
  const original = element.getAttribute(name)
  element.setAttribute(name, value)
  return () => {
    if (element.getAttribute(name) !== value) return
    if (original === null) element.removeAttribute(name)
    else element.setAttribute(name, original)
  }
}

/**
 * Validate on blur and submit. Editing clears the previous error immediately.
 * Reference an empty project-owned live region with aria-errormessage for inline feedback.
 * Without an outlet, blur sets aria-invalid and submit opens the first native message.
 * Style [aria-invalid=true] for this timing. Native :invalid can match before interaction.
 * Submit handlers must respect event.defaultPrevented. Use requestSubmit for code-driven saves.
 * Call the returned function to remove listeners and release helper-owned errors.
 */
export function attachValidation(form: HTMLFormElement, options: ValidationOptions = {}) {
  const doc = form.ownerDocument
  const dom = doc.defaultView ?? window
  const root = form.getRootNode()
  const scope = root instanceof dom.ShadowRoot ? root : doc
  const controller = new dom.AbortController()
  const capture = { capture: true, signal: controller.signal }
  const restoreNative = attribute(form, "novalidate", "")
  const restoreMarker = attribute(form, "data-flick-validation", "blur")
  const composing = new WeakSet<ValidationField>()
  const errors = new Map<ValidationField, () => void>()

  function owned(node: EventTarget | null): node is ValidationField {
    return (
      (node instanceof dom.HTMLInputElement ||
        node instanceof dom.HTMLSelectElement ||
        node instanceof dom.HTMLTextAreaElement) &&
      node.form === form &&
      !/^(?:button|image|reset|submit|hidden)$/.test(node.type)
    )
  }
  function clear(field: ValidationField) {
    errors.get(field)?.()
    errors.delete(field)
  }
  function reset() {
    for (const field of errors.keys()) clear(field)
  }
  function inspect(field: ValidationField) {
    clear(field)
    if (!field.willValidate || composing.has(field)) return
    const message = error(field, options)
    if (!message) return

    const restore = attribute(field, "aria-invalid", "true")
    const custom = field.validity.customError
    if (!custom) field.setCustomValidity(message)
    const id = field.getAttribute("aria-errormessage")
    const outlet = id ? scope.getElementById(id) : null
    const note =
      outlet && !outlet.childElementCount && !outlet.textContent.trim()
        ? doc.createTextNode(message)
        : undefined
    const hidden = outlet?.getAttribute("hidden")
    if (note && outlet) {
      outlet.removeAttribute("hidden")
      outlet.append(note)
    }
    errors.set(field, () => {
      restore()
      if (note && outlet && note.parentNode === outlet) {
        note.remove()
        if (hidden != null && !outlet.hasAttribute("hidden")) outlet.setAttribute("hidden", hidden)
      }
      if (!custom && field.validity.customError && field.validationMessage === message)
        field.setCustomValidity("")
    })
    return { field, inline: !!note }
  }
  function edit(event: Event) {
    const field = event.target
    if (!owned(field)) return
    if (event.type === "compositionstart") composing.add(field)
    if (
      event.type === "compositionend" ||
      (event.type === "input" && !(event as InputEvent).isComposing)
    )
      composing.delete(field)
    clear(field)
    if (field.type === "radio" && field.name)
      for (const peer of errors.keys())
        if (peer.type === "radio" && peer.name === field.name) clear(peer)
  }
  // Capture also reaches dynamically added fields and controls linked by form="…".
  for (const event of ["input", "compositionstart", "compositionend"])
    scope.addEventListener(event, edit, capture)
  scope.addEventListener(
    "blur",
    (event) => {
      if (owned(event.target)) inspect(event.target)
    },
    capture,
  )
  form.addEventListener("reset", reset, capture)
  form.addEventListener(
    "submit",
    (event) => {
      if (event.submitter?.hasAttribute("formnovalidate")) return
      const fields = Array.from(form.elements).filter(owned)
      if (fields.some((field) => composing.has(field))) {
        event.preventDefault()
        return
      }
      reset()
      let first: ReturnType<typeof inspect>
      try {
        for (const field of fields) {
          const issue = inspect(field)
          first ??= issue
        }
      } catch (cause) {
        // Native submit validation is suppressed while this helper owns the form.
        event.preventDefault()
        throw cause
      }
      if (first) {
        event.preventDefault()
        first.field.focus()
        if (!first.inline) first.field.reportValidity()
      }
    },
    capture,
  )
  return () => {
    controller.abort()
    reset()
    restoreMarker()
    restoreNative()
  }
}
