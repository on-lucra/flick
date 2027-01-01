import { Notifications } from "./notifications.js"

const root = document.getElementById("app")
if (!root) throw new Error("Missing app root.")
Notifications(root)
