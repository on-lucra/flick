import { attachValidation } from "@flick/core/validation"
import "./studio.css"

export function Notifications(root: HTMLElement) {
  const page = document.createElement("main")
  page.className = "studio"
  const form = document.createElement("form")
  form.id = "notifications"
  form.innerHTML = `
    <h1>
      <svg viewBox="0 0 40 40" fill="currentColor" aria-hidden="true">
        <g transform="rotate(-12 20 20)">
          <path d="M17 6a3 3 0 0 1 6 0v1c5 1 8 5 8 11 0 4 1 6 3 8a3 3 0 0 1-2 5H8a3 3 0 0 1-2-5c2-2 3-4 3-8 0-6 3-10 8-11zM15 33h10a5 5 0 0 1-10 0"/>
          <path d="M4 15q1-5 5-8m22 0q4 3 5 8" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/>
        </g>
      </svg>
      Notifications
    </h1>
    <div class="field">
      <label for="email">Email
        <svg viewBox="0 0 12 12" aria-hidden="true">
          <path d="M6 1v10M1.7 3.5l8.6 5m0-5-8.6 5" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>
        </svg>
      </label>
      <input id="email" name="email" type="email" autocomplete="email" required
        aria-errormessage="email-error" value="mia@studio.test">
      <span class="error" id="email-error" aria-live="polite"></span>
    </div>
    <div class="field">
      <label for="phone">Phone <span>Optional</span></label>
      <input id="phone" name="phone" type="tel" autocomplete="tel"
        aria-errormessage="phone-error" value="+1 415 555 0137">
      <span class="error" id="phone-error" aria-live="polite"></span>
    </div>
    <div class="channels">
      <label class="channel">
        <span class="channel-name">Comments</span>
        <input type="checkbox" role="switch" name="comments" checked>
      </label>
      <label class="channel">
        <span class="channel-name">Weekly digest</span>
        <input type="checkbox" role="switch" name="digest">
      </label>
    </div>
    <button type="submit" aria-live="polite">Save changes</button>
  `
  const save = form.querySelector("button")
  if (!save) throw new Error("Missing save button.")
  page.append(form)
  root.replaceChildren(page)

  const detach = attachValidation(form, {
    message: (_, reason, fallback) => {
      if (reason === "required") return "Enter your email."
      if (reason === "email") return "Enter a valid email address."
      return fallback
    },
  })
  form.oninput = () => {
    save.disabled = false
    save.textContent = "Save changes"
  }
  form.onsubmit = (event) => {
    if (event.defaultPrevented) return
    event.preventDefault()
    // Keep this demo local. Resetting the form restores the last saved choices.
    for (const input of form.querySelectorAll("input")) {
      if (input.type === "checkbox") input.defaultChecked = input.checked
      else input.defaultValue = input.value
    }
    save.disabled = true
    save.textContent = "Saved"
  }
  return {
    form,
    dispose() {
      detach()
      page.remove()
    },
  }
}
