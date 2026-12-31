import * as NativeApp from "@effect/ui-native/NativeApp"
import { Editor } from "./editor.js"

NativeApp.register(NativeApp.mount(Editor, {}))
