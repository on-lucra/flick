import type { Preview } from "@flick/dev"
import { Notifications } from "./notifications.js"

function studio(state: string, enter?: (form: HTMLFormElement) => void): Preview {
  return {
    name: "Studio/" + state,
    mount(root) {
      const { form, dispose } = Notifications(root)
      try {
        enter?.(form)
        return dispose
      } catch (error) {
        dispose()
        throw error
      }
    },
  }
}

function edit(form: HTMLFormElement) {
  const digest = form.querySelector<HTMLInputElement>("[name=digest]")
  if (!digest) throw new Error("Missing digest switch.")
  digest.click()
}

export const previews = {
  default: studio("default"),
  edited: studio("edited", edit),
  invalid: studio("invalid", (form) => {
    const email = form.querySelector<HTMLInputElement>("#email")
    const phone = form.querySelector<HTMLInputElement>("#phone")
    if (!email || !phone) throw new Error("Missing contact fields.")
    email.value = "mia@"
    phone.value = "+1 415"
    form.requestSubmit()
  }),
  saved: studio("saved", (form) => {
    edit(form)
    form.requestSubmit()
  }),
}

export const ready = {
  default: "#notifications",
  edited: "[name=digest]:checked",
  invalid: "#email-error:not(:empty)",
  saved: "button:disabled",
}
