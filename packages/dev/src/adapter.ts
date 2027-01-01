/** The language and direction are applied to the document before each mount. */
export interface PreviewContext {
  /** Aborted on reset, navigation or page teardown. Cancel outstanding work here. */
  readonly signal: AbortSignal
  readonly locale: string
  readonly dir: "ltr" | "rtl"
  /** Reads the workbench's current mode, including changes after mount. */
  readonly mode: "light" | "dark" | "system"
}

type Cleanup = () => void | Promise<void>

/** A named state of a real screen. Return its teardown, or use the abort signal. */
export interface Preview {
  readonly name: string
  mount(root: HTMLElement, context: PreviewContext): void | Cleanup | Promise<void | Cleanup>
}
