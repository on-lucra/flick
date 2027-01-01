# Validate a form

In the checkout, run `pnpm plain`. Clear the email and tab out. Type again to clear the message. Save a short phone number to see the error and focus behavior.

[Studio](../examples/plain/src/notifications.ts) uses the optional helper below. [Ledger](../examples/ledger/src/catalog-editor.ts) owns validation in its update logic. Either approach works with Flick’s checks.

## Show feedback at the right time

```html
<form id="contact" data-flick-validation="blur">
  <label for="email">Email</label>
  <input id="email" name="email" type="email" autocomplete="email"
    required aria-errormessage="email-error">
  <span id="email-error" aria-live="polite"></span>

  <label for="phone">Phone (optional)</label>
  <input id="phone" name="phone" type="tel" autocomplete="tel"
    aria-errormessage="phone-error">
  <span id="phone-error" aria-live="polite"></span>

  <button type="submit">Save</button>
</form>
```

```ts
import { attachValidation } from "@flick/core/validation"

const form = document.querySelector<HTMLFormElement>("#contact")!
const detach = attachValidation(form)

form.addEventListener("submit", (event) => {
  if (event.defaultPrevented) return
  event.preventDefault()
  save(new FormData(form))
})
```

- **Blur** checks only the field being left. **Submit** checks the form, prevents invalid submissions and focuses the first error.
- **Editing** clears the previous message on that field. Reset clears all helper errors. IME composition defers validation.
- **Display** errors in the empty element referenced by `aria-errormessage`. Without one, the first invalid field uses browser feedback on submit. Style `[aria-invalid="true"]`. A bare `:invalid` selector can match before typing starts.
- **Cleanup** calls `detach()` when the view unmounts. The helper temporarily takes over native submit validation. Use `requestSubmit()` for a code-driven save. Direct `form.submit()` bypasses submit handlers.

The helper checks native constraints such as `required`, `pattern`, lengths, ranges and email syntax. Optional empty fields stay valid. A nonempty phone accepts 7–15 digits with common punctuation. Supply `phone(value)` for local numbering rules, `validate(field)` for extra synchronous checks, or `message(field, reason, fallback)` for localized errors. Check submitted data on the server too. Format checks cannot confirm reachability or ownership.

## Catch missing checks

`flick check` inspects static JSX, builder calls, registered field props and simple DOM assignments. `flick verify` and live review inspect visible fields, including ARIA textboxes and editable regions. The form helper attaches to native inputs, selects and textareas. Custom widgets own their validation. Use `type` and `autocomplete` for unambiguous intent in every language. Flick can also infer email and phone intent from common English labels, IDs, placeholders, names and input modes.

| Finding | Resolution |
| --- | --- |
| `missing-validation` on email | Use an enabled `type="email"` constraint, a format pattern or a declared validator. |
| `missing-validation` on phone | Supply a phone check. `type="tel"` and `inputmode="tel"` alone only select a keypad. |
| `missing-validation` on text | Set a meaningful constraint or declare custom validation. Mark genuinely unrestricted text optional. |
| `early-validation` | Delay error styling or feedback until blur or submit. Clear stale feedback on edit. |

If a project validates elsewhere, set `data-flick-validation="custom"` on the control or expose a `validation` prop on the registered component. `email` and `tel` declare the corresponding format check. `optional` allows unconstrained free text. A supplied email or phone still needs format validation. These declarations describe behavior to the guard. They do not install a validator.

The helper marks the form `data-flick-validation="blur"` while active. Include that attribute in static markup when the helper is attached at runtime and the source guard cannot see the binding. Standalone searches, disabled and read-only fields are excluded. Unconstrained choices such as optional switches need no extra validator.

Both rules warn by default. Use `--strict` or set `"rules": { "missing-validation": "error" }` in your configuration. Live review can observe `aria-invalid` or a visible `aria-errormessage` during editing. A single screenshot cannot establish event timing. Add separate previews for [editing, rejected saves and successful saves](../examples/ledger/src/catalog.preview.ts).
