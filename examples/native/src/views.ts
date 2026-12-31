import type * as Native from "@effect/ui-native/Native"
import { Pressable } from "@effect/ui-native/kit/Pressable"
import { SafeArea } from "@effect/ui-native/kit/SafeArea"
import type { Palette, Space } from "@flick/core/theme"
import { theme } from "./theme.js"

const gap = { sm: 8, md: 16, lg: 24 } satisfies Partial<Record<Space, number>>

export function NativeScreen<M, const C extends readonly Native.NoTextInput<M, unknown>[]>(
  h: Native.H<M>,
  colors: Palette,
  ...children: C
) {
  return SafeArea(h)
    .style({ flex: 1, backgroundColor: colors.canvas })
    .children(
      h.scroll
        .style({ flex: 1 })
        .props({ automaticallyAdjustKeyboardInsets: true, keyboardShouldPersistTaps: "handled" })
        .contentContainerStyle({ padding: gap.lg })
        .children(...children),
    )
}

export function NativeStack<M, const C extends readonly Native.NoTextInput<M, unknown>[]>(
  h: Native.H<M>,
  space: keyof typeof gap,
  ...children: C
) {
  return h.view.style({ gap: gap[space] }).children(...children)
}

interface TextProps {
  readonly colors: Palette
  readonly text: string
  readonly role?: "heading" | "status"
}

export function NativeText<M>(h: Native.H<M>, { colors, text, role }: TextProps) {
  return h.text
    .props({
      role,
      allowFontScaling: true,
      accessibilityLiveRegion: role === "status" ? "polite" : undefined,
    })
    .style({
      fontSize: role === "heading" ? 28 : 16,
      fontWeight: role === "heading" ? "700" : "400",
      color: role === "status" ? colors.positive : colors.text,
    })
    .children(text)
}

interface FieldProps<M> {
  readonly colors: Palette
  readonly label: string
  readonly value: string
  readonly focused: boolean
  readonly onInput: (text: string) => M
  readonly onFocusChange: (focused: boolean) => M
  readonly onSubmit: (text: string) => M
}

export function NativeTextField<M>(h: Native.H<M>, props: FieldProps<NoInfer<M>>) {
  const { colors, label } = props
  return NativeStack(
    h,
    "sm",
    NativeText(h, { colors, text: label }),
    h.input
      .value(props.value)
      .props({ accessibilityLabel: label, allowFontScaling: true, returnKeyType: "done" })
      .style({
        minHeight: 48,
        fontSize: 17,
        color: colors.text,
        backgroundColor: colors.surface,
        padding: gap.sm,
        borderWidth: 2,
        borderColor: props.focused ? colors.focus : colors.muted,
        borderRadius: theme.radius,
      })
      .on("focus", () => props.onFocusChange(true))
      .on("blur", () => props.onFocusChange(false))
      .on("input", ({ value }) => props.onInput(value))
      .on("submit", ({ value }) => props.onSubmit(value)),
  )
}

interface ButtonProps<M> {
  readonly colors: Palette
  readonly label: string
  readonly onPress: M
  readonly disabled?: boolean
  readonly intent?: "primary" | "secondary"
}

export function NativeButton<M>(h: Native.H<M>, props: ButtonProps<NoInfer<M>>) {
  const { colors, label, disabled, onPress } = props
  const secondary = props.intent === "secondary"
  return Pressable(h, {
    props: { disabled, pressedStyle: { opacity: 0.8 } },
    onPress,
  })
    .props({ accessible: true, role: "button", accessibilityLabel: label })
    .style({
      alignItems: "center",
      justifyContent: "center",
      minHeight: 48,
      padding: gap.sm,
      borderRadius: theme.radius,
      backgroundColor: disabled || secondary ? colors.inset : colors.accent,
    })
    .children(
      h.text
        .prop("allowFontScaling", true)
        .style({
          fontSize: 16,
          fontWeight: "600",
          color: disabled ? colors.muted : secondary ? colors.text : colors.onAccent,
        })
        .children(label),
    )
}
