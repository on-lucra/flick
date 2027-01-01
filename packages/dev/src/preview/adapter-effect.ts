import * as Effect from "effect/Effect"
import * as BrowserCase from "effect/ui/html/testing/BrowserCase"
import * as Case from "effect/ui/testing/Case"
import type { Session } from "./cases.js"

// BrowserCase supplies the HTML host. A case's Layer supplies any remaining
// services. An unprovided service surfaces during the actual mount.
function supported(value: unknown): value is Case.Case<Case.AnyComponent, never> {
  return Case.isCase(value) && !!value.component?.definition?.name
}

export function adapt(item: unknown): Session | undefined {
  if (!supported(item)) return
  return {
    name: item.name,
    run(root, { signal }, ready) {
      return Effect.runPromise(
        Effect.scoped(
          Effect.gen(function* () {
            yield* BrowserCase.mount(item, root)
            yield* Effect.promise(ready)
            yield* Effect.never
          }),
        ),
        { signal },
      )
    },
  }
}
