// One cache per inspection. The browser receives this factory as source.
export function contrastReader(style: (node: Element) => CSSStyleDeclaration) {
  type RGB = [number, number, number]
  const backgrounds = new Map<Element, RGB | undefined>()
  const customContrast = matchMedia("(forced-colors: active), (prefers-contrast: more)").matches
  const scheme = style(document.documentElement).colorScheme
  const dark =
    scheme.includes("dark") &&
    (!scheme.includes("light") || matchMedia("(prefers-color-scheme: dark)").matches)
  const canvas: RGB = dark ? [18, 18, 18] : [255, 255, 255]

  // Computed colors use rgb(), rgba() or color(srgb ...) for sRGB mixes.
  // Composite the channels before converting them to linear light.
  function over(color: string, back: RGB): RGB | undefined {
    if (color === "rgba(0, 0, 0, 0)") return back
    const parts = /^(rgba?\(|color\(srgb )([\d., /]+)\)$/.exec(color)
    if (!parts?.[2]) return
    const [r, g, b, a = 1] = parts[2].split(/[, /]+/).map(Number)
    if (r === undefined || g === undefined || b === undefined) return
    const scale = parts[1] === "color(srgb " ? 255 : 1
    if (!(Math.max(r, g, b) * scale <= 255 && a <= 1)) return
    const mix = (v: number, channel: number) => v * scale * a + channel * (1 - a)
    return [mix(r, back[0]), mix(g, back[1]), mix(b, back[2])]
  }

  function background(node: Element | null): RGB | undefined {
    if (!node) return canvas
    if (backgrounds.has(node)) return backgrounds.get(node)
    const css = style(node)
    let result: RGB | undefined
    // A single flat swatch cannot represent an image or a composited group.
    if (
      css.backgroundImage === "none" &&
      css.opacity === "1" &&
      css.mixBlendMode === "normal" &&
      css.filter === "none" &&
      css.backdropFilter === "none" &&
      css.maskImage === "none" &&
      css.backgroundClip !== "text"
    ) {
      const parent = background(node.parentElement)
      if (parent) result = css.display === "contents" ? parent : over(css.backgroundColor, parent)
    }
    backgrounds.set(node, result)
    return result
  }

  function linear(value: number) {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  function luminance([r, g, b]: RGB) {
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
  }

  return (node: Element, fill?: boolean | string): number | undefined => {
    if (customContrast) return
    const surface = background(node)
    if (!surface) return
    const peer =
      fill === true
        ? background(node.parentElement)
        : over(typeof fill === "string" ? fill : style(node).color, surface)
    if (!peer) return
    const a = luminance(surface)
    const b = luminance(peer)
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
  }
}
